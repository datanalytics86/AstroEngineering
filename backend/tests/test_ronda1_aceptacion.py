"""Aceptación de la Ronda 1 (SPEC-003). Contrato: NO modificar este archivo.

Cada prueba trae su propio oráculo: recalcula el resultado por un camino
independiente del código que verifica. Solo usa datos sintéticos.
"""

import random
import re
from datetime import datetime, timedelta

import pytest
import swisseph as swe
from fastapi.testclient import TestClient

from astro.chart import PLANET_IDS, calc_planet_position, calculate_natal_chart, calculate_solar_return
from astro.transits import calculate_transit_timeline, find_key_events

SANTIAGO = {"latitude": -33.4489, "longitude": -70.6693, "tz_name": "America/Santiago"}
MADRID = {"latitude": 40.4168, "longitude": -3.7038, "tz_name": "Europe/Madrid"}
START, END = "2026-12-23", "2027-06-23"  # contiene Marte retrógrado (10-ene a 1-abr de 2027)
TRANSITING = ("Marte", "Júpiter", "Saturno", "Urano", "Neptuno", "Plutón")
MAJORS = {"Conjunción": 0, "Sextil": 60, "Cuadratura": 90, "Trígono": 120, "Oposición": 180}


def _lon(body: str, jd: float) -> float:
    return calc_planet_position(jd, PLANET_IDS[body])["longitude"]


def _signed(x: float) -> float:
    return (x + 180.0) % 360.0 - 180.0


def _jd(iso: str) -> float:
    dt = datetime.strptime(iso, "%Y-%m-%dT%H:%M:%SZ")
    return swe.julday(dt.year, dt.month, dt.day, dt.hour + dt.minute / 60 + dt.second / 3600)


def _window() -> tuple[float, float]:
    return swe.julday(2026, 12, 23, 0.0), swe.julday(2027, 6, 23, 24.0)


def _root(f, a: float, b: float) -> float:
    fa = f(a)
    for _ in range(50):
        m = (a + b) / 2
        fm = f(m)
        if fa * fm <= 0:
            b = m
        else:
            a, fa = m, fm
    return (a + b) / 2


def _oracle_passes(body: str, natal: float, angle: float) -> list[float]:
    j0, j1 = _window()
    out = []
    for tgt in {round((natal + angle) % 360, 6), round((natal - angle) % 360, 6)}:
        f = lambda j, t=tgt: _signed(_lon(body, j) - t)  # noqa: E731
        j = j0
        while j < j1:
            k = min(j + 0.5, j1)
            a, b = f(j), f(k)
            if a * b <= 0 and abs(a) < 20 and abs(b) < 20:
                out.append(_root(f, j, k))
            j = k
    return sorted(out)


def _random_charts(n: int, seed: int) -> list[dict]:
    rnd = random.Random(seed)
    charts = []
    for _ in range(n):
        d = datetime(1945, 1, 1) + timedelta(minutes=rnd.randrange(65 * 365 * 1440))
        charts.append(calculate_natal_chart({
            "name": "sintética", "birth_date": d.strftime("%Y-%m-%d"), "birth_time": d.strftime("%H:%M"),
            "latitude": -33.45, "longitude": -70.67, "timezone_offset": -4,
        }))
    return charts


def _points(chart: dict, angles: bool = True) -> list[dict]:
    pts = [{"name": p["name"], "longitude": p["longitude"]} for p in chart["planets"]]
    if angles:
        pts.append({"name": "Ascendente", "longitude": chart["ascendant"]["longitude"]})
        pts.append({"name": "MC", "longitude": chart["midheaven"]["longitude"]})
    return pts


# ── E1 · Retorno solar ───────────────────────────────────────────────────────

@pytest.mark.parametrize("year", [2024, 2026, 2027, 2028])
def test_e1_retorno_solar_todo_el_zodiaco(year):
    for step in range(48):
        natal_sun = step * 7.5 + 1.0  # evita 280°-281° (nacidos ~1-ene: ver caso límite en SPEC-003)
        r = calculate_solar_return(natal_sun, year, -33.45, -70.67, -3)
        sun = next(p for p in r["planets"] if p["name"] == "Sol")["longitude"]
        assert abs(_signed(sun - natal_sun)) < 1e-3, (natal_sun, year, r["birth_date"])
        assert r["birth_date"].startswith(str(year)), (natal_sun, r["birth_date"])
        for key in ("sr_ut_time", "sr_local_time"):
            assert re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", r[key]), (key, r[key])


