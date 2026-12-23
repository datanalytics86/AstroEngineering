"""
Cálculo de tránsitos futuros de planetas lentos contra carta natal.
Incluye escaneo adaptativo (paso variable por planeta) y refinamiento binario.
"""

import swisseph as swe
from datetime import datetime, timedelta
from .chart import to_julian_day, calc_planet_position, PLANET_IDS, PLANET_SYMBOLS
from .houses import longitude_to_sign, degrees_to_dms
from .aspects import ASPECTS, TRANSIT_ORBS, score_transit, importance_label, angular_distance
from .passes import half_day_samples, find_exact_passes, pass_payload
from .local_sky import find_lunations, eclipse_visibility
from .calibration import day_load, percentile

# Planetas "rápidos" cuyas retrogradaciones se reportan como bandas propias
# (no se escanean como aspectos porque son demasiado fugaces para una vista anual).
RETRO_PLANETS = ("Mercurio", "Venus", "Marte")

# Solo planetas lentos con impacto real en pronósticos
TRANSIT_PLANETS = [
    "Júpiter", "Saturno", "Urano", "Neptuno", "Plutón", "Marte",
]

# Paso de escaneo en días por planeta — los planetas lentos se mueven poco
# y no necesitan resolución diaria
SCAN_STEP: dict[str, int] = {
    "Marte":   1,   # ~0.5°/día — necesita resolución diaria
    "Júpiter": 3,   # ~0.08°/día
    "Saturno": 5,   # ~0.03°/día
    "Urano":   10,  # ~0.012°/día
    "Neptuno": 20,  # ~0.006°/día
    "Plutón":  28,  # ~0.004°/día
}

DOMINANT_THEMES = {
    ("Júpiter", "armonioso"):    "expansión y oportunidades",
    ("Júpiter", "tenso"):        "crecimiento con fricciones",
    ("Saturno", "armonioso"):    "disciplina y logros estructurados",
    ("Saturno", "tenso"):        "restricciones y lecciones kármicas",
    ("Urano", "armonioso"):      "cambios positivos e innovación",
    ("Urano", "tenso"):          "disrupciones e imprevistos",
    ("Neptuno", "armonioso"):    "espiritualidad y creatividad",
    ("Neptuno", "tenso"):        "confusión o disolución de límites",
    ("Plutón", "armonioso"):     "transformación y empoderamiento",
    ("Plutón", "tenso"):         "crisis y regeneración profunda",
    ("Marte", "armonioso"):      "energía y acción enfocada",
    ("Marte", "tenso"):          "conflictos y decisiones urgentes",
}

# Narrativa de 1-2 oraciones para cada combinación planeta/naturaleza
MONTHLY_SUMMARIES = {
    ("Júpiter", "armonioso"):    "Las energías favorecen el crecimiento y la expansión. Aprovecha para avanzar en proyectos de largo plazo y ampliar horizontes.",
    ("Júpiter", "tenso"):        "Oportunidades que vienen con exceso o desafíos de juicio. Avanza, pero con discernimiento y moderación.",
    ("Saturno", "armonioso"):    "El trabajo disciplinado consolida logros duraderos. Momento propicio para asentar estructuras y compromisos.",
    ("Saturno", "tenso"):        "Período de pruebas y responsabilidades inevitables. Las restricciones actuales forjan madurez y carácter.",
    ("Urano", "armonioso"):      "Cambios inesperados que liberan y renuevan. Mantente abierto a lo novedoso: puede transformar positivamente tu rumbo.",
    ("Urano", "tenso"):          "Disrupciones e imprevistos rompen lo establecido. Flexibilidad y adaptabilidad serán tus mejores aliados.",
    ("Neptuno", "armonioso"):    "Intuición y creatividad en su punto más alto. Período ideal para proyectos artísticos, espirituales o de sanación.",
    ("Neptuno", "tenso"):        "Riesgo de confusión, evasión o ilusiones. Mantén los pies en la tierra y valida decisiones importantes con hechos concretos.",
    ("Plutón", "armonioso"):     "Transformación profunda que empodera. Proceso de regeneración hacia una versión más auténtica y capaz.",
    ("Plutón", "tenso"):         "Ciclo de crisis y regeneración intensa. Lo que cae ya no servía; los cambios abren paso a algo más verdadero.",
    ("Marte", "armonioso"):      "Energía, impulso y acción decidida. Momento para iniciar, avanzar y demostrar coraje.",
    ("Marte", "tenso"):          "Tensión, conflictos o decisiones urgentes. Canaliza la energía físicamente y evita reacciones impulsivas.",
}

