"""
Genera la tabla de referencia estadística backend/data/intensity_reference.json (SPEC-003 §5.2).

Usa datos 100 % sintéticos con semilla fija (20261223), sin numpy ni dependencias nuevas:
- 600 cartas sintéticas con latitudes entre -55° y 60°.
- 4 ventanas de 30 días por carta distribuidas entre 2020 y 2035.
- 1.001 cuantiles por escala ('dia', 'mes') y por conjunto ('con_angulos', 'sin_angulos').

Ejecutar este script dos veces produce exactamente el mismo archivo (mismo SHA-256).
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
import hashlib
import json
from pathlib import Path
import random
import sys

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from astro.calibration import GENERATIONAL_POINTS, NATAL_PLANETS, TRANSIT_PLANETS, day_load
from astro.chart import PLANET_IDS, calc_planet_position, to_julian_day
from astro.houses import calc_houses

SEED = 20261223
NUM_CHARTS = 600
WINDOWS_PER_CHART = 4
WINDOW_DAYS = 30
YEAR_START = 2020
YEAR_END = 2035
LAT_MIN = -55.0
LAT_MAX = 60.0
QUANTILES_COUNT = 1001

# Rango de nacimientos sintéticos representativo de la población usuaria (1945–2015).
BIRTH_START = datetime(1945, 1, 1, 0, 0)
BIRTH_END = datetime(2015, 1, 1, 0, 0)

OUTPUT_PATH = BACKEND_DIR / "data" / "intensity_reference.json"


def compute_quantiles(values: list[float], count: int = QUANTILES_COUNT) -> list[float]:
    """Calcula `count` cuantiles equiespaciados en [0, 1] con interpolación lineal."""
    if not values:
        raise ValueError("No se pueden calcular cuantiles de una muestra vacía.")
    ordered = sorted(values)
    n = len(ordered)
    if n == 1:
        return [round(ordered[0], 4)] * count

    steps = count - 1
    out: list[float] = []
    for k in range(count):
        pos = (k / steps) * (n - 1)
        lo = int(pos)
        hi = min(lo + 1, n - 1)
        frac = pos - lo
        q = ordered[lo] + (ordered[hi] - ordered[lo]) * frac
        out.append(round(q, 4))
    return out


def _build_sky_table(start: date, end: date) -> list[dict[str, float]]:
    """Precalcula las longitudes eclípticas de TRANSIT_PLANETS a las 12:00 UT cada día."""
    total_days = (end - start).days + 1
    table: list[dict[str, float]] = []
    for offset in range(total_days):
        d = start + timedelta(days=offset)
        jd = to_julian_day(d.year, d.month, d.day, 12.0)
        sky: dict[str, float] = {}
        for name in TRANSIT_PLANETS:
            pos = calc_planet_position(jd, PLANET_IDS[name])
            if pos is not None:
                sky[name] = pos["longitude"]
        table.append(sky)
    return table


def _synthetic_chart_points(rng: random.Random) -> tuple[list[dict], list[dict]]:
    """Genera una carta sintética y devuelve sus listas (sin_angulos, con_angulos)."""
    minutes_span = int((BIRTH_END - BIRTH_START).total_seconds() // 60)
    dt = BIRTH_START + timedelta(minutes=rng.randrange(minutes_span))
    lat = rng.uniform(LAT_MIN, LAT_MAX)
    lon = rng.uniform(-180.0, 180.0)
    jd = to_julian_day(dt.year, dt.month, dt.day, dt.hour + dt.minute / 60.0)

    sin_angulos: list[dict] = []
    for name in NATAL_PLANETS:
        pos = calc_planet_position(jd, PLANET_IDS[name])
        if pos is not None:
            sin_angulos.append({"name": name, "longitude": pos["longitude"]})

    houses = calc_houses(jd, lat, lon)
    con_angulos = sin_angulos + [
        {"name": "Ascendente", "longitude": houses["ascendant"]["longitude"]},
        {"name": "MC", "longitude": houses["midheaven"]["longitude"]},
    ]
    return sin_angulos, con_angulos


def build_reference(output_path: Path = OUTPUT_PATH) -> dict:
    """Construye y escribe la tabla de referencia determinista."""
    rng = random.Random(SEED)
    period_start = date(YEAR_START, 1, 1)
    period_end = date(YEAR_END, 12, 31)
    sky_table = _build_sky_table(period_start, period_end)
    max_start_offset = len(sky_table) - WINDOW_DAYS

    day_loads_con: list[float] = []
    day_loads_sin: list[float] = []
    personal_con: list[float] = []
    personal_sin: list[float] = []
    month_loads_con: list[float] = []
    month_loads_sin: list[float] = []

    for _ in range(NUM_CHARTS):
        pts_sin, pts_con = _synthetic_chart_points(rng)
        own_sin = [p for p in pts_sin if p["name"] not in GENERATIONAL_POINTS]
        own_con = [p for p in pts_con if p["name"] not in GENERATIONAL_POINTS]
        for _ in range(WINDOWS_PER_CHART):
            start_idx = rng.randrange(max_start_offset + 1)
            win_sum_con = 0.0
            win_sum_sin = 0.0
            for offset in range(WINDOW_DAYS):
                sky = sky_table[start_idx + offset]
                load_sin = day_load(sky, pts_sin)
                load_con = day_load(sky, pts_con)
                day_loads_sin.append(load_sin)
                day_loads_con.append(load_con)
                personal_sin.append(day_load(sky, own_sin))
                personal_con.append(day_load(sky, own_con))
                win_sum_sin += load_sin
                win_sum_con += load_con
            month_loads_sin.append(win_sum_sin / WINDOW_DAYS)
            month_loads_con.append(win_sum_con / WINDOW_DAYS)

    payload = {
        "version": 1,
        "seed": SEED,
        "charts": NUM_CHARTS,
        "windows_per_chart": WINDOWS_PER_CHART,
        "window_days": WINDOW_DAYS,
        "year_range": [YEAR_START, YEAR_END],
        "latitude_range": [LAT_MIN, LAT_MAX],
        "quantiles_count": QUANTILES_COUNT,
        "con_angulos": {
            "dia": compute_quantiles(day_loads_con),
            "mes": compute_quantiles(month_loads_con),
        },
        "sin_angulos": {
            "dia": compute_quantiles(day_loads_sin),
            "mes": compute_quantiles(month_loads_sin),
        },
        "con_angulos_personal": {"dia": compute_quantiles(personal_con)},
        "sin_angulos_personal": {"dia": compute_quantiles(personal_sin)},
    }

    output_path.parent.mkdir(parents=True, exist_ok=True)
    serialized = json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n"
    output_path.write_text(serialized, encoding="utf-8")
    return payload


def main() -> None:
    build_reference(OUTPUT_PATH)
    data = OUTPUT_PATH.read_bytes()
    sha = hashlib.sha256(data).hexdigest()
    print(f"Generado: {OUTPUT_PATH} ({len(data)} bytes, sha256={sha})")


if __name__ == "__main__":
    main()
