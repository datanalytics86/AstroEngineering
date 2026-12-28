"""Motor de BaZi (Cuatro Pilares del Destino) con Swiss Ephemeris (SPEC-005 §5.2).

Criterios (docs/consejo/criterios.md):
- Cambio de año en Lì Chūn (longitud solar 315°) en instante UTC.
- Cambio de mes en los 12 términos jié (cada 30° desde 315°) en instante UTC.
- Día y hora con la hora solar verdadera del lugar (longitud / 15 + ecuación del tiempo).
- Cambio de día a medianoche; entre 23:00 y 24:00 (hora solar) el tronco de la hora 子
  sigue la serie del día siguiente y se informa la alternativa `day_change_23`.
- Todas las tablas tradicionales se leen desde `backend/data/bazi.json`.
"""

from __future__ import annotations

import json
import os
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

import swisseph as swe

from .timezone import TZ_WARNING_AMBIGUOUS, TZ_WARNING_NONEXISTENT, resolve_birth_instant

# Misma configuración de efemérides que astro/chart.py (con respaldo Moshier).
EPHE_PATH = os.environ.get("EPHE_PATH", "/usr/share/swisseph/ephe")
swe.set_ephe_path(EPHE_PATH)

_BAZI_DATA_PATH = Path(__file__).resolve().parents[1] / "data" / "bazi.json"
_BAZI_TABLES: dict[str, Any] = json.loads(_BAZI_DATA_PATH.read_text(encoding="utf-8"))

_STEMS: str = _BAZI_TABLES["troncos"]
_BRANCHES: str = _BAZI_TABLES["ramas"]
_HIDDEN_STEMS: dict[str, str] = _BAZI_TABLES["tallos_ocultos"]["valores"]

# Etiquetas en español alineadas con el corpus del consejo.
_ELEMENTS: tuple[str, ...] = ("madera", "fuego", "tierra", "metal", "agua")
_ANIMALS: tuple[str, ...] = (
    "rata",
    "buey",
    "tigre",
    "conejo",
    "dragón",
    "serpiente",
    "caballo",
    "cabra",
    "mono",
    "gallo",
    "perro",
    "cerdo",
)

# Diez dioses indexados por (distancia_de_elemento, misma_polaridad).
_TEN_GODS: dict[tuple[int, bool], str] = {
    (0, True): "bi_jian",
    (0, False): "jie_cai",
    (1, True): "shi_shen",
    (1, False): "shang_guan",
    (2, True): "pian_cai",
    (2, False): "zheng_cai",
    (3, True): "qi_sha",
    (3, False): "zheng_guan",
    (4, True): "pian_yin",
    (4, False): "zheng_yin",
}

# Conjuntos de relaciones construidos desde backend/data/bazi.json.
_REL_TABLES = _BAZI_TABLES["relaciones"]
_CLASH_PAIRS: frozenset[frozenset[str]] = frozenset(
    frozenset(pair) for pair in _REL_TABLES["seis_choques"]["pares"]
)
_HARMONY_PAIRS: frozenset[frozenset[str]] = frozenset(
    frozenset(pair) for pair in _REL_TABLES["seis_armonias"]["pares"]
)
_HARM_PAIRS: frozenset[frozenset[str]] = frozenset(
    frozenset(pair) for pair in _REL_TABLES["seis_danos"]["pares"]
)
_PUNISHMENT_PAIRS: frozenset[frozenset[str]] = frozenset(
    frozenset(pair)
    for group in _REL_TABLES["castigos"]["grupos"].values()
    for pair in group
)
_SELF_PUNISHMENT_BRANCHES: str = _REL_TABLES["castigos"]["autocastigo"]

# Fecha ancla del ciclo sexagenario de días: 1949-10-01 = 甲子 (índice 0).
_DAY_ANCHOR = date(1949, 10, 1)
_TROPICAL_YEAR_DAYS = 365.2425
_PILLAR_ORDER: tuple[str, ...] = ("year", "month", "day", "hour")


def _sun_longitude_ut(jd_ut: float) -> float:
    """Longitud eclíptica real del Sol (0–360°) en UT, con respaldo Moshier."""
    for flags in (swe.FLG_SWIEPH, swe.FLG_MOSEPH):
        try:
            pos, _ = swe.calc_ut(jd_ut, swe.SUN, flags)
            return pos[0] % 360.0
        except Exception:
            continue
    raise RuntimeError("No se pudo calcular la longitud del Sol")


