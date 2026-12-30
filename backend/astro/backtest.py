"""
Carga diaria de muchos años, para contrastar hechos pasados con el pronóstico (Ronda 4).

Da lo mismo que `calibration.day_load` día por día, pero sin comparar cada planeta
con cada punto: guarda de antemano en qué grados hay contacto.
"""

from __future__ import annotations

from datetime import date, timedelta

from .calibration import (
    _BASE_SCORES,
    CALIBRATED_POINTS,
    GENERATIONAL_POINTS,
    MAJOR_ASPECTS,
    TRANSIT_PLANETS,
    percentile,
)
from .chart import PLANET_IDS, calc_planet_position, to_julian_day

# (grado exacto, orbe máximo, peso, ¿cuenta en el método personal?)
Target = tuple[float, float, float, bool]


def _targets_by_degree(points: list[dict], planet: str) -> list[list[Target]]:
    table: list[list[Target]] = [[] for _ in range(360)]
    for pt in points:
        for aspect, angle, max_orb in MAJOR_ASPECTS:
            weight = _BASE_SCORES[(planet, pt["name"], aspect)]
            for side in {angle, -angle % 360.0}:
                exact = (float(pt["longitude"]) + side) % 360.0
                target = (exact, max_orb, weight, pt["name"] not in GENERATIONAL_POINTS)
                reach = int(max_orb) + 1
                for deg in range(int(exact) - reach, int(exact) + reach + 1):
                    table[deg % 360].append(target)
    return table


def load_history(natal_planets: list[dict], start_date: str, end_date: str) -> dict:
    """Carga y percentil diarios (12:00 UT) con los dos métodos, ambos días incluidos."""
    points = [p for p in natal_planets if p.get("name") in CALIBRATED_POINTS]
    tables = {planet: _targets_by_degree(points, planet) for planet in TRANSIT_PLANETS}
    start = date.fromisoformat(start_date)
    days = (date.fromisoformat(end_date) - start).days + 1

    out: dict[str, dict[str, list[float]]] = {
        "actual": {"load": [], "percentile": []},
        "personal": {"load": [], "percentile": []},
    }
    for i in range(days):
        d = start + timedelta(days=i)
        jd = to_julian_day(d.year, d.month, d.day, 12.0)
        total = own = 0.0
        for planet in TRANSIT_PLANETS:
            pos = calc_planet_position(jd, PLANET_IDS[planet])
            if pos is None:
                continue
            lon = pos["longitude"]
            for exact, max_orb, weight, is_personal in tables[planet][int(lon) % 360]:
                orb = abs((lon - exact + 180.0) % 360.0 - 180.0)
                if orb < max_orb:
                    part = weight * (1.0 - orb / max_orb)
                    total += part
                    if is_personal:
                        own += part
        for method, load in (("actual", total), ("personal", own)):
            out[method]["load"].append(round(load, 4))
            out[method]["percentile"].append(percentile(load, points, "dia", method == "personal"))
    return {"start_date": start_date, "methods": out}
