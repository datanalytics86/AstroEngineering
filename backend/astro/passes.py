"""
Detección y refinamiento numérico de pasadas exactas de tránsitos planetarios.

Calcula muestras cada medio día, detecta todos los cruces de distancia angular
con signo (incluidas pasadas múltiples por retrogradación) y refina cada raíz
mediante bisección. No importa ``transits.py`` para evitar dependencias circulares.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import swisseph as swe

from .chart import calc_planet_position

_HALF_DAY = 0.5
_MAX_BRACKET_DEG = 20.0
_BISECT_ITERATIONS = 50
_BISECT_TOL_DAYS = 1e-9
_END_EPS_DAYS = 1e-9


def _signed_distance(lon: float, target: float) -> float:
    """Distancia angular con signo (lon - target) en el intervalo [-180, 180)."""
    return (lon - target + 180.0) % 360.0 - 180.0


def _unique_targets(natal_lon: float, aspect_angle: float) -> list[float]:
    """Longitudes objetivo (natal ± ángulo) sin duplicar en 0° ni en 180°."""
    targets: list[float] = []
    seen: set[float] = set()
    for raw in (natal_lon + aspect_angle, natal_lon - aspect_angle):
        normalized = raw % 360.0
        key = round(normalized, 6) % 360.0
        if key not in seen:
            seen.add(key)
            targets.append(normalized)
    return targets


def _bisect_root(
    planet_id: int,
    target: float,
    a: float,
    b: float,
    fa: float,
) -> float:
    """Refina por bisección una raíz de distancia angular con signo en [a, b]."""
    for _ in range(_BISECT_ITERATIONS):
        mid = (a + b) / 2.0
        if mid == a or mid == b or (b - a) <= _BISECT_TOL_DAYS:
            return mid
        pos = calc_planet_position(mid, planet_id)
        if pos is None:
            return mid
        fm = _signed_distance(pos["longitude"], target)
        if fm == 0.0:
            return mid
        if (fa < 0.0 and fm < 0.0) or (fa > 0.0 and fm > 0.0):
            a = mid
            fa = fm
        else:
            b = mid
    return (a + b) / 2.0


def half_day_samples(
    planet_id: int,
    jd0: float,
    jd1: float,
) -> list[tuple[float, float]]:
    """Muestrea ``(jd, longitud)`` del planeta cada 0,5 días en ``[jd0, jd1]``.

    Siempre incluye el extremo final ``jd1`` (sin duplicarlo cuando coincide con
    la malla de 0,5 días). Si ``jd1 < jd0`` devuelve una lista vacía.
    """
    if jd1 < jd0:
        return []

    samples: list[tuple[float, float]] = []
    step_idx = 0
    while True:
        jd = jd0 + step_idx * _HALF_DAY
        if jd >= jd1:
            break
        pos = calc_planet_position(jd, planet_id)
        if pos is not None:
            samples.append((jd, pos["longitude"]))
        step_idx += 1

    pos_end = calc_planet_position(jd1, planet_id)
    if pos_end is not None:
        if not samples or (jd1 - samples[-1][0]) > _END_EPS_DAYS:
            samples.append((jd1, pos_end["longitude"]))
        else:
            samples[-1] = (jd1, pos_end["longitude"])

    return samples


def find_exact_passes(
    planet_id: int,
    natal_lon: float,
    aspect_angle: float,
    samples: list[tuple[float, float]],
) -> list[float]:
    """Encuentra en orden cronológico los JD de todas las pasadas exactas.

    Evalúa los objetivos ``natal_lon + aspect_angle`` y ``natal_lon - aspect_angle``
    (deduplicados en 0° y 180°). Trabaja con distancia angular con signo, descarta
    los saltos del lado opuesto exigiendo ``|distancia| < 20°`` en ambos extremos
    y cuenta una sola vez las raíces exactas que caen sobre una muestra.
    """
    if not samples:
        return []

    passes: list[float] = []
    targets = _unique_targets(natal_lon, aspect_angle)

    for target in targets:
        dists = [_signed_distance(lon, target) for _, lon in samples]
        for idx, dist in enumerate(dists):
            if dist == 0.0:
                passes.append(samples[idx][0])

        for idx in range(len(samples) - 1):
            da = dists[idx]
            db = dists[idx + 1]
            if (
                ((da < 0.0 < db) or (db < 0.0 < da))
                and abs(da) < _MAX_BRACKET_DEG
                and abs(db) < _MAX_BRACKET_DEG
            ):
                root = _bisect_root(
                    planet_id,
                    target,
                    samples[idx][0],
                    samples[idx + 1][0],
                    da,
                )
                passes.append(root)

    passes.sort()
    return passes


def pass_payload(jd: float, planet_id: int, tz_name: str | None) -> dict:
    """Construye la representación serializable de una pasada exacta.

    Redondea el instante UT al segundo más cercano usando ``timedelta`` para
    propagar correctamente los acarreos de segundo, minuto, hora y día.
    """
    year, month, day, hour = swe.revjul(jd)
    utc_dt = datetime(int(year), int(month), int(day), tzinfo=timezone.utc) + timedelta(
        seconds=round(hour * 3600.0)
    )
    utc_str = (
        f"{utc_dt.year:04d}-{utc_dt.month:02d}-{utc_dt.day:02d}"
        f"T{utc_dt.hour:02d}:{utc_dt.minute:02d}:{utc_dt.second:02d}Z"
    )
    local_date = (
        utc_dt.astimezone(ZoneInfo(tz_name)).date().isoformat()
        if tz_name
        else None
    )
    pos = calc_planet_position(jd, planet_id)
    retrograde = bool(pos["retrograde"]) if pos is not None else False

    return {
        "utc": utc_str,
        "local_date": local_date,
        "retrograde": retrograde,
    }