def _solcross_ut(target_lon: float, jd_start: float) -> float:
    """Instante JD (UT) en que el Sol cruza `target_lon`, con respaldo Moshier."""
    lon = target_lon % 360.0
    for flags in (swe.FLG_SWIEPH, swe.FLG_MOSEPH):
        try:
            return swe.solcross_ut(lon, jd_start, flags)
        except Exception:
            continue
    raise RuntimeError("No se pudo calcular el cruce solar")


def _jd_to_utc(jd_ut: float) -> datetime:
    """Convierte un Día Juliano (UT) a datetime aware en UTC."""
    y, m, d, h = swe.revjul(jd_ut)
    return datetime(int(y), int(m), int(d), tzinfo=timezone.utc) + timedelta(hours=h)


def _utc_to_jd(dt: datetime) -> float:
    """Convierte un datetime UTC a Día Juliano (UT)."""
    dt_utc = dt.astimezone(timezone.utc)
    hour_ut = (
        dt_utc.hour
        + dt_utc.minute / 60.0
        + (dt_utc.second + dt_utc.microsecond / 1_000_000.0) / 3600.0
    )
    return swe.julday(dt_utc.year, dt_utc.month, dt_utc.day, hour_ut)


def _find_jie_bracket(jd_ut: float) -> tuple[int, float, float]:
    """Devuelve `(indice_mes, prev_jie_jd, next_jie_jd)` con `prev_jie_jd <= jd_ut < next_jie_jd`.

    `indice_mes` va de 0 (Lì Chūn, 315°, rama 寅) a 11 (Xiǎo Hán, 285°, rama 丑).
    """
    sun_lon = _sun_longitude_ut(jd_ut)
    approx_idx = int(((sun_lon - 315.0) % 360.0) // 30.0)
    idx = (approx_idx - 1) % 12
    prev_jd = _solcross_ut((315.0 + 30.0 * idx) % 360.0, jd_ut - 70.0)

    while True:
        next_idx = (idx + 1) % 12
        next_jd = _solcross_ut((315.0 + 30.0 * next_idx) % 360.0, prev_jd + 1.0)
        if next_jd > jd_ut:
            return idx, prev_jd, next_jd
        idx = next_idx
        prev_jd = next_jd


def _bazi_year_from_jie(month_idx: int, prev_jie_jd: float) -> int:
    """Año BaZi exacto y coherente con el término jié que abrió el mes actual."""
    term_year = _jd_to_utc(prev_jie_jd + 0.5).year
    # Xiǎo Hán (month_idx == 11, principios de enero) pertenece al año BaZi anterior.
    return term_year - 1 if month_idx == 11 else term_year


def _ten_god(day_master_idx: int, stem_idx: int) -> str:
    """Calcula la clave de uno de los diez dioses respecto al tronco del día."""
    rel = ((stem_idx // 2) - (day_master_idx // 2)) % 5
    same_polarity = (day_master_idx % 2) == (stem_idx % 2)
    return _TEN_GODS[(rel, same_polarity)]


def _build_pillar(stem_idx: int, branch_idx: int, day_master_idx: int | None) -> dict:
    """Construye el diccionario estándar de un pilar BaZi."""
    stem_idx %= 10
    branch_idx %= 12
    stem = _STEMS[stem_idx]
    branch = _BRANCHES[branch_idx]
    return {
        "stem": stem,
        "branch": branch,
        "element": _ELEMENTS[stem_idx // 2],
        "polarity": "yang" if stem_idx % 2 == 0 else "yin",
        "animal": _ANIMALS[branch_idx],
        "hidden": list(_HIDDEN_STEMS[branch]),
        "ten_god": None if day_master_idx is None else _ten_god(day_master_idx, stem_idx),
    }


def _day_pillar_indices(solar_date: date) -> tuple[int, int]:
    """Índices (tronco, rama) del pilar del día para una fecha civil/solar."""
    cycle_idx = (solar_date - _DAY_ANCHOR).days % 60
    return cycle_idx % 10, cycle_idx % 12


def _hour_pillar_indices(day_stem_idx: int, hour: int) -> tuple[int, int]:
    """Índices (tronco, rama) del pilar de la hora.

    Entre 23:00 y 24:00 (hora solar) la rama es 子 y el tronco sigue el día siguiente.
    """
    hour_branch = ((hour + 1) // 2) % 12
    effective_day_stem = (day_stem_idx + 1) % 10 if hour == 23 else day_stem_idx
    zi_stem = ((effective_day_stem % 5) * 2) % 10
    hour_stem = (zi_stem + hour_branch) % 10
    return hour_stem, hour_branch


def _resolve_instant_preserving_dst(
    birth_date: str,
    birth_time: str,
    timezone_offset: float,
    tz_name: str | None,
) -> dict[str, Any]:
    """Resuelve hora local a UTC conservando `ambiguous_dst` y `nonexistent_dst`.

    Llama dos veces a `resolve_birth_instant`: cuando hay `tz_name`, la segunda
    llamada usa el `offset_hours` real de la zona para evitar que `offset_override`
    oculte un aviso DST.
    """
    first = resolve_birth_instant(birth_date, birth_time, timezone_offset, tz_name)
    if first["tz_name"]:
        return resolve_birth_instant(
            birth_date, birth_time, first["offset_hours"], first["tz_name"]
        )
    return first


def _branch_relations(
    segment_branch: str,
    natal_branches: dict[str, str | None],
) -> tuple[list[dict[str, str]], str]:
    """Calcula relaciones entre la rama de un tramo y las ramas natales, y su tono."""
    relations: list[dict[str, str]] = []
    has_clash = False
    has_harmony = False

    def _matches(kind: str, natal_branch: str) -> bool:
        pair = frozenset((segment_branch, natal_branch))
        if kind == "choque":
            return len(pair) == 2 and pair in _CLASH_PAIRS
        if kind == "armonia":
            return len(pair) == 2 and pair in _HARMONY_PAIRS
        if kind == "castigo":
            if segment_branch == natal_branch:
                return segment_branch in _SELF_PUNISHMENT_BRANCHES
            return pair in _PUNISHMENT_PAIRS
        if kind == "dano":
            return len(pair) == 2 and pair in _HARM_PAIRS
        return False

    for kind in ("choque", "armonia", "castigo", "dano"):
        for pillar_key in _PILLAR_ORDER:
            natal_branch = natal_branches.get(pillar_key)
            if natal_branch is None:
                continue
            if _matches(kind, natal_branch):
                relations.append({"kind": kind, "pillar": pillar_key})
                if kind == "choque":
                    has_clash = True
                elif kind == "armonia":
                    has_harmony = True

    if has_clash and has_harmony:
        tone = "mixto"
    elif has_clash:
        tone = "roce"
    elif has_harmony:
        tone = "apoyo"
    else:
        tone = "parejo"

    return relations, tone


def _build_month_segments(
    win_start: date,
    win_end: date,
    display_tz: timezone | ZoneInfo,
    day_master_idx: int,
    natal_branches: dict[str, str | None],
) -> list[dict]:
    """Construye tramos mensuales chinos sin huecos en [win_start, win_end]."""
    probe_utc = datetime(
        win_start.year, win_start.month, win_start.day, tzinfo=timezone.utc
    ) - timedelta(days=2)
    probe_jd = _utc_to_jd(probe_utc)
    cur_idx, cur_jd, _ = _find_jie_bracket(probe_jd)

    terms: list[tuple[float, int]] = [(cur_jd, cur_idx)]
    while True:
        nxt_idx = (cur_idx + 1) % 12
        nxt_jd = _solcross_ut((315.0 + 30.0 * nxt_idx) % 360.0, cur_jd + 1.0)
        terms.append((nxt_jd, nxt_idx))
        cur_jd, cur_idx = nxt_jd, nxt_idx
        if _jd_to_utc(cur_jd).astimezone(display_tz).date() > win_end:
            break

    segments: list[dict] = []
    for (jd_a, m_idx), (jd_b, _) in zip(terms, terms[1:]):
        date_a = _jd_to_utc(jd_a).astimezone(display_tz).date()
        date_b = _jd_to_utc(jd_b).astimezone(display_tz).date() - timedelta(days=1)
        seg_start = max(date_a, win_start)
        seg_end = min(date_b, win_end)
        if seg_start <= seg_end:
            bazi_year = _bazi_year_from_jie(m_idx, jd_a)
            y_stem = (bazi_year - 4) % 10
            m_stem = (((y_stem % 5) * 2 + 2) + m_idx) % 10
            m_branch = (2 + m_idx) % 12
            pillar = _build_pillar(m_stem, m_branch, day_master_idx)
            relations, tone = _branch_relations(pillar["branch"], natal_branches)
            segments.append(
                {
                    "start": seg_start.isoformat(),
                    "end": seg_end.isoformat(),
                    "pillar": pillar,
                    "relations": relations,
                    "tone": tone,
                }
            )
    return segments


def _build_year_segments(
    win_start: date,
    win_end: date,
    display_tz: timezone | ZoneInfo,
    day_master_idx: int,
    natal_branches: dict[str, str | None],
) -> list[dict]:
    """Construye tramos anuales chinos (cambios en Lì Chūn) en [win_start, win_end]."""
    terms: list[tuple[float, int]] = []
    for yr in range(win_start.year - 1, win_end.year + 2):
        lc_jd = _solcross_ut(315.0, swe.julday(yr, 1, 15, 0.0))
        terms.append((lc_jd, yr))

    segments: list[dict] = []
    for (jd_a, bazi_year), (jd_b, _) in zip(terms, terms[1:]):
        date_a = _jd_to_utc(jd_a).astimezone(display_tz).date()
        date_b = _jd_to_utc(jd_b).astimezone(display_tz).date() - timedelta(days=1)
        seg_start = max(date_a, win_start)
        seg_end = min(date_b, win_end)
        if seg_start <= seg_end:
            y_stem = (bazi_year - 4) % 10
            y_branch = (bazi_year - 4) % 12
            pillar = _build_pillar(y_stem, y_branch, day_master_idx)
            relations, tone = _branch_relations(pillar["branch"], natal_branches)
            segments.append(
                {
                    "start": seg_start.isoformat(),
                    "end": seg_end.isoformat(),
                    "pillar": pillar,
                    "relations": relations,
                    "tone": tone,
                }
            )
    return segments


def _build_luck(
    sex: str,
    year_stem_idx: int,
    month_stem_idx: int,
    month_branch_idx: int,
    day_master_idx: int,
    jd_ut: float,
    prev_jie_jd: float,
    next_jie_jd: float,
    birth_date_obj: date,
    approximate: bool,
) -> dict:
    """Calcula los 9 ciclos de suerte (大运) de 10 años cada uno."""
    year_is_yang = (year_stem_idx % 2) == 0
    forward = (year_is_yang and sex == "M") or ((not year_is_yang) and sex == "F")
    step = 1 if forward else -1

    delta_days = (next_jie_jd - jd_ut) if forward else (jd_ut - prev_jie_jd)
    total_months_rounded = round(delta_days * 4.0)
    start_years, start_months = divmod(total_months_rounded, 12)

    # Fechas con el valor sin redondear (3 días = 1 año).
    exact_start_years = delta_days / 3.0
    boundaries = [
        birth_date_obj + timedelta(days=round((exact_start_years + 10.0 * i) * _TROPICAL_YEAR_DAYS))
        for i in range(10)
    ]

    cycles: list[dict] = []
    for i in range(9):
        c_stem = (month_stem_idx + step * (i + 1)) % 10
        c_branch = (month_branch_idx + step * (i + 1)) % 12
        cycles.append(
            {
                "start": boundaries[i].isoformat(),
                "end": (boundaries[i + 1] - timedelta(days=1)).isoformat(),
                "pillar": _build_pillar(c_stem, c_branch, day_master_idx),
            }
        )

    return {
        "direction": "forward" if forward else "backward",
        "start_years": start_years,
        "start_months": start_months,
        "approximate": approximate,
        "cycles": cycles,
    }


def compute_bazi(req: dict[str, Any]) -> dict[str, Any]:
    """Calcula carta BaZi completa, ciclos de suerte y tramos de ventana.

    Función pura que recibe un diccionario compatible con `CouncilRequest`.
    """
    birth_date: str = req["birth_date"]
    birth_time: str = req["birth_time"]
    birth_time_known: bool = bool(req.get("birth_time_known", True))
    longitude: float = float(req["longitude"])
    timezone_offset: float = float(req["timezone_offset"])
    tz_name: str | None = (req.get("tz_name") or "").strip() or None
    sex: str | None = req.get("sex")
    residence_tz: str | None = (req.get("residence_tz") or "").strip() or None
    start_date: str = req["start_date"]
    end_date: str = req["end_date"]

    effective_time = birth_time if birth_time_known else "12:00"
    instant = _resolve_instant_preserving_dst(
        birth_date, effective_time, timezone_offset, tz_name
    )
    utc_dt: datetime = instant["utc"]
    jd_ut = _utc_to_jd(utc_dt)

    # Año y mes con el instante UTC y términos jié reales.
    month_idx, prev_jie_jd, next_jie_jd = _find_jie_bracket(jd_ut)
    bazi_year = _bazi_year_from_jie(month_idx, prev_jie_jd)
    year_stem_idx = (bazi_year - 4) % 10
    year_branch_idx = (bazi_year - 4) % 12
    month_stem_idx = (((year_stem_idx % 5) * 2 + 2) + month_idx) % 10
    month_branch_idx = (2 + month_idx) % 12

    # Hora solar verdadera: UTC + longitud / 15 + ecuación del tiempo.
    eot_days = swe.time_equ(jd_ut)
    solar_dt = utc_dt + timedelta(hours=longitude / 15.0) + timedelta(days=eot_days)

    day_stem_idx, day_branch_idx = _day_pillar_indices(solar_dt.date())
    day_master_idx = day_stem_idx

    hour_pillar: dict | None = None
    alternatives: list[dict] = []
    true_solar_time: str | None = None
    warnings: list[str] = []

    if birth_time_known:
        hour_stem_idx, hour_branch_idx = _hour_pillar_indices(day_stem_idx, solar_dt.hour)
        hour_pillar = _build_pillar(hour_stem_idx, hour_branch_idx, day_master_idx)
        true_solar_time = f"{solar_dt.hour:02d}:{solar_dt.minute:02d}"

        # Entre 23:00 y 24:00 (hora solar): informar alternativa del día siguiente.
        if solar_dt.hour == 23:
            alt_stem, alt_branch = _day_pillar_indices(solar_dt.date() + timedelta(days=1))
            alternatives.append(
                {
                    "reason": "day_change_23",
                    "day": _build_pillar(alt_stem, alt_branch, None),
                }
            )

        # Aviso clock_vs_solar: comparar pilares de día y hora con la hora del reloj.
        clock_date = date.fromisoformat(birth_date)
        clock_hh, _clock_mm = map(int, birth_time.split(":"))
        clock_day = _day_pillar_indices(clock_date)
        clock_hour = _hour_pillar_indices(clock_day[0], clock_hh)
        if clock_day != (day_stem_idx, day_branch_idx) or clock_hour != (
            hour_stem_idx,
            hour_branch_idx,
        ):
            warnings.append("clock_vs_solar")

        # Aviso hour_boundary: a 15 minutos o menos de un cambio de hora china (01, 03, ..., 23).
        solar_minutes = (
            solar_dt.hour * 60.0
            + solar_dt.minute
            + (solar_dt.second + solar_dt.microsecond / 1_000_000.0) / 60.0
        )
        since_odd = (solar_minutes - 60.0) % 120.0
        dist_to_boundary = min(since_odd, 120.0 - since_odd)
        if dist_to_boundary <= 15.0:
            warnings.append("hour_boundary")

    # Aviso solar_term: a un día (24 h) o menos de un término jié.
    if min(jd_ut - prev_jie_jd, next_jie_jd - jd_ut) <= 1.0:
        warnings.append("solar_term")

    # Avisos DST de resolve_birth_instant (solo ambiguous_dst / nonexistent_dst).
    if birth_time_known and instant["tz_warning"] in (
        TZ_WARNING_AMBIGUOUS,
        TZ_WARNING_NONEXISTENT,
    ):
        warnings.append(instant["tz_warning"])

    year_pillar = _build_pillar(year_stem_idx, year_branch_idx, day_master_idx)
    month_pillar = _build_pillar(month_stem_idx, month_branch_idx, day_master_idx)
    day_pillar = _build_pillar(day_stem_idx, day_branch_idx, None)

    natal_branches: dict[str, str | None] = {
        "year": year_pillar["branch"],
        "month": month_pillar["branch"],
        "day": day_pillar["branch"],
        "hour": None if hour_pillar is None else hour_pillar["branch"],
    }

    luck: dict | None = None
    if sex in ("F", "M"):
        luck = _build_luck(
            sex=sex,
            year_stem_idx=year_stem_idx,
            month_stem_idx=month_stem_idx,
            month_branch_idx=month_branch_idx,
            day_master_idx=day_master_idx,
            jd_ut=jd_ut,
            prev_jie_jd=prev_jie_jd,
            next_jie_jd=next_jie_jd,
            birth_date_obj=date.fromisoformat(birth_date),
            approximate=not birth_time_known,
        )

    display_tz_name = residence_tz or tz_name
    display_tz: timezone | ZoneInfo = (
        ZoneInfo(display_tz_name) if display_tz_name else timezone.utc
    )
    win_start = date.fromisoformat(start_date)
    win_end = date.fromisoformat(end_date)

    months = _build_month_segments(
        win_start, win_end, display_tz, day_master_idx, natal_branches
    )
    years = _build_year_segments(
        win_start, win_end, display_tz, day_master_idx, natal_branches
    )

    return {
        "day_master": _STEMS[day_master_idx],
        "pillars": {
            "year": year_pillar,
            "month": month_pillar,
            "day": day_pillar,
            "hour": hour_pillar,
        },
        "alternatives": alternatives,
        "warnings": warnings,
        "true_solar_time": true_solar_time,
        "luck": luck,
        "months": months,
        "years": years,
    }
