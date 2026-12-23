"""A3-3: key_events caen a ±1 día y ≤ 3° al recomputar; raw_intensity sin clip 10."""

from astro.transits import calculate_transit_timeline, _min_hard_orb, find_key_events
from astro.chart import calc_planet_position, to_julian_day, PLANET_IDS
from datetime import datetime


NATAL = [
    {"name": "Sol", "longitude": 54.62},
    {"name": "Luna", "longitude": 120.0},
    {"name": "Saturno", "longitude": 280.0},
]


def test_raw_intensity_not_clipped_and_aligned_with_timeline():
    result = calculate_transit_timeline(
        natal_planets=NATAL,
        start_date_str="2026-01-01",
        end_date_str="2026-12-31",
        lat=-33.45,
        lon=-70.67,
    )
    raw = result["raw_intensity"]
    timeline = result["timeline"]
    assert len(raw) == len(timeline)
    assert all(isinstance(v, float) for v in raw)
    for month in timeline:
        assert 0.0 <= month["intensity_score"] <= 10.0
    assert any(v > 10.0 for v in raw)


def test_key_events_recompute_within_orb():
    events = find_key_events(NATAL, "2026-01-01", "2026-12-31", orb_limit=3.0)
    assert isinstance(events, list)
    for ev in events:
        assert ev["kind"] in ("eclipse_solar", "eclipse_lunar", "lunation")
        assert ev["orb"] <= 3.0
        dt = datetime.fromisoformat(ev["date"])
        natal = next(n for n in NATAL if n["name"] == ev["natal"])
        pid = PLANET_IDS["Sol"] if ev["kind"] == "eclipse_solar" else PLANET_IDS["Luna"]
        min_diff = float("inf")
        for minute in range(0, 24 * 60 + 1, 5):
            jd = to_julian_day(dt.year, dt.month, dt.day, minute / 60.0)
            body = calc_planet_position(jd, pid)
            assert body is not None
            orb = _min_hard_orb(body["longitude"], natal["longitude"])
            diff = abs(orb - ev["orb"])
            if diff < min_diff:
                min_diff = diff
        assert min_diff < 0.05, (ev, min_diff)


def test_build_monthly_timeline_exact_this_usa_exact_passes():
    from astro.transits import build_monthly_timeline

    result = calculate_transit_timeline(
        natal_planets=[{"name": "Sol", "longitude": 159.5}],
        start_date_str="2026-12-23",
        end_date_str="2027-06-23",
        lat=0.0,
        lon=0.0,
    )
    mars = [
        e for e in result["current_transits"]
        if e["transit_planet"] == "Marte" and e["aspect_name"] == "Conjunción"
    ]
    assert len(mars) == 2

    tl, raw = build_monthly_timeline(
        mars,
        datetime.fromisoformat("2026-12-23"),
        datetime.fromisoformat("2027-06-23"),
    )
    raw_by_month = {m["month"]: r for m, r in zip(tl, raw)}

    first_event = next(e for e in mars if e["enters_orb"] == "2026-12-23")
    second_event = next(e for e in mars if e["enters_orb"] == "2027-05-31")

    def expected_raw(ev: dict, phase_mult: float) -> float:
        orb_factor = max(0.4, 1.2 - ev["orb"] * 0.15)
        return round(ev["score"] * phase_mult * orb_factor, 4)

    # Diciembre y enero pertenecen al primer evento (2 pasadas) y ambos usan 1.8×
    assert raw_by_month["2026-12"] == expected_raw(first_event, 1.8)
    assert raw_by_month["2027-01"] == expected_raw(first_event, 1.8)
    # Junio pertenece al segundo evento y usa 1.8×
    assert raw_by_month["2027-06"] == expected_raw(second_event, 1.8)
    # Meses sin pasada exacta no reciben 1.8×
    assert raw_by_month["2027-02"] == expected_raw(first_event, 0.8)
    assert raw_by_month["2027-05"] == expected_raw(second_event, 1.4)