# Áreas de vida por planeta transitante (uso secundario — matiz del "cómo")
LIFE_AREAS_MAP: dict[str, list[str]] = {
    "Júpiter": ["expansión personal", "carrera y proyectos", "viajes y educación"],
    "Saturno": ["estructura y disciplina", "carrera y logros", "responsabilidades"],
    "Urano":   ["cambios inesperados", "libertad e innovación", "tecnología"],
    "Neptuno": ["espiritualidad y creatividad", "salud emocional", "intuición"],
    "Plutón":  ["transformaciones profundas", "poder personal", "psicología"],
    "Marte":   ["energía y acción", "relaciones y conflictos", "decisiones urgentes"],
}

# Áreas de vida por planeta natal aspectado (Tompkins "Aspects in Astrology",
# Sasportas "The Gods of Change"). El planeta NATAL define QUÉ área se activa;
# el transitante define CÓMO.
NATAL_LIFE_AREAS: dict[str, list[str]] = {
    "Sol":        ["identidad y propósito", "vitalidad"],
    "Luna":       ["hogar y familia", "mundo emocional"],
    "Mercurio":   ["comunicación y estudios", "vínculos cercanos"],
    "Venus":      ["amor y vínculos", "finanzas y valores"],
    "Marte":      ["acción y deseo", "conflictos"],
    "Júpiter":    ["oportunidades y expansión", "visión de futuro"],
    "Saturno":    ["carrera y estructuras", "responsabilidades"],
    "Urano":      ["libertad y cambios", "innovación"],
    "Neptuno":    ["espiritualidad y creatividad", "mundo interior"],
    "Plutón":     ["transformación profunda", "poder personal"],
    "Nodo Norte": ["dirección evolutiva", "crecimiento del alma"],
    "Quirón":     ["herida y sanación"],
    "Ascendente": ["identidad personal", "imagen pública"],
    "MC":         ["vocación y reputación", "impacto público"],
}

# Peso "temático" para decidir qué planeta transitante domina la narrativa del
# mes. Los outer planets marcan los temas del año (Sasportas, Forrest, Arroyo);
# Marte es un disparador, no un tema. Este peso es independiente del score
# (que mide importancia puntual del evento).
THEME_WEIGHT: dict[str, float] = {
    "Plutón":  10.0,
    "Neptuno": 9.0,
    "Urano":   8.0,
    "Saturno": 7.0,
    "Júpiter": 5.0,
    "Marte":   2.0,  # Solo domina si no hay nada más grande activo
}

# Planetas que se dibujan en la rueda de tránsitos (snapshot del cielo por mes).
# Los 10 cuerpos clásicos — Sol → Plutón — tomados a mitad de mes (día 15, 12:00 UT).
SKY_PLANETS = [
    "Sol", "Luna", "Mercurio", "Venus", "Marte",
    "Júpiter", "Saturno", "Urano", "Neptuno", "Plutón",
]


def compute_sky_snapshot(year: int, month: int) -> list[dict]:
    """
    Posiciones de los planetas transitantes a mitad de mes (día 15, 12:00 UT).
    Alimenta la rueda interactiva: al seleccionar un mes se muestra dónde estaba
    cada planeta y si iba retrógrado. La longitud eclíptica es geocéntrica, por lo
    que no depende de lat/lon.
    """
    jd = to_julian_day(year, month, 15, 12.0)
    sky: list[dict] = []
    for name in SKY_PLANETS:
        pid = PLANET_IDS.get(name)
        if pid is None:
            continue
        pos = calc_planet_position(jd, pid)
        if pos is None:
            continue
        si = longitude_to_sign(pos["longitude"])
        sky.append({
            "name": name,
            "symbol": PLANET_SYMBOLS.get(name, ""),
            "longitude": round(pos["longitude"], 4),
            "sign": si["sign"],
            "sign_symbol": si["sign_symbol"],
            "degree_in_sign": round(si["degree_in_sign"], 4),
            "degree_display": degrees_to_dms(si["degree_in_sign"]),
            "retrograde": pos["retrograde"],
            "speed": round(pos["speed"], 6),
        })
    return sky


