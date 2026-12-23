"""Pruebas unitarias para `backend/astro/local_sky.py` (lunaciones y eclipses locales)."""

from __future__ import annotations

import ast
from pathlib import Path

import pytest
import swisseph as swe

from astro.chart import calc_planet_position
from astro.local_sky import eclipse_visibility, find_lunations

SANTIAGO = (-33.4489, -70.6693)
MADRID = (40.4168, -3.7038)
SYDNEY = (-33.8688, 151.2093)


def _signed(angle: float) -> float:
    return (angle + 180.0) % 360.0 - 180.0


def _solar_eclipse_jd(year: int, month: int, day: int) -> float:
    jd0 = swe.julday(year, month, day, 0.0)
    for flags in (swe.FLG_SWIEPH, swe.FLG_MOSEPH):
        try:
            _, tret = swe.sol_eclipse_when_glob(jd0, flags, 0, False)
            return tret[0]
        except Exception:
            continue
    raise RuntimeError("No se pudo obtener el máximo del eclipse solar")


def _lunar_eclipse_jd(year: int, month: int, day: int) -> float:
    jd0 = swe.julday(year, month, day, 0.0)
    for flags in (swe.FLG_SWIEPH, swe.FLG_MOSEPH):
        try:
            _, tret = swe.lun_eclipse_when(jd0, flags, 0, False)
            return tret[0]
        except Exception:
            continue
    raise RuntimeError("No se pudo obtener el máximo del eclipse lunar")


def test_25_lunaciones_en_2027_con_elongacion_exacta():
    """En 2027 hay exactamente 25 lunaciones (13 nuevas y 12 llenas) en orden."""
    jd0 = swe.julday(2027, 1, 1, 0.0)
    jd1 = swe.julday(2028, 1, 1, 0.0)

    lunations = find_lunations(jd0, jd1)
    assert len(lunations) == 25

    nuevas = [x for x in lunations if x[1] == "nueva"]
    llenas = [x for x in lunations if x[1] == "llena"]
    assert len(nuevas) == 13
    assert len(llenas) == 12

    for i, (jd_ex, kind, moon_lon) in enumerate(lunations):
        assert jd0 <= jd_ex <= jd1
        assert kind in ("nueva", "llena")
        if i > 0:
            assert jd_ex > lunations[i - 1][0]
            assert kind != lunations[i - 1][1]  # alternancia estricta

        sun = calc_planet_position(jd_ex, swe.SUN)["longitude"]
        moon = calc_planet_position(jd_ex, swe.MOON)["longitude"]
        target = 0.0 if kind == "nueva" else 180.0
        assert abs(_signed((moon - sun) - target)) < 1e-5
        assert moon_lon == pytest.approx(moon, abs=1e-6)


def test_find_lunations_casos_borde():
    """Rango invertido, rango sin lunaciones y raíz exacta en los extremos."""
    jd_base = swe.julday(2027, 1, 1, 0.0)
    assert find_lunations(jd_base + 10.0, jd_base) == []

    # Ventana de 3 días entre el 1 y 4 de enero de 2027 (primera lunación es el 7-ene)
    assert find_lunations(jd_base, jd_base + 3.0) == []

    # Raíz coincidiendo exactamente con una muestra interior (múltiplo del paso 0,25 d):
    # no debe perderse ni contarse dos veces.
    enero = find_lunations(swe.julday(2027, 1, 1, 0.0), swe.julday(2027, 1, 15, 0.0))
    assert len(enero) == 1
    jd_exact, kind, _ = enero[0]

    en_grilla = find_lunations(jd_exact - 0.5, jd_exact + 0.5)
    assert len(en_grilla) == 1
    assert en_grilla[0][1] == kind
    assert en_grilla[0][0] == pytest.approx(jd_exact, abs=1e-6)

    # Partición contigua justo en la raíz: aparece exactamente una vez en la unión
    izquierda = find_lunations(jd_exact - 2.0, jd_exact)
    derecha = find_lunations(jd_exact, jd_exact + 2.0)
    assert len(izquierda) + len(derecha) == 1


def test_eclipse_solar_2027_02_06_santiago_y_madrid():
    """El eclipse solar del 2027-02-06 es visible en Santiago (~0,71) e invisible en Madrid."""
    jd_max = _solar_eclipse_jd(2027, 2, 1)

    vis_scl, mag_scl = eclipse_visibility("solar", jd_max, *SANTIAGO)
    assert vis_scl is True
    assert mag_scl is not None
    assert mag_scl == pytest.approx(0.707, abs=0.02)

    vis_mad, mag_mad = eclipse_visibility("solar", jd_max, *MADRID)
    assert (vis_mad, mag_mad) == (False, None)


def test_eclipse_lunar_total_y_penumbral():
    """Verifica visibilidad y magnitud de un eclipse lunar total y uno penumbral."""
    # Eclipse lunar total del 2026-03-03: visible en Sídney y Santiago, invisible en Madrid
    jd_total = _lunar_eclipse_jd(2026, 3, 1)

    vis_syd, mag_syd = eclipse_visibility("lunar", jd_total, *SYDNEY)
    assert vis_syd is True
    assert mag_syd is not None and mag_syd > 1.0

    vis_scl, mag_scl = eclipse_visibility("lunar", jd_total, *SANTIAGO)
    assert vis_scl is True
    assert mag_scl is not None and 0.4 < mag_scl < 1.0

    assert eclipse_visibility("lunar", jd_total, *MADRID) == (False, None)

    # Eclipse lunar penumbral del 2027-02-20: visible en Madrid, invisible en Sídney
    jd_pen = _lunar_eclipse_jd(2027, 2, 18)

    vis_mad, mag_mad = eclipse_visibility("lunar", jd_pen, *MADRID)
    assert vis_mad is True
    assert mag_mad is not None and mag_mad == pytest.approx(0.927, abs=0.03)

    assert eclipse_visibility("lunar", jd_pen, *SYDNEY) == (False, None)


def test_eclipse_visibility_casos_borde():
    """Fecha sin eclipse cercano y tipo de eclipse inválido."""
    jd_sin_eclipse = swe.julday(2027, 5, 10, 12.0)
    assert eclipse_visibility("solar", jd_sin_eclipse, *SANTIAGO) == (False, None)
    assert eclipse_visibility("lunar", jd_sin_eclipse, *SANTIAGO) == (False, None)

    with pytest.raises(ValueError):
        eclipse_visibility("hibrido", jd_sin_eclipse, *SANTIAGO)


def test_local_sky_no_importa_transits():
    """local_sky.py no debe importar transits.py (evita importaciones circulares)."""
    ruta = Path(__file__).resolve().parents[1] / "astro" / "local_sky.py"
    tree = ast.parse(ruta.read_text(encoding="utf-8"))
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                assert "transits" not in alias.name
        elif isinstance(node, ast.ImportFrom):
            assert "transits" not in (node.module or "")
