"""
Calibración estadística de intensidad de tránsitos (SPEC-003).

Calcula la carga diaria de tránsitos y convierte cargas diarias o mensuales
a percentiles [0.0, 100.0] frente a una población sintética de referencia
almacenada en backend/data/intensity_reference.json.

Este módulo no importa transits.py para evitar importaciones circulares.
"""

from __future__ import annotations

from bisect import bisect_right
from functools import lru_cache
import json
from pathlib import Path

from .aspects import ASPECTS, TRANSIT_ORBS, angular_distance, score_transit

# Planetas transitantes considerados en la carga diaria (igual que TRANSIT_PLANETS).
TRANSIT_PLANETS: tuple[str, ...] = (
    "Júpiter",
    "Saturno",
    "Urano",
    "Neptuno",
    "Plutón",
    "Marte",
)

# Puntos natales considerados: Sol a Plutón, Ascendente y MC.
# Se ignoran explícitamente Nodo Norte y Quirón.
NATAL_PLANETS: tuple[str, ...] = (
    "Sol",
    "Luna",
    "Mercurio",
    "Venus",
    "Marte",
    "Júpiter",
    "Saturno",
    "Urano",
    "Neptuno",
    "Plutón",
)
ANGLE_POINTS: tuple[str, ...] = ("Ascendente", "MC")
CALIBRATED_POINTS: frozenset[str] = frozenset(NATAL_PLANETS + ANGLE_POINTS)

# Puntos natales casi iguales para toda una generación (docs/ronda4/PROPUESTA.md).
# El método "personal" los deja fuera; el "actual" los cuenta.
GENERATIONAL_POINTS: frozenset[str] = frozenset(("Urano", "Neptuno", "Plutón"))

# Aspectos mayores considerados en la carga diaria.
MAJOR_ASPECT_NAMES: tuple[str, ...] = (
    "Conjunción",
    "Sextil",
    "Cuadratura",
    "Trígono",
    "Oposición",
)

_ASPECT_ANGLES: dict[str, float] = {a["name"]: float(a["angle"]) for a in ASPECTS}
MAJOR_ASPECTS: tuple[tuple[str, float, float], ...] = tuple(
    (name, _ASPECT_ANGLES[name], float(TRANSIT_ORBS[name]))
    for name in MAJOR_ASPECT_NAMES
)

# Pesos base a orbe 0.0 precalculados con score_transit para evitar recálculo repetido.
_BASE_SCORES: dict[tuple[str, str, str], float] = {
    (tp, np, asp): score_transit(tp, np, asp, 0.0)
    for tp in TRANSIT_PLANETS
    for np in CALIBRATED_POINTS
    for asp in MAJOR_ASPECT_NAMES
}

VALID_SCALES: tuple[str, ...] = ("dia", "mes")
_REFERENCE_PATH: Path = Path(__file__).resolve().parent.parent / "data" / "intensity_reference.json"


@lru_cache(maxsize=1)
def _load_reference() -> dict:
    """Carga una sola vez la tabla de cuantiles de referencia desde disco."""
    with _REFERENCE_PATH.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def _select_group(points: list[dict]) -> str:
    """Devuelve 'con_angulos' si están presentes Ascendente y MC; si no, 'sin_angulos'."""
    names = {pt.get("name") for pt in points}
    if "Ascendente" in names and "MC" in names:
        return "con_angulos"
    return "sin_angulos"


def day_load(sky: dict[str, float], points: list[dict]) -> float:
    """Calcula la carga diaria de tránsitos para el cielo a las 12:00 UT.

    Fórmula (SPEC-003 §5.2):
        carga(día) = Σ score_transit(transitante, natal, aspecto, 0.0)
                     × (1 − orbe / orbe_máximo)
    sobre los planetas en TRANSIT_PLANETS, los puntos natales Sol..Plutón + Asc/MC
    (ignorando Nodo Norte y Quirón) y los cinco aspectos mayores, para orbes
    estrictamente menores al orbe máximo de TRANSIT_ORBS.
    """
    active_sky: list[tuple[str, float]] = [
        (tp_name, float(sky[tp_name]))
        for tp_name in TRANSIT_PLANETS
        if tp_name in sky and sky[tp_name] is not None
    ]
    if not active_sky or not points:
        return 0.0

    valid_points: list[tuple[str, float]] = [
        (str(pt["name"]), float(pt["longitude"]))
        for pt in points
        if pt.get("name") in CALIBRATED_POINTS and pt.get("longitude") is not None
    ]
    if not valid_points:
        return 0.0

    total = 0.0
    for tp_name, tp_lon in active_sky:
        for np_name, np_lon in valid_points:
            angle = angular_distance(tp_lon, np_lon)
            for asp_name, asp_angle, max_orb in MAJOR_ASPECTS:
                orb = abs(angle - asp_angle)
                if orb < max_orb:
                    total += _BASE_SCORES[(tp_name, np_name, asp_name)] * (1.0 - orb / max_orb)
    return total


def percentile(value: float, points: list[dict], scale: str, personal: bool = False) -> float:
    """Convierte una carga diaria o mensual en un percentil entre 0 y 100 (un decimal).

    Args:
        value: Carga del día (scale='dia') o promedio mensual (scale='mes').
        points: Puntos natales del payload; define si se usa 'con_angulos' o 'sin_angulos'.
        scale: 'dia' o 'mes'.
        personal: usa la población calculada sin GENERATIONAL_POINTS (solo escala 'dia').

    Returns:
        Percentil en [0.0, 100.0] redondeado a un decimal.
    """
    if scale not in VALID_SCALES:
        raise ValueError(f"Escala inválida: {scale!r}. Use 'dia' o 'mes'.")

    ref = _load_reference()
    group = _select_group(points) + ("_personal" if personal else "")
    quantiles: list[float] = ref[group][scale]

    n = len(quantiles)
    if n < 2:
        raise ValueError("La tabla de cuantiles de referencia es inválida.")

    if value <= quantiles[0]:
        return 0.0
    if value >= quantiles[-1]:
        return 100.0

    idx = bisect_right(quantiles, value)
    lo = quantiles[idx - 1]
    hi = quantiles[idx]
    frac = (value - lo) / (hi - lo) if hi > lo else 0.0
    pct = 100.0 * ((idx - 1) + frac) / (n - 1)
    return round(min(100.0, max(0.0, pct)), 1)