def compute_retrograde_periods(
    year: int, planets: tuple = RETRO_PLANETS
) -> list[dict]:
    """
    Detecta los períodos retrógrados de planetas rápidos (Mercurio, Venus, Marte)
    que intersectan `year`. Escanea día a día un rango con margen amplio
    alrededor del año (para no perder estaciones cercanas al límite dic/ene),
    detecta cambios de signo en la velocidad (estación) y refina cada una con
    búsqueda binaria a ±0.5 día. Las fechas de estación se entregan tal cual
    (sin recortar al año), aunque caigan en el año vecino.
    """
    margin_days = 150
    scan_start = datetime(year, 1, 1) - timedelta(days=margin_days)
    scan_end = datetime(year, 12, 31) + timedelta(days=margin_days)
    year_start_jd = to_julian_day(year, 1, 1, 0.0)
    year_end_jd = to_julian_day(year, 12, 31, 23.999)

    results: list[dict] = []

    for planet in planets:
        pid = PLANET_IDS.get(planet)
        if pid is None:
            continue

        # Fase 1: barrido diario para localizar cambios de signo de velocidad
        stations: list[tuple[float, float, str]] = []
        prev_jd = None
        prev_speed = None
        current = scan_start
        while current <= scan_end:
            jd = to_julian_day(current.year, current.month, current.day, 12.0)
            pos = calc_planet_position(jd, pid)
            if pos is not None:
                speed = pos["speed"]
                if prev_speed is not None:
                    if prev_speed >= 0 and speed < 0:
                        stations.append((prev_jd, jd, "Rx"))
                    elif prev_speed < 0 and speed >= 0:
                        stations.append((prev_jd, jd, "D"))
                prev_speed = speed
                prev_jd = jd
            current += timedelta(days=1)

        # Fase 2: refinamiento binario ±0.5 día (20 iteraciones)
        refined: list[tuple[float, str]] = []
        for jd_before, jd_after, typ in stations:
            lo, hi = jd_before, jd_after
            for _ in range(20):
                mid = (lo + hi) / 2
                pos = calc_planet_position(mid, pid)
                if pos is None:
                    break
                is_retro = pos["speed"] < 0
                if typ == "Rx":
                    if is_retro:
                        hi = mid
                    else:
                        lo = mid
                else:
                    if is_retro:
                        lo = mid
                    else:
                        hi = mid
            refined.append(((lo + hi) / 2, typ))

        # Emparejar cada estación Rx con la siguiente estación D consecutiva
        # para formar un período completo; descarta estaciones sin par
        # dentro de la ventana escaneada (incompletas).
        i = 0
        while i < len(refined):
            jd_start, typ = refined[i]
            if typ == "Rx" and i + 1 < len(refined) and refined[i + 1][1] == "D":
                jd_end = refined[i + 1][0]
                if jd_end >= year_start_jd and jd_start <= year_end_jd:
                    y1, m1, d1, _ = swe.revjul(jd_start)
                    y2, m2, d2, _ = swe.revjul(jd_end)
                    start_pos = calc_planet_position(jd_start, pid)
                    end_pos = calc_planet_position(jd_end, pid)
                    start_sign = (
                        longitude_to_sign(start_pos["longitude"])["sign"]
                        if start_pos else ""
                    )
                    end_sign = (
                        longitude_to_sign(end_pos["longitude"])["sign"]
                        if end_pos else ""
                    )
                    results.append({
                        "planet": planet,
                        "symbol": PLANET_SYMBOLS.get(planet, ""),
                        "start_date": f"{int(y1):04d}-{int(m1):02d}-{int(d1):02d}",
                        "end_date": f"{int(y2):04d}-{int(m2):02d}-{int(d2):02d}",
                        "start_sign": start_sign,
                        "end_sign": end_sign,
                        "days": int(round(jd_end - jd_start)),
                    })
                i += 2
            else:
                i += 1

    results.sort(key=lambda r: r["start_date"])
    return results