# ── E2 · Pasadas exactas ─────────────────────────────────────────────────────

def test_e2_no_se_pierde_ninguna_pasada_y_no_se_inventa():
    for chart in _random_charts(6, seed=11):
        pts = _points(chart)
        res = calculate_transit_timeline(pts, START, END, -33.45, -70.67)
        got: dict[tuple, list[float]] = {}
        for ev in res["current_transits"]:
            key = (ev["transit_planet"], ev["natal_planet"], ev["aspect_name"])
            got.setdefault(key, []).extend(_jd(p["utc"]) for p in ev["exact_passes"])
            if ev["exact_passes"]:
                assert ev["exact_date"] in [p["utc"] for p in ev["exact_passes"]]
            else:
                assert ev["exact_date"] is None, key
        for body in TRANSITING:
            for pt in pts:
                for name, angle in MAJORS.items():
                    want = _oracle_passes(body, pt["longitude"], angle)
                    have = sorted(got.get((body, pt["name"], name), []))
                    assert len(have) == len(want), (body, name, pt["name"], want, have)
                    for w, h in zip(want, have):
                        # 1 min de arco: tolera el casi estacionario, donde el tiempo es impreciso
                        off = abs(abs(_signed(_lon(body, h) - pt["longitude"])) - angle)
                        assert off < 1 / 60 and abs(w - h) < 0.75


def test_e2_marte_pasa_tres_veces():
    res = calculate_transit_timeline([{"name": "Sol", "longitude": 159.5}], START, END, 0, 0)
    ev = [e for e in res["current_transits"]
          if e["transit_planet"] == "Marte" and e["aspect_name"] == "Conjunción"]
    dates = sorted(p["utc"][:10] for e in ev for p in e["exact_passes"])
    assert dates == GOLDEN_MARS
    cal = [c["date"] for c in res["exact_aspects_calendar"]
           if c["transit_planet"] == "Marte" and c["aspect"] == "Conjunción"]
    assert sorted(cal) == GOLDEN_MARS


def test_e2_retrogradaciones_cruzan_el_ano():
    res = calculate_transit_timeline([{"name": "Sol", "longitude": 159.5}], START, END, 0, 0)
    got = {(r["planet"], r["start_date"], r["end_date"]) for r in res["retro_periods"]}
    assert ("Marte", "2027-01-10", "2027-04-01") in got
    assert ("Mercurio", "2027-02-09", "2027-03-03") in got
    assert ("Mercurio", "2027-06-10", "2027-07-04") in got
    assert all(end >= START and start <= END for _, start, end in got), got


# ── E3 · Intensidad calibrada ────────────────────────────────────────────────

def test_e3_lo_critico_es_poco_frecuente():
    months, days = [], []
    for chart in _random_charts(40, seed=23):
        res = calculate_transit_timeline(_points(chart), START, END, -33.45, -70.67)
        assert len(res["daily_load"]) == 183
        months += [m["intensity_score"] for m in res["timeline"]]
        days += [d["percentile"] for d in res["daily_load"]]
    assert all(0 <= m <= 10 for m in months) and all(0 <= d <= 100 for d in days)
    high = sum(m >= 9 for m in months) / len(months)
    low = sum(m <= 3 for m in months) / len(months)
    assert 0.02 <= high <= 0.20, high   # antes: 0.61
    assert low >= 0.15, low             # antes: 0.00
    top = sum(d >= 95 for d in days) / len(days)
    assert 0.02 <= top <= 0.10, top


# ── E4 · Ángulos, residencia y cielo local ───────────────────────────────────

def test_e4_angulos_generan_transitos():
    chart = _random_charts(1, seed=5)[0]
    res = calculate_transit_timeline(_points(chart), START, END, -33.45, -70.67)
    assert {"Ascendente", "MC"} <= {e["natal_planet"] for e in res["current_transits"]}


