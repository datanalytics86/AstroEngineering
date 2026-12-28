"""El servidor calcula en hilos: deben usar las mismas efemérides que el hilo principal."""
import os

import pytest
from fastapi.testclient import TestClient

import main
from astro.chart import EPHE_PATH, calculate_natal_chart

BIRTH = {
    "name": "Prueba", "birth_date": "1990-05-15", "birth_time": "14:30",
    "latitude": -33.4489, "longitude": -70.6693, "timezone_offset": -4, "tz_name": "America/Santiago",
}


@pytest.mark.skipif(not os.path.isfile(os.path.join(EPHE_PATH, "seas_18.se1")), reason="sin archivos .se1")
def test_la_carta_del_servidor_es_la_oficial():
    served = TestClient(main.app).post("/api/chart", json=BIRTH).json()
    assert [p["longitude"] for p in served["planets"]] == [p["longitude"] for p in calculate_natal_chart(BIRTH)["planets"]]
    assert "Quirón" in [p["name"] for p in served["planets"]]
