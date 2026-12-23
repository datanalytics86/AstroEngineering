"""Pruebas unitarias y estadísticas para la calibración de intensidad (SPEC-003 §5.2)."""

from __future__ import annotations

import ast
from datetime import date, datetime, timedelta
from pathlib import Path
import random

import pytest

from astro.aspects import TRANSIT_ORBS, score_transit
from astro.calibration import (
    NATAL_PLANETS,
    TRANSIT_PLANETS,
    _load_reference,
    day_load,
    percentile,
)
from astro.chart import PLANET_IDS, calc_planet_position, to_julian_day
from astro.houses import calc_houses

BACKEND_DIR = Path(__file__).resolve().parent.parent
CALIBRATION_PATH = BACKEND_DIR / "astro" / "calibration.py"
REFERENCE_PATH = BACKEND_DIR / "data" / "intensity_reference.json"


def _base_natal_points(with_angles: bool = True) -> list[dict]:
    """Carta sintética fija para pruebas deterministas."""
    pts = [
        {"name": "Sol", "longitude": 10.0},
        {"name": "Luna", "longitude": 45.0},
        {"name": "Mercurio", "longitude": 80.0},
        {"name": "Venus", "longitude": 115.0},
        {"name": "Marte", "longitude": 150.0},
        {"name": "Júpiter", "longitude": 185.0},
        {"name": "Saturno", "longitude": 220.0},
        {"name": "Urano", "longitude": 255.0},
        {"name": "Neptuno", "longitude": 290.0},
        {"name": "Plutón", "longitude": 325.0},
    ]
    if with_angles:
        pts.append({"name": "Ascendente", "longitude": 20.0})
        pts.append({"name": "MC", "longitude": 290.5})
    return pts


def test_calibration_no_importa_transits_ni_numpy():
    """calibration.py no debe importar transits.py ni numpy."""
    tree = ast.parse(CALIBRATION_PATH.read_text(encoding="utf-8"))
    imported: set[str] = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                imported.add(alias.name.split(".")[0])
                imported.add(alias.name)
        elif isinstance(node, ast.ImportFrom):
            if node.module:
                imported.add(node.module.split(".")[0])
                imported.add(node.module)
            for alias in node.names:
                imported.add(alias.name)

    assert "transits" not in imported
    assert "astro.transits" not in imported
    assert "numpy" not in imported


def test_referencia_json_estructura_y_cache():
    """El JSON de referencia tiene 1.001 cuantiles ordenados por conjunto y escala, y se cachea."""
    assert REFERENCE_PATH.is_file()
    _load_reference.cache_clear()
    ref1 = _load_reference()
    ref2 = _load_reference()
    assert ref1 is ref2
    assert _load_reference.cache_info().hits >= 1

    assert ref1["seed"] == 20261223
    assert ref1["charts"] == 600
    assert ref1["windows_per_chart"] == 4
    assert ref1["window_days"] == 30
    assert ref1["year_range"] == [2020, 2035]
    assert ref1["latitude_range"] == [-55.0, 60.0]
    assert ref1["quantiles_count"] == 1001

    for group in ("con_angulos", "sin_angulos"):
        for scale in ("dia", "mes"):
            quantiles = ref1[group][scale]
            assert len(quantiles) == 1001
            assert all(quantiles[i] <= quantiles[i + 1] for i in range(len(quantiles) - 1))


def test_day_load_formula_y_limites():
    """Comprueba la fórmula exacta de carga diaria, cruce de 0° y descarte de aspectos menores."""
    natal = [{"name": "Sol", "longitude": 1.0}]

    # Conjunción exacta (orbe 0°)
    expected_exact = score_transit("Plutón", "Sol", "Conjunción", 0.0)
    assert day_load({"Plutón": 1.0}, natal) == pytest.approx(expected_exact)

    # Conjunción cruzando 0° Aries: 359.5° vs 1.0° -> orbe 1.5° (mitad de 3.0°)
    expected_half = score_transit("Plutón", "Sol", "Conjunción", 0.0) * (1.0 - 1.5 / TRANSIT_ORBS["Conjunción"])
    assert day_load({"Plutón": 359.5}, natal) == pytest.approx(expected_half)

    # Sextil con orbe 1.0° (mitad de 2.0°)
    expected_sextil = score_transit("Júpiter", "Sol", "Sextil", 0.0) * (1.0 - 1.0 / TRANSIT_ORBS["Sextil"])
    assert day_load({"Júpiter": 62.0}, natal) == pytest.approx(expected_sextil)

    # En el límite exacto del orbe (orbe == orbe_máximo) aporta 0
    assert day_load({"Plutón": 4.0}, natal) == 0.0
    assert day_load({"Júpiter": 63.0}, natal) == 0.0

    # Aspectos menores (30°, 135°, 150°) no aportan carga
    assert day_load({"Saturno": 31.0, "Urano": 136.0, "Neptuno": 151.0}, natal) == 0.0

    # Planetas fuera de TRANSIT_PLANETS (ej. Sol, Luna) en `sky` se ignoran
    assert day_load({"Sol": 1.0, "Luna": 1.0, "Mercurio": 1.0, "Venus": 1.0}, natal) == 0.0


