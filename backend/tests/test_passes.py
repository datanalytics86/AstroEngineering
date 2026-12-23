"""Pruebas unitarias para el módulo de pasadas exactas (backend/astro/passes.py)."""

import re

import swisseph as swe

from astro.chart import PLANET_IDS, calc_planet_position
from astro.passes import find_exact_passes, half_day_samples, pass_payload


def _signed_diff(a: float, b: float) -> float:
    return (a - b + 180.0) % 360.0 - 180.0


def test_half_day_samples_incluye_extremo_y_respeta_paso():
    mars_id = PLANET_IDS["Marte"]
    jd0 = swe.julday(2027, 1, 1, 0.0)

    # Múltiplo exacto de 0,5 días: no duplica jd1
    jd1_exacto = jd0 + 2.0
    muestras = half_day_samples(mars_id, jd0, jd1_exacto)
    assert [m[0] for m in muestras] == [jd0, jd0 + 0.5, jd0 + 1.0, jd0 + 1.5, jd1_exacto]

    # No múltiplo de 0,5 días: incluye jd1 al final
    jd1_frac = jd0 + 1.25
    muestras_frac = half_day_samples(mars_id, jd0, jd1_frac)
    assert [m[0] for m in muestras_frac] == [jd0, jd0 + 0.5, jd0 + 1.0, jd1_frac]

    # Ventana puntual y ventana invertida
    assert len(half_day_samples(mars_id, jd0, jd0)) == 1
    assert half_day_samples(mars_id, jd0, jd0)[0][0] == jd0
    assert half_day_samples(mars_id, jd0 + 1.0, jd0) == []


def test_marte_tres_pasadas_y_segunda_retrograda():
    mars_id = PLANET_IDS["Marte"]
    jd0 = swe.julday(2026, 12, 23, 0.0)
    jd1 = swe.julday(2027, 6, 23, 24.0)

    samples = half_day_samples(mars_id, jd0, jd1)
    passes = find_exact_passes(mars_id, 159.5, 0.0, samples)

    assert len(passes) == 3
    assert passes == sorted(passes)

    payloads = [pass_payload(jd, mars_id, "America/Santiago") for jd in passes]
    assert [p["utc"][:10] for p in payloads] == ["2026-12-29", "2027-01-22", "2027-06-06"]
    assert [p["retrograde"] for p in payloads] == [False, True, False]

    # Verifica precisión angular en cada pasada refinada
    for jd in passes:
        lon = calc_planet_position(jd, mars_id)["longitude"]
        assert abs(_signed_diff(lon, 159.5)) < 1e-4


def test_cruce_cero_aries_sin_falso_cruce_opuesto():
    # El Sol cruza 0° de Aries alrededor del 20 de marzo de 2027
    sun_id = PLANET_IDS["Sol"]
    jd0 = swe.julday(2027, 3, 15, 0.0)
    jd1 = swe.julday(2027, 3, 26, 0.0)
    samples = half_day_samples(sun_id, jd0, jd1)

    for objetivo in (359.5, 0.0, 0.5):
        passes = find_exact_passes(sun_id, objetivo, 0.0, samples)
        assert len(passes) == 1, f"objetivo={objetivo}, passes={passes}"
        lon = calc_planet_position(passes[0], sun_id)["longitude"]
        assert abs(_signed_diff(lon, objetivo)) < 1e-4

    # En la misma ventana, el Sol cruza 0° pero nunca cruza 180°:
    # la conjunción a 180° no debe producir falsos cruces por el salto de ±180°.
    assert find_exact_passes(sun_id, 180.0, 0.0, samples) == []


def test_caso_sin_pasadas():
    pluto_id = PLANET_IDS["Plutón"]
    jd0 = swe.julday(2027, 1, 1, 0.0)
    jd1 = swe.julday(2027, 3, 1, 0.0)
    samples = half_day_samples(pluto_id, jd0, jd1)

    # Plutón está cerca de 305° en 2027; nunca toca 120° en esos dos meses
    assert find_exact_passes(pluto_id, 120.0, 0.0, samples) == []
    # Muestras vacías
    assert find_exact_passes(pluto_id, 120.0, 0.0, []) == []