def consolidate_transits(raw_transits: list[dict]) -> list[dict]:
    """
    Agrupa tránsitos continuos del mismo planeta-aspecto-natal en un solo evento.
    Maneja correctamente los triples tránsitos por retrogradación.
    """
    if not raw_transits:
        return []

    def key(t):
        return (t["transit_planet"], t["natal_planet"], t["aspect_name"])

    sorted_transits = sorted(raw_transits, key=lambda t: (key(t), t["date"]))

    consolidated = []
    current_group = None

    for t in sorted_transits:
        k = key(t)
        date = t["date"]

        if current_group is None or key(current_group) != k:
            if current_group:
                consolidated.append(current_group)
            current_group = {**t, "enters_orb": date, "leaves_orb": date}
        else:
            try:
                prev_date = datetime.fromisoformat(current_group["leaves_orb"])
                curr_date = datetime.fromisoformat(date)
                gap = (curr_date - prev_date).days
            except Exception:
                gap = 0

            # Permite hasta 60 días de hueco entre pasadas (cubre retrogradación de Marte)
            planet_step = SCAN_STEP.get(t["transit_planet"], 5)
            max_gap = max(60, planet_step * 3)

            if gap <= max_gap:
                current_group["leaves_orb"] = date
                if t["orb"] < current_group["orb"]:
                    current_group["orb"] = t["orb"]
                    current_group["transit_longitude"] = t["transit_longitude"]
                    current_group["transit_retrograde"] = t.get("transit_retrograde", False)
            else:
                consolidated.append(current_group)
                current_group = {**t, "enters_orb": date, "leaves_orb": date}

    if current_group:
        consolidated.append(current_group)

    return consolidated