def test_e4_eclipse_visible_segun_residencia():
    natal = [{"name": "Sol", "longitude": 317.6}]
    for place, visible in ((SANTIAGO, True), (MADRID, False)):
        res = calculate_transit_timeline(natal, START, END, 0, 0, residence=place)
        ecl = [e for e in res["key_events"] if e["kind"] == "eclipse_solar"]
        assert [e["date"] for e in ecl] == ["2027-02-06"]
        assert ecl[0]["visible"] is visible
        if visible:
            assert ecl[0]["magnitude"] == pytest.approx(GOLDEN_MAG, abs=0.03)
    sin = calculate_transit_timeline(natal, START, END, 0, 0)
    ecl = [e for e in sin["key_events"] if e["kind"] == "eclipse_solar"]
    assert ecl[0]["visible"] is None and ecl[0]["magnitude"] is None


def test_e4_fecha_local_de_cada_pasada():
    from zoneinfo import ZoneInfo
    chart = _random_charts(1, seed=5)[0]
    res = calculate_transit_timeline(_points(chart), START, END, 0, 0, residence=SANTIAGO)
    passes = [p for e in res["current_transits"] for p in e["exact_passes"]]
    distintos = 0
    for p in passes:
        utc = datetime.strptime(p["utc"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=ZoneInfo("UTC"))
        local = utc.astimezone(ZoneInfo("America/Santiago")).date().isoformat()
        assert p["local_date"] == local
        distintos += local != p["utc"][:10]
    assert distintos >= 1  # la ventana contiene pasadas que en Chile caen el día anterior


# ── E5 · Lunaciones ──────────────────────────────────────────────────────────

def _oracle_lunations() -> list[tuple[float, float]]:
    j0, j1 = _window()
    el = lambda j: _lon("Luna", j) - _lon("Sol", j)  # noqa: E731
    out, j = [], j0
    while j < j1:
        k = min(j + 0.25, j1)
        for tgt in (0.0, 180.0):
            f = lambda x, t=tgt: _signed(el(x) - t)  # noqa: E731
            if f(j) < 0 <= f(k) and abs(f(j)) < 20:
                r = _root(f, j, k)
                out.append((r, _lon("Luna", r)))
        j = k
    return out


def test_e5_lunaciones_en_el_grado_exacto():
    lun = _oracle_lunations()
    eclipse_days = {"2027-02-06", "2027-02-20"}
    for chart in _random_charts(15, seed=31):
        pts = _points(chart)
        want = set()
        for jd, moon in lun:
            y, m, d, _ = swe.revjul(jd)
            iso = f"{y:04d}-{m:02d}-{d:02d}"
            if iso in eclipse_days:
                continue  # un eclipse no se repite como lunación
            orb, name = min(
                (min(s, abs(s - 90), abs(s - 180)), p["name"])
                for p in pts for s in [abs(_signed(moon - p["longitude"]))]
            )
            if orb <= 3.0:
                want.add((iso, name))
        got = {(e["date"], e["natal"]) for e in find_key_events(pts, START, END) if e["kind"] == "lunation"}
        assert got == want


# ── Compatibilidad del contrato ──────────────────────────────────────────────

def test_api_acepta_el_payload_antiguo_y_el_nuevo():
    from main import app
    client = TestClient(app)
    base = {"natal_planets": [{"name": "Sol", "longitude": 317.6}], "start_date": START,
            "end_date": END, "latitude": -33.45, "longitude": -70.67}
    old = client.post("/api/transits", json=base)
    assert old.status_code == 200, old.text
    a = client.post("/api/transits", json={**base, "residence": SANTIAGO})
    b = client.post("/api/transits", json={**base, "residence": MADRID})
    assert a.status_code == b.status_code == 200, a.text + b.text
    vis = lambda r: [e["visible"] for e in r.json()["key_events"] if e["kind"] == "eclipse_solar"]  # noqa: E731
    assert (vis(old), vis(a), vis(b)) == ([None], [True], [False])  # la caché distingue residencia
    bad = client.post("/api/transits", json={**base, "residence": {**SANTIAGO, "tz_name": "No/Existe"}})
    assert bad.status_code == 422


GOLDEN_MARS = ["2026-12-29", "2027-01-22", "2027-06-06"]
GOLDEN_MAG = 0.707