def test_nodo_norte_y_quiron_no_alteran_la_carga():
    """Nodo Norte y Quirón deben ser ignorados por day_load y percentile."""
    sky = {
        "Júpiter": 10.2,
        "Saturno": 100.0,
        "Urano": 190.0,
        "Neptuno": 280.0,
        "Plutón": 325.1,
        "Marte": 150.4,
    }
    base = _base_natal_points(with_angles=True)
    # Colocar Nodo Norte y Quirón en conjunción exacta con Plutón y Saturno
    con_extras = base + [
        {"name": "Nodo Norte", "longitude": 325.1},
        {"name": "Quirón", "longitude": 100.0},
    ]

    load_base = day_load(sky, base)
    load_extras = day_load(sky, con_extras)
    assert load_extras == load_base
    assert percentile(load_extras, con_extras, "dia") == percentile(load_base, base, "dia")
    assert percentile(load_extras, con_extras, "mes") == percentile(load_base, base, "mes")

    # Incluso solos, Nodo Norte y Quirón producen carga cero
    solo_ignorados = [
        {"name": "Nodo Norte", "longitude": 325.1},
        {"name": "Quirón", "longitude": 100.0},
    ]
    assert day_load(sky, solo_ignorados) == 0.0


@pytest.mark.parametrize("with_angles", [True, False])
@pytest.mark.parametrize("scale", ["dia", "mes"])
def test_percentile_es_monotona_y_en_rango(with_angles, scale):
    """percentile es monótona no decreciente y siempre devuelve valores en [0, 100] con 1 decimal."""
    pts = _base_natal_points(with_angles=with_angles)
    valores = [-5.0, 0.0] + [i * 0.5 for i in range(1, 320)] + [500.0]
    resultados = [percentile(v, pts, scale) for v in valores]

    for p in resultados:
        assert 0.0 <= p <= 100.0
        assert round(p, 1) == p

    assert all(resultados[i] <= resultados[i + 1] for i in range(len(resultados) - 1))
    assert resultados[0] == 0.0
    assert resultados[1] == 0.0
    assert resultados[-1] == 100.0


def test_percentile_escala_invalida():
    """Escalas distintas de 'dia' y 'mes' lanzan ValueError."""
    with pytest.raises(ValueError):
        percentile(25.0, _base_natal_points(), "semana")


def test_percentile_elige_conjunto_con_y_sin_angulos():
    """Usa 'con_angulos' solo si vienen Ascendente y MC; en caso contrario usa 'sin_angulos'."""
    pts_sin = _base_natal_points(with_angles=False)
    pts_con = _base_natal_points(with_angles=True)
    pts_solo_asc = pts_sin + [{"name": "Ascendente", "longitude": 20.0}]
    pts_solo_mc = pts_sin + [{"name": "MC", "longitude": 290.5}]

    for scale in ("dia", "mes"):
        val = 45.0
        p_con = percentile(val, pts_con, scale)
        p_sin = percentile(val, pts_sin, scale)
        p_asc = percentile(val, pts_solo_asc, scale)
        p_mc = percentile(val, pts_solo_mc, scale)

        # Con ángulos las cargas típicas son mayores, por lo que una misma carga
        # corresponde a un percentil estrictamente menor en la tabla con_angulos.
        assert p_con < p_sin
        assert p_asc == p_sin
        assert p_mc == p_sin


def test_fuera_de_muestra_200_ventanas_percentil_95():
    """Con otra semilla, en 200 ventanas de 30 días (2020-2035), entre 2 % y 10 % superan P95."""
    rng = random.Random(987654321)
    period_start = date(2020, 1, 1)
    period_end = date(2035, 12, 31)
    total_days = (period_end - period_start).days + 1
    max_start_offset = total_days - 30

    birth_start = datetime(1945, 1, 1, 0, 0)
    birth_minutes = int((datetime(2015, 1, 1, 0, 0) - birth_start).total_seconds() // 60)

    sky_cache: dict[int, dict[str, float]] = {}

    def get_sky(offset: int) -> dict[str, float]:
        if offset not in sky_cache:
            d = period_start + timedelta(days=offset)
            jd = to_julian_day(d.year, d.month, d.day, 12.0)
            sky_cache[offset] = {
                name: calc_planet_position(jd, PLANET_IDS[name])["longitude"]
                for name in TRANSIT_PLANETS
            }
        return sky_cache[offset]

    pct_con: list[float] = []
    pct_sin: list[float] = []

    for _ in range(200):
        dt = birth_start + timedelta(minutes=rng.randrange(birth_minutes))
        lat = rng.uniform(-55.0, 60.0)
        lon = rng.uniform(-180.0, 180.0)
        jd_birth = to_julian_day(dt.year, dt.month, dt.day, dt.hour + dt.minute / 60.0)

        pts_sin = [
            {"name": name, "longitude": calc_planet_position(jd_birth, PLANET_IDS[name])["longitude"]}
            for name in NATAL_PLANETS
        ]
        houses = calc_houses(jd_birth, lat, lon)
        pts_con = pts_sin + [
            {"name": "Ascendente", "longitude": houses["ascendant"]["longitude"]},
            {"name": "MC", "longitude": houses["midheaven"]["longitude"]},
        ]

        start_idx = rng.randrange(max_start_offset + 1)
        for day_offset in range(30):
            sky = get_sky(start_idx + day_offset)
            pct_con.append(percentile(day_load(sky, pts_con), pts_con, "dia"))
            pct_sin.append(percentile(day_load(sky, pts_sin), pts_sin, "dia"))

    assert len(pct_con) == 6000
    assert len(pct_sin) == 6000

    frac_con = sum(p > 95.0 for p in pct_con) / len(pct_con)
    frac_sin = sum(p > 95.0 for p in pct_sin) / len(pct_sin)

    assert 0.02 <= frac_con <= 0.10, f"con_angulos fuera de rango: {frac_con:.4f}"
    assert 0.02 <= frac_sin <= 0.10, f"sin_angulos fuera de rango: {frac_sin:.4f}"