def test_madrugada_utc_cae_dia_anterior_en_santiago_y_redondeo_segundo():
    mars_id = PLANET_IDS["Marte"]
    jd0 = swe.julday(2027, 6, 1, 0.0)
    jd1 = swe.julday(2027, 6, 10, 0.0)
    samples = half_day_samples(mars_id, jd0, jd1)
    passes = find_exact_passes(mars_id, 159.5, 0.0, samples)
    assert len(passes) == 1

    # Tercera pasada de Marte: ~2027-06-06T02:39:44Z -> 2027-06-05 en America/Santiago (UTC-4)
    con_tz = pass_payload(passes[0], mars_id, "America/Santiago")
    assert con_tz["utc"].startswith("2027-06-06T02:")
    assert con_tz["local_date"] == "2027-06-05"
    assert con_tz["retrograde"] is False

    sin_tz = pass_payload(passes[0], mars_id, None)
    assert sin_tz["utc"] == con_tz["utc"]
    assert sin_tz["local_date"] is None

    # Acarreo al redondear al segundo en el borde de fin de año (nunca 60s ni 24:00)
    jd_borde = swe.julday(2026, 12, 31, 23.0 + 59.0 / 60.0 + 59.8 / 3600.0)
    borde = pass_payload(jd_borde, mars_id, "America/Santiago")
    assert borde["utc"] == "2027-01-01T00:00:00Z"
    assert borde["local_date"] == "2026-12-31"
    assert re.fullmatch(r"\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d:[0-5]\dZ", borde["utc"])


def test_deduplicacion_en_cero_y_180_y_aspectos_bilaterales():
    sun_id = PLANET_IDS["Sol"]
    jd0 = swe.julday(2027, 3, 15, 0.0)
    jd1 = swe.julday(2027, 3, 26, 0.0)
    samples = half_day_samples(sun_id, jd0, jd1)

    # 0° y 180° deben producir exactamente una pasada aunque natal+ángulo == natal-ángulo
    assert len(find_exact_passes(sun_id, 0.0, 0.0, samples)) == 1
    assert len(find_exact_passes(sun_id, 180.0, 180.0, samples)) == 1
    # Borde numérico cerca de 360°/0° en oposición
    assert len(find_exact_passes(sun_id, 179.9999999, 180.0, samples)) == 1

    # Aspecto bilateral (90°): el Sol cruza 0° y 180° en 7 meses respecto a 90°
    jd_largo0 = swe.julday(2027, 3, 1, 0.0)
    jd_largo1 = swe.julday(2027, 10, 1, 0.0)
    samples_largo = half_day_samples(sun_id, jd_largo0, jd_largo1)
    cuadraturas = find_exact_passes(sun_id, 90.0, 90.0, samples_largo)
    assert len(cuadraturas) == 2
    assert cuadraturas == sorted(cuadraturas)
    lons = [calc_planet_position(jd, sun_id)["longitude"] for jd in cuadraturas]
    assert abs(_signed_diff(lons[0], 0.0)) < 1e-4
    assert abs(_signed_diff(lons[1], 180.0)) < 1e-4


def test_raiz_exacta_sobre_muestra_se_cuenta_una_sola_vez():
    sun_id = PLANET_IDS["Sol"]
    jd0 = swe.julday(2027, 4, 1, 0.0)
    jd1 = swe.julday(2027, 4, 5, 0.0)
    samples = half_day_samples(sun_id, jd0, jd1)

    # Muestra interior exacta
    jd_mid, lon_mid = samples[len(samples) // 2]
    passes_mid = find_exact_passes(sun_id, lon_mid, 0.0, samples)
    assert passes_mid == [jd_mid]

    # Primera muestra exacta
    jd_first, lon_first = samples[0]
    passes_first = find_exact_passes(sun_id, lon_first, 0.0, samples)
    assert passes_first == [jd_first]

    # Última muestra exacta
    jd_last, lon_last = samples[-1]
    passes_last = find_exact_passes(sun_id, lon_last, 0.0, samples)
    assert passes_last == [jd_last]


def test_passes_no_importa_transits():
    # Asegura que el módulo no introduce importaciones circulares con transits.py
    import ast
    import astro.passes as passes_mod

    tree = ast.parse(open(passes_mod.__file__, encoding="utf-8").read())
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                assert "transits" not in alias.name
        elif isinstance(node, ast.ImportFrom):
            assert "transits" not in (node.module or "")
            for alias in node.names:
                assert alias.name != "transits"