def calculate_transit_timeline(
    natal_planets: list[dict],
    start_date_str: str,
    end_date_str: str,
    lat: float,
    lon: float,
    residence: dict | None = None,
) -> dict:
    """
    Escanea con paso adaptativo las posiciones de planetas transitantes y detecta
    cuándo forman aspectos con planetas natales, todas sus pasadas exactas,
    la carga diaria calibrada, las retrogradaciones de la ventana y eventos clave.
    """
    start_date = datetime.fromisoformat(start_date_str)
    end_date = datetime.fromisoformat(end_date_str)
    jd0 = to_julian_day(start_date.year, start_date.month, start_date.day, 0.0)
    jd1 = to_julian_day(end_date.year, end_date.month, end_date.day, 24.0)
    n_days = (end_date.date() - start_date.date()).days + 1

    # Muestras cada 0,5 días calculadas UNA sola vez por planeta transitante:
    # índice 2*d + 1 corresponde al día d a las 12:00 UT.
    samples_by_planet: dict[str, list[tuple[float, float]]] = {}
    for tp_name in TRANSIT_PLANETS:
        pid = PLANET_IDS.get(tp_name)
        if pid is not None:
            samples_by_planet[tp_name] = half_day_samples(pid, jd0, jd1)

    raw_transits = []

    for tp_name in TRANSIT_PLANETS:
        if tp_name not in PLANET_IDS:
            continue

        pid = PLANET_IDS[tp_name]
        step_days = timedelta(days=SCAN_STEP.get(tp_name, 5))
        current = start_date

        while current <= end_date:
            jd = to_julian_day(current.year, current.month, current.day, 12.0)
            tp = calc_planet_position(jd, pid)
            if tp is None:
                current += step_days
                continue
            tp_sign = longitude_to_sign(tp["longitude"])
            tp_next_loaded = False
            tp_next = None

            for np in natal_planets:
                angle = angular_distance(tp["longitude"], np["longitude"])

                for asp in ASPECTS:
                    orb_limit = TRANSIT_ORBS.get(asp["name"], 2.0)
                    orb = abs(angle - asp["angle"])

                    if orb <= orb_limit:
                        # Applying = orb is decreasing (transit moving toward exact)
                        if not tp_next_loaded:
                            tp_next = calc_planet_position(jd + 1.0, pid)
                            tp_next_loaded = True
                        if tp_next is None:
                            applying = False
                        else:
                            angle_next = angular_distance(tp_next["longitude"], np["longitude"])
                            orb_next = abs(angle_next - asp["angle"])
                            applying = orb_next < orb

                        raw_transits.append({
                            "date": current.date().isoformat(),
                            "transit_planet": tp_name,
                            "transit_longitude": round(tp["longitude"], 4),
                            "transit_sign": tp_sign["sign"],
                            "transit_retrograde": tp["retrograde"],
                            "natal_planet": np["name"],
                            "natal_longitude": np.get("longitude", 0),
                            "aspect_name": asp["name"],
                            "orb": round(orb, 4),
                            "nature": asp["nature"],
                            "applying": applying,
                        })

            current += step_days

    consolidated = consolidate_transits(raw_transits)

    # Precalcular dict de longitudes de aspectos para lookup rápido
    aspect_angle_map = {a["name"]: a["angle"] for a in ASPECTS}
    tz_name = residence.get("tz_name") if residence else None

    # Calcular todas las pasadas exactas y asignar cada pasada a un solo evento
    # cuyo intervalo [enters_orb, leaves_orb] la contenga con holgura SCAN_STEP + 1 días.
    grouped_indices: dict[tuple[str, str, str], list[int]] = {}
    for idx, t in enumerate(consolidated):
        key = (t["transit_planet"], t["natal_planet"], t["aspect_name"])
        grouped_indices.setdefault(key, []).append(idx)

    assigned_passes: list[list[float]] = [[] for _ in consolidated]
    for (tp_name, _np_name, asp_name), idxs in grouped_indices.items():
        pid = PLANET_IDS.get(tp_name)
        samples = samples_by_planet.get(tp_name)
        aspect_angle = aspect_angle_map.get(asp_name)
        if pid is None or not samples or aspect_angle is None:
            continue

        natal_lon = float(consolidated[idxs[0]]["natal_longitude"])
        all_pass_jds = find_exact_passes(pid, natal_lon, aspect_angle, samples)
        if not all_pass_jds:
            continue

        margin = SCAN_STEP.get(tp_name, 5) + 1
        intervals: list[tuple[int, float, float]] = []
        for idx in idxs:
            ev_t = consolidated[idx]
            e_dt = datetime.fromisoformat(ev_t["enters_orb"])
            l_dt = datetime.fromisoformat(ev_t["leaves_orb"])
            e_jd = to_julian_day(e_dt.year, e_dt.month, e_dt.day, 0.0)
            l_jd = to_julian_day(l_dt.year, l_dt.month, l_dt.day, 24.0)
            intervals.append((idx, e_jd, l_jd))

        for p_jd in all_pass_jds:
            best_idx = None
            best_dist = float("inf")
            for idx, e_jd, l_jd in intervals:
                if (e_jd - margin) <= p_jd <= (l_jd + margin):
                    if e_jd <= p_jd <= l_jd:
                        dist = 0.0
                    else:
                        dist = min(abs(p_jd - e_jd), abs(p_jd - l_jd))
                    if dist < best_dist:
                        best_dist = dist
                        best_idx = idx
            if best_idx is not None:
                assigned_passes[best_idx].append(p_jd)

    current_transits = []
    exact_aspects_calendar = []

    for idx, t in enumerate(consolidated):
        sc = score_transit(t["transit_planet"], t["natal_planet"], t["aspect_name"], t["orb"])
        pid = PLANET_IDS[t["transit_planet"]]
        pass_jds = sorted(assigned_passes[idx])
        exact_passes = [pass_payload(p_jd, pid, tz_name) for p_jd in pass_jds]
        exact_date = exact_passes[0]["utc"] if exact_passes else None

        event = {
            "transit_planet": t["transit_planet"],
            "transit_longitude": t["transit_longitude"],
            "transit_sign": t["transit_sign"],
            "transit_retrograde": t.get("transit_retrograde", False),
            "natal_planet": t["natal_planet"],
            "natal_longitude": t["natal_longitude"],
            "aspect_name": t["aspect_name"],
            "orb": t["orb"],
            "applying": t["applying"],
            "exact_date": exact_date,
            "exact_passes": exact_passes,
            "enters_orb": t["enters_orb"],
            "leaves_orb": t["leaves_orb"],
            "nature": t["nature"],
            "importance": importance_label(sc),
            "score": sc,
        }
        current_transits.append(event)

        interp_key = (
            f"{t['transit_planet'].lower()}_"
            f"{t['aspect_name'].lower().replace(' ', '_')}_"
            f"{t['natal_planet'].lower()}"
        )
        for p in exact_passes:
            exact_aspects_calendar.append({
                "date": p["local_date"] or p["utc"][:10],
                "transit_planet": t["transit_planet"],
                "aspect": t["aspect_name"],
                "natal_planet": t["natal_planet"],
                "interpretation_key": interp_key,
            })

    current_transits.sort(key=lambda x: x["score"], reverse=True)
    exact_aspects_calendar.sort(key=lambda x: x["date"])

    # Carga diaria y percentil diario/mensual calibrado (E3), reutilizando muestras 12:00 UT
    daily_load: list[dict] = []
    month_loads: dict[str, list[float]] = {}
    for d in range(n_days):
        day_dt = start_date + timedelta(days=d)
        day_iso = day_dt.date().isoformat()
        sample_idx = 2 * d + 1
        sky_noon: dict[str, float] = {}
        for tp_name, samples in samples_by_planet.items():
            if sample_idx < len(samples):
                sky_noon[tp_name] = samples[sample_idx][1]
            else:
                pos = calc_planet_position(jd0 + d + 0.5, PLANET_IDS[tp_name])
                if pos is not None:
                    sky_noon[tp_name] = pos["longitude"]
        load = day_load(sky_noon, natal_planets)
        pct = percentile(load, natal_planets, "dia")
        daily_load.append({
            "date": day_iso,
            "load": round(load, 4),
            "percentile": pct,
        })
        month_loads.setdefault(day_iso[:7], []).append(load)

    monthly_intensity_scores: dict[str, float] = {
        mk: round(percentile(sum(vals) / len(vals), natal_planets, "mes") / 10.0, 1)
        for mk, vals in month_loads.items()
    }

    timeline, raw_intensity = build_monthly_timeline(
        current_transits,
        start_date,
        end_date,
        monthly_intensity_scores=monthly_intensity_scores,
    )

    # Retrogradaciones de todos los años que toca la ventana, sin duplicados
    seen_retro: set[tuple[str, str, str]] = set()
    retro_periods: list[dict] = []
    for yr in range(start_date.year, end_date.year + 1):
        for r in compute_retrograde_periods(yr):
            if r["end_date"] >= start_date_str and r["start_date"] <= end_date_str:
                rkey = (r["planet"], r["start_date"], r["end_date"])
                if rkey not in seen_retro:
                    seen_retro.add(rkey)
                    retro_periods.append(r)
    retro_periods.sort(key=lambda r: (r["start_date"], r["planet"]))

    key_events = find_key_events(
        natal_planets,
        start_date_str,
        end_date_str,
        residence=residence,
    )

    return {
        "current_transits": current_transits,
        "timeline": timeline,
        "exact_aspects_calendar": exact_aspects_calendar,
        "retro_periods": retro_periods,
        "raw_intensity": raw_intensity,
        "daily_load": daily_load,
        "key_events": key_events,
    }


