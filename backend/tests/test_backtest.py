"""El historial largo debe dar lo mismo que el pronóstico de la pantalla."""
import random

from fastapi.testclient import TestClient

from astro.backtest import load_history
from astro.calibration import GENERATIONAL_POINTS, day_load, percentile
from astro.chart import PLANET_IDS, calc_planet_position, to_julian_day
from astro.calibration import TRANSIT_PLANETS
from astro.transits import calculate_transit_timeline
from main import app

NOMBRES = ["Sol", "Luna", "Mercurio", "Venus", "Marte", "Júpiter", "Saturno", "Urano", "Neptuno", "Plutón", "Ascendente", "MC"]


def _carta(seed: int) -> list[dict]:
    rng = random.Random(seed)
    return [{"name": n, "longitude": rng.uniform(0, 360)} for n in NOMBRES] + [{"name": "Quirón", "longitude": 5.0}]


def test_historial_igual_a_day_load_con_los_dos_metodos():
    for seed in range(6):
        pts = _carta(seed)
        own = [p for p in pts if p["name"] not in GENERATIONAL_POINTS]
        h = load_history(pts, "2019-12-20", "2020-03-05")["methods"]
        assert len(h["actual"]["load"]) == 77
        for i in range(0, 77, 7):
            jd = to_julian_day(2019, 12, 20, 12.0) + i
            sky = {p: calc_planet_position(jd, PLANET_IDS[p])["longitude"] for p in TRANSIT_PLANETS}
            for method, q, flag in (("actual", pts, False), ("personal", own, True)):
                expected = day_load(sky, q)
                assert abs(h[method]["load"][i] - expected) < 1e-3
                assert abs(h[method]["percentile"][i] - percentile(expected, q, "dia", flag)) <= 0.1


def test_historial_igual_a_la_pantalla_de_seis_meses():
    pts = _carta(42)
    screen = calculate_transit_timeline(pts, "2027-01-01", "2027-06-30", -33.4, -70.6)["daily_load"]
    h = load_history(pts, "2027-01-01", screen[-1]["date"])["methods"]["actual"]
    assert [d["percentile"] for d in screen] == h["percentile"]


def test_endpoint_valida_el_rango_y_no_acepta_hechos():
    client = TestClient(app)
    body = {"natal_planets": _carta(1), "start_date": "2024-01-01", "end_date": "2024-12-31"}
    ok = client.post("/api/history", json=body)
    assert ok.status_code == 200 and len(ok.json()["methods"]["personal"]["load"]) == 366
    for start, end in (("2024-01-01", "2023-01-01"), ("1950-01-01", "2026-12-31"), ("2024-13-01", "2025-01-01")):
        assert client.post("/api/history", json={**body, "start_date": start, "end_date": end}).status_code == 422
