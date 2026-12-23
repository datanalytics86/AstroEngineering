"""Cielo local: lunaciones exactas y visibilidad local de eclipses.

Módulo independiente de `transits.py` para evitar importaciones circulares.
Usa Swiss Ephemeris con el mismo respaldo Moshier que `backend/astro/chart.py`.
"""

from __future__ import annotations

import swisseph as swe

from .chart import calc_planet_position

_LUNATION_STEP_DAYS = 0.25
_MAX_BRACKET_DEG = 20.0
_BISECTION_ITERS = 52
_ECLIPSE_MATCH_TOL_DAYS = 0.5


def _signed_angle(angle: float) -> float:
    """Normaliza una diferencia angular al intervalo [-180°, 180°)."""
    return (angle + 180.0) % 360.0 - 180.0


def _body_longitude(planet_id: int, jd: float) -> float:
    """Longitud eclíptica geocéntrica en grados usando SWIEPH con respaldo Moshier."""
    pos = calc_planet_position(jd, planet_id)
    if pos is None:
        raise RuntimeError(f"No se pudo calcular la posición del cuerpo {planet_id} en JD {jd}")
    return float(pos["longitude"])


def _elongation(jd: float) -> float:
    """Elongación Luna − Sol en grados."""
    return _body_longitude(swe.MOON, jd) - _body_longitude(swe.SUN, jd)


def _bisect_elongation(target: float, a: float, b: float, fa: float) -> float:
    """Refina por bisección la raíz de `_signed_angle(elong(jd) - target)` en [a, b]."""
    for _ in range(_BISECTION_ITERS):
        m = (a + b) / 2.0
        if m == a or m == b:
            break
        fm = _signed_angle(_elongation(m) - target)
        if fa * fm <= 0.0:
            b = m
        else:
            a, fa = m, fm
    return (a + b) / 2.0


def find_lunations(jd0: float, jd1: float) -> list[tuple[float, str, float]]:
    """Encuentra todas las lunas nuevas y llenas exactas en el intervalo [jd0, jd1].

    Busca por bisección las raíces de la elongación Luna − Sol en 0° ("nueva")
    y 180° ("llena").

    Args:
        jd0: Día Juliano UT de inicio del rango.
        jd1: Día Juliano UT de fin del rango.

    Returns:
        Lista ordenada cronológicamente de tuplas
        `(jd_exacto, "nueva" | "llena", longitud_luna)`.
    """
    if jd1 < jd0:
        return []

    lunations: list[tuple[float, str, float]] = []
    targets = ((0.0, "nueva"), (180.0, "llena"))

    j = float(jd0)
    el_j = _elongation(j)

    # Caso borde: raíz exactamente en el extremo inicial jd0
    for target, kind in targets:
        if _signed_angle(el_j - target) == 0.0:
            lunations.append((j, kind, _body_longitude(swe.MOON, j)))

    while j < jd1:
        k = min(j + _LUNATION_STEP_DAYS, jd1)
        el_k = _elongation(k)
        for target, kind in targets:
            fj = _signed_angle(el_j - target)
            fk = _signed_angle(el_k - target)
            if fj < 0.0 <= fk and abs(fj) < _MAX_BRACKET_DEG and abs(fk) < _MAX_BRACKET_DEG:
                jd_exact = _bisect_elongation(target, j, k, fj)
                moon_lon = _body_longitude(swe.MOON, jd_exact)
                lunations.append((jd_exact, kind, moon_lon))
        j, el_j = k, el_k

    lunations.sort(key=lambda item: item[0])
    return lunations


def eclipse_visibility(
    kind: str,
    jd_max: float,
    lat: float,
    lon: float,
) -> tuple[bool, float | None]:
    """Determina si un eclipse es visible desde una ubicación geográfica.

    Consulta `swe.sol_eclipse_when_loc` o `swe.lun_eclipse_when_loc` a partir de
    `jd_max - 1` (con respaldo Moshier). El eclipse se considera visible si el
    máximo local ocurre a menos de 0,5 días de `jd_max`.

    Args:
        kind: Tipo de eclipse, `"solar"` o `"lunar"`.
        jd_max: Día Juliano UT del máximo global del eclipse.
        lat: Latitud geográfica en grados (norte positivo).
        lon: Longitud geográfica en grados (este positivo).

    Returns:
        Tupla `(visible, magnitud)`. Devuelve `(False, None)` si el eclipse no
        se observa desde la ubicación indicada.
    """
    if kind == "solar":
        locator = swe.sol_eclipse_when_loc
    elif kind == "lunar":
        locator = swe.lun_eclipse_when_loc
    else:
        raise ValueError(f"Tipo de eclipse no soportado: {kind!r}. Usa 'solar' o 'lunar'.")

    # Swiss Ephemeris espera geopos en orden (longitud, latitud, altitud en m)
    geopos = (float(lon), float(lat), 0.0)
    search_start = float(jd_max) - 1.0

    result = None
    for flags in (swe.FLG_SWIEPH, swe.FLG_MOSEPH):
        try:
            result = locator(search_start, geopos, flags, False)
            break
        except Exception:
            continue

    if result is None:
        return (False, None)

    retflag, tret, attr = result
    if retflag <= 0 or not (retflag & swe.ECL_VISIBLE):
        return (False, None)

    if abs(tret[0] - jd_max) >= _ECLIPSE_MATCH_TOL_DAYS:
        return (False, None)

    if kind == "solar":
        magnitude = float(attr[0])
    else:
        # En eclipses lunares: attr[0] es magnitud umbral; si es penumbral (0.0),
        # attr[1] entrega la magnitud penumbral.
        magnitude = float(attr[0]) if attr[0] > 0.0 else float(attr[1])

    return (True, round(magnitude, 4))