def build_monthly_timeline(
    transits: list[dict],
    start_date: datetime,
    end_date: datetime,
    monthly_intensity_scores: dict[str, float] | None = None,
) -> tuple[list[dict], list[float]]:
    """
    Agrupa tránsitos activos por mes con intensidad calibrada (percentil/10) y narrativa.

    `raw_intensity` conserva la intensidad ponderada sin recortar (usada por climate.ts).
    """
    months: dict[str, list] = {}
    current = start_date.replace(day=1)
    while current <= end_date:
        month_key = current.strftime("%Y-%m")
        months[month_key] = []
        if current.month == 12:
            current = current.replace(year=current.year + 1, month=1)
        else:
            current = current.replace(month=current.month + 1)

    for t in transits:
        enters = t["enters_orb"][:7]
        leaves = t["leaves_orb"][:7]
        for month_key in months:
            if enters <= month_key <= leaves:
                months[month_key].append(t)

    timeline = []
    raw_intensity: list[float] = []
    for month_key, month_transits in sorted(months.items()):
        sky_y, sky_m = map(int, month_key.split("-"))
        if not month_transits:
            cal_intensity = (
                monthly_intensity_scores[month_key]
                if monthly_intensity_scores is not None and month_key in monthly_intensity_scores
                else 0.0
            )
            timeline.append({
                "month": month_key,
                "transits_active": [],
                "intensity_score": cal_intensity,
                "dominant_theme": "período estable",
                "theme_summary": "Mes de relativa calma astrológica. Buen momento para consolidar lo ganado.",
                "life_areas_affected": [],
                "sky": compute_sky_snapshot(sky_y, sky_m),
            })
            raw_intensity.append(0.0)
            continue

        # Clasificar por fase: un tránsito es exacto en el mes si cualquiera de sus
        # pasadas exactas (por UTC) cae en month_key.
        def _is_exact_in_month(t: dict, mk: str) -> bool:
            passes = t.get("exact_passes")
            if passes:
                return any((p.get("utc") or "")[:7] == mk for p in passes)
            exact_date = t.get("exact_date")
            return bool(exact_date and exact_date[:7] == mk)

        exact_this = [t for t in month_transits if _is_exact_in_month(t, month_key)]
        entering_this = [t for t in month_transits
                         if t["enters_orb"][:7] == month_key and t not in exact_this]
        leaving_this = [t for t in month_transits
                        if t["leaves_orb"][:7] == month_key
                        and t not in exact_this and t not in entering_this]
        ongoing = [t for t in month_transits
                   if t not in exact_this and t not in entering_this and t not in leaving_this]

        # Intensidad ponderada por fase + orbe (se conserva en raw_intensity)
        weighted_total = 0.0
        for t in month_transits:
            if t in exact_this:
                phase_mult = 1.8
            elif t in entering_this:
                phase_mult = 1.4
            elif t in leaving_this:
                phase_mult = 0.8
            else:
                phase_mult = 0.4  # Continuos de larga duración: bajo impacto mensual
            orb_factor = max(0.4, 1.2 - t["orb"] * 0.15)
            weighted_total += t["score"] * phase_mult * orb_factor

        raw = round(weighted_total / max(len(month_transits), 1), 4)
        intensity = (
            monthly_intensity_scores[month_key]
            if monthly_intensity_scores is not None and month_key in monthly_intensity_scores
            else min(10.0, round(raw, 2))
        )

        # Tema dominante: ponderamos por THEME_WEIGHT (outer > Marte) + fase + score.
        # Sasportas, Forrest y Arroyo coinciden: los temas de un período los marcan
        # los planetas lentos. Marte sólo debe dominar si no hay nada más activo.
        def theme_score(t: dict) -> float:
            phase_mult = (
                1.8 if t in exact_this else
                1.4 if t in entering_this else
                0.8 if t in leaving_this else
                0.6  # ongoing sigue siendo relevante para el tema, aunque no exacto
            )
            tw = THEME_WEIGHT.get(t["transit_planet"], 1.0)
            return tw * phase_mult * t["score"]

        theme_source = max(month_transits, key=theme_score)

        theme = DOMINANT_THEMES.get(
            (theme_source["transit_planet"], theme_source["nature"]),
            "período de transición",
        )
        theme_summary = MONTHLY_SUMMARIES.get(
            (theme_source["transit_planet"], theme_source["nature"]),
            "Período de transición y ajustes. Mantente abierto a las señales del entorno.",
        )

        # Áreas de vida: PRIORIZAMOS el planeta NATAL aspectado (Tompkins).
        # El planeta natal define qué área se activa; el transitante sólo matiza.
        # Tomamos los tránsitos con mayor peso temático (outer planets primero)
        # y extraemos el área del planeta natal que tocan.
        life_areas: list[str] = []
        seen_natal: set[str] = set()

        # Ordenar por theme_score (outer planets y exactos primero)
        ranked = sorted(month_transits, key=theme_score, reverse=True)
        for t in ranked:
            np_name = t["natal_planet"]
            if np_name in seen_natal:
                continue
            areas = NATAL_LIFE_AREAS.get(np_name, [])
            for area in areas[:1]:  # 1 área por planeta natal para maximizar variedad
                if area not in life_areas:
                    life_areas.append(area)
            seen_natal.add(np_name)
            if len(life_areas) >= 4:
                break

        # Si quedamos cortos, completar con áreas del transitante dominante
        if len(life_areas) < 3:
            for area in LIFE_AREAS_MAP.get(theme_source["transit_planet"], []):
                if area not in life_areas:
                    life_areas.append(area)
                if len(life_areas) >= 3:
                    break

        # Orden de visualización: exactos → entrantes → continuos por orbe (dedup por (tp, np, asp))
        display_order = (
            sorted(exact_this, key=lambda t: -t["score"]) +
            sorted(entering_this, key=lambda t: -t["score"]) +
            sorted(leaving_this + ongoing, key=lambda t: t["orb"])
        )
        seen_keys: set[tuple] = set()
        display_transits = []
        for t in display_order:
            k = (t["transit_planet"], t["natal_planet"], t["aspect_name"])
            if k not in seen_keys:
                seen_keys.add(k)
                display_transits.append(t)

        timeline.append({
            "month": month_key,
            "transits_active": display_transits[:5],
            "intensity_score": intensity,
            "dominant_theme": theme,
            "theme_summary": theme_summary,
            "life_areas_affected": life_areas,
            "sky": compute_sky_snapshot(sky_y, sky_m),
        })
        raw_intensity.append(raw)

    return timeline, raw_intensity


def _min_hard_orb(lon_a: float, lon_b: float) -> float:
    """Menor distancia a 0°/90°/180° (aspectos duros)."""
    sep = abs((lon_a - lon_b + 180) % 360 - 180)
    return min(sep, abs(sep - 90), abs(sep - 180))


def find_key_events(
    natal_planets: list[dict],
    start_date_str: str,
    end_date_str: str,
    orb_limit: float = 3.0,
    residence: dict | None = None,
) -> list[dict]:
    """Eclipses y lunaciones exactas que tocan un cuerpo natal (orbe ≤ orb_limit)."""
    from .mundane import _sol_eclipse_when_glob, _lun_eclipse_when

    start = datetime.fromisoformat(start_date_str)
    end = datetime.fromisoformat(end_date_str)
    jd_start = to_julian_day(start.year, start.month, start.day, 0.0)
    jd_end = to_julian_day(end.year, end.month, end.day, 24.0)

    events: list[dict] = []
    eclipse_days: set[str] = set()
    eclipse_jds: list[float] = []

    for eclipse_type, next_fn in (("solar", _sol_eclipse_when_glob), ("lunar", _lun_eclipse_when)):
        jd = jd_start
        for _ in range(16):
            try:
                _retflag, tret = next_fn(jd)
            except Exception:
                break
            eclipse_jd = float(tret[0])
            if eclipse_jd > jd_end:
                break

            y, m, d, _ = swe.revjul(eclipse_jd)
            exact_date = f"{int(y):04d}-{int(m):02d}-{int(d):02d}"
            eclipse_days.add(exact_date)
            eclipse_jds.append(eclipse_jd)

            body_id = PLANET_IDS["Sol"] if eclipse_type == "solar" else PLANET_IDS["Luna"]
            pos = calc_planet_position(eclipse_jd, body_id)
            if pos is not None:
                sensitive = float(pos["longitude"])
                best: tuple[str, float] | None = None
                for np in natal_planets:
                    orb = _min_hard_orb(sensitive, float(np["longitude"]))
                    if orb <= orb_limit and (best is None or orb < best[1]):
                        best = (str(np["name"]), orb)
                if best is not None:
                    if residence is not None:
                        vis, mag = eclipse_visibility(
                            eclipse_type,
                            eclipse_jd,
                            float(residence["latitude"]),
                            float(residence["longitude"]),
                        )
                    else:
                        vis, mag = None, None
                    events.append({
                        "date": exact_date,
                        "kind": "eclipse_solar" if eclipse_type == "solar" else "eclipse_lunar",
                        "natal": best[0],
                        "orb": round(best[1], 3),
                        "visible": vis,
                        "magnitude": mag,
                    })

            jd = eclipse_jd + 1.0

    for lun_jd, _phase, moon_lon in find_lunations(jd_start, jd_end):
        y, m, d, _ = swe.revjul(lun_jd)
        iso = f"{int(y):04d}-{int(m):02d}-{int(d):02d}"
        # Un eclipse no se repite como lunación
        if iso in eclipse_days or any(abs(lun_jd - ejd) < 0.5 for ejd in eclipse_jds):
            continue

        best = None
        for np in natal_planets:
            orb = _min_hard_orb(moon_lon, float(np["longitude"]))
            if orb <= orb_limit and (best is None or orb < best[1]):
                best = (str(np["name"]), orb)
        if best is not None:
            events.append({
                "date": iso,
                "kind": "lunation",
                "natal": best[0],
                "orb": round(best[1], 3),
                "visible": None,
                "magnitude": None,
            })

    events.sort(key=lambda e: e["date"])
    return events
