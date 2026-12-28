"""SPEC-005 · Pruebas de aceptación del consejo (BaZi y numerología). No modificar."""
import json
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import pytest
import swisseph as swe
from fastapi.testclient import TestClient

import main
from astro.bazi import compute_bazi
from astro.numerology import compute_numerology

CASES = json.loads((Path(__file__).parent / "data" / "casos-libros.json").read_text(encoding="utf-8"))
BAZI_CASES = [c for c in CASES if c["disciplina"] == "bazi"]
PHILLIPS = [c for c in CASES if c.get("escuela") == "phillips"]


def req(**extra):
    return {
        "birth_date": "1995-05-10", "birth_time": "10:30", "birth_time_known": True, "longitude": -70.6693,
        "timezone_offset": -4, "tz_name": "America/Santiago", "sex": None, "residence_tz": None,
        "start_date": "2027-01-04", "end_date": "2027-07-04", **extra,
    }


def pair(p):
    return p["stem"] + p["branch"]


def pillars(**extra):
    return {k: None if v is None else pair(v) for k, v in compute_bazi(req(**extra))["pillars"].items()}


def beijing(day, time, **extra):
    return req(birth_date=day, birth_time=time, tz_name=None, timezone_offset=8, longitude=120.0, **extra)


# ── Cuatro pilares ────────────────────────────────────────────────────────────

def test_dias_ancla_del_ciclo_sexagenario():
    for day, expected in (("1949-10-01", "甲子"), ("2000-01-01", "戊午")):
        assert pair(compute_bazi(beijing(day, "12:00"))["pillars"]["day"]) == expected


def test_el_ano_cambia_con_el_sol_en_315_y_no_con_la_hora_de_pekin():
    # Lì Chūn 2024: 4 de febrero, 08:27 UTC = 05:27 en Santiago = 16:27 en Pekín.
    before, after = pillars(birth_date="2024-02-04", birth_time="05:10"), pillars(birth_date="2024-02-04", birth_time="05:45")
    assert (before["year"], before["month"]) == ("癸卯", "乙丑")
    assert (after["year"], after["month"]) == ("甲辰", "丙寅")
    assert before["day"] == after["day"]


def test_enero_pertenece_al_ano_chino_anterior():
    assert pillars(birth_date="1990-01-20", birth_time="12:00")["year"] == "己巳"
    assert pillars(birth_date="1990-12-20", birth_time="12:00")["year"] == "庚午"


@pytest.mark.parametrize("year", [1962, 1987, 2003, 2026])
def test_cada_mes_empieza_en_su_termino_solar(year):
    """Diez minutos antes y después de cada término, para alguien nacido en Santiago."""
    jd = swe.julday(year, 2, 10, 0)
    for i in range(12):
        jd = swe.solcross_ut((345 + 30 * i) % 360, jd, swe.FLG_SWIEPH)
        y, m, d, h = swe.revjul(jd)
        moment = datetime(y, m, d, tzinfo=timezone.utc) + timedelta(hours=h)
        got = []
        for minutes in (-10, 10):
            t = moment + timedelta(minutes=minutes)
            got.append(compute_bazi(req(birth_date=t.date().isoformat(), birth_time=t.strftime("%H:%M"), tz_name="UTC", timezone_offset=0))["pillars"]["month"])
        branches = "子丑寅卯辰巳午未申酉戌亥"
        assert branches.index(got[0]["branch"]) == (2 + i) % 12
        assert branches.index(got[1]["branch"]) == (3 + i) % 12
        stems = "甲乙丙丁戊己庚辛壬癸"
        assert stems.index(got[1]["stem"]) == (stems.index(got[0]["stem"]) + 1) % 10


def test_la_hora_usa_el_sol_del_lugar_y_avisa():
    # Santiago, invierno: el reloj (UTC-4) va unos 43 min adelantado al Sol medio.
    b = compute_bazi(req(birth_date="1995-05-10", birth_time="11:20"))
    assert b["true_solar_time"] in ("10:40", "10:41")
    assert b["pillars"]["hour"]["branch"] == "巳"
    assert "clock_vs_solar" in b["warnings"]
    assert "clock_vs_solar" not in compute_bazi(req(birth_time="12:40"))["warnings"]


def test_el_horario_de_verano_se_descuenta():
    # 10 de enero de 2020, 12:30 en Santiago (UTC-3): el Sol marca cerca de las 10:40.
    b = compute_bazi(req(birth_date="2020-01-10", birth_time="12:30"))
    assert b["true_solar_time"] in ("10:39", "10:40", "10:41")
    assert b["pillars"]["hour"]["branch"] == "巳"


def test_nacido_entre_23_y_24_muestra_las_dos_versiones():
    late = compute_bazi(req(birth_date="2000-01-01", birth_time="23:30", tz_name="UTC", timezone_offset=0, longitude=0.0))
    assert pair(late["pillars"]["day"]) == "戊午"
    assert pair(late["pillars"]["hour"]) == "甲子"
    assert [(a["reason"], pair(a["day"])) for a in late["alternatives"]] == [("day_change_23", "己未")]
    early = compute_bazi(req(birth_date="2000-01-02", birth_time="00:30", tz_name="UTC", timezone_offset=0, longitude=0.0))
    assert (pair(early["pillars"]["day"]), pair(early["pillars"]["hour"])) == ("己未", "甲子")
    assert early["alternatives"] == []


def test_avisa_cuando_la_hora_o_el_mes_estan_en_el_borde():
    edge = compute_bazi(req(birth_date="1995-05-20", birth_time="11:10", tz_name="UTC", timezone_offset=0, longitude=0.0))
    middle = compute_bazi(req(birth_date="1995-05-20", birth_time="12:00", tz_name="UTC", timezone_offset=0, longitude=0.0))
    assert "hour_boundary" in edge["warnings"]
    assert middle["warnings"] == []
    assert "solar_term" in compute_bazi(req(birth_date="2024-02-04", birth_time="20:00"))["warnings"]
    assert "solar_term" not in compute_bazi(req(birth_date="2024-02-06", birth_time="20:00"))["warnings"]


def test_hora_desconocida_deja_tres_pilares():
    b = compute_bazi(req(birth_time="03:00", birth_time_known=False, sex="F"))
    assert b["pillars"]["hour"] is None and b["true_solar_time"] is None
    assert b["pillars"]["day"] == compute_bazi(req(birth_time="12:00"))["pillars"]["day"]
    assert not {"hour_boundary", "clock_vs_solar"} & set(b["warnings"])
    assert b["luck"]["approximate"] is True
    assert all(r["pillar"] != "hour" for m in b["months"] for r in m["relations"])


def test_descripcion_de_un_pilar():
    p = compute_bazi(beijing("2000-01-01", "12:00"))["pillars"]
    assert p["day"] == {"stem": "戊", "branch": "午", "element": "tierra", "polarity": "yang", "animal": "caballo", "hidden": ["丁", "己"], "ten_god": None}
    assert (pair(p["year"]), p["year"]["animal"], p["year"]["element"], p["year"]["ten_god"]) == ("己卯", "conejo", "tierra", "jie_cai")


def test_los_diez_dioses():
    """Con regente 甲, cada tronco del mes da un dios distinto."""
    expected = dict(zip("甲乙丙丁戊己庚辛壬癸", ["bi_jian", "jie_cai", "shi_shen", "shang_guan", "pian_cai", "zheng_cai", "qi_sha", "zheng_guan", "pian_yin", "zheng_yin"]))
    b = compute_bazi(beijing("1949-10-01", "12:00", start_date="2027-03-01", end_date="2028-02-28"))
    got = {m["pillar"]["stem"]: m["pillar"]["ten_god"] for m in b["months"]}
    assert b["day_master"] == "甲" and len(got) == 10
    assert got == expected


# ── Ciclos de suerte ──────────────────────────────────────────────────────────

@pytest.mark.parametrize("case", BAZI_CASES, ids=lambda c: c["id"])
def test_casos_de_libro_bazi(case):
    day, time = case["nacimiento_hora_de_pekin"].split()
    b, want = compute_bazi(beijing(day, time, sex=case["sexo"])), case["esperado"]
    luck = b["luck"]
    assert (pair(b["pillars"]["year"]), pair(b["pillars"]["month"])) == (want["pilar_año"], want["pilar_mes"])
    assert luck["direction"] == {"avanza": "forward", "retrocede": "backward"}[want["sentido"]]
    assert (luck["start_years"], luck["start_months"]) == (want["inicio_años"], want["inicio_meses"])
    assert pair(luck["cycles"][0]["pillar"]) == want["primer_ciclo"]


def test_ciclos_de_diez_anos_sin_huecos():
    luck = compute_bazi(req(sex="M"))["luck"]
    assert len(luck["cycles"]) == 9 and luck["approximate"] is False
    first = date.fromisoformat(luck["cycles"][0]["start"])
    age = (first - date(1995, 5, 10)).days / 365.2425
    assert abs(age - (luck["start_years"] + luck["start_months"] / 12)) < 0.06
    for a, b in zip(luck["cycles"], luck["cycles"][1:]):
        assert date.fromisoformat(b["start"]) - date.fromisoformat(a["end"]) == timedelta(days=1)
        assert 3651 <= (date.fromisoformat(b["start"]) - date.fromisoformat(a["start"])).days <= 3654


def test_sin_sexo_no_hay_ciclos_y_el_resto_no_cambia():
    without, woman, man = compute_bazi(req()), compute_bazi(req(sex="F")), compute_bazi(req(sex="M"))
    assert without["luck"] is None
    assert {woman["luck"]["direction"], man["luck"]["direction"]} == {"forward", "backward"}
    for other in (woman, man):
        assert {k: v for k, v in other.items() if k != "luck"} == {k: v for k, v in without.items() if k != "luck"}


# ── Meses y años de la ventana ────────────────────────────────────────────────

def test_los_meses_cubren_la_ventana_sin_huecos():
    months = compute_bazi(req())["months"]
    assert (months[0]["start"], months[-1]["end"]) == ("2027-01-04", "2027-07-04")
    for a, b in zip(months, months[1:]):
        assert date.fromisoformat(b["start"]) - date.fromisoformat(a["end"]) == timedelta(days=1)
    assert [pair(m["pillar"]) for m in months] == ["庚子", "辛丑", "壬寅", "癸卯", "甲辰", "乙巳", "丙午"]


def test_el_ano_chino_cambia_dentro_de_la_ventana():
    years = compute_bazi(req())["years"]
    assert [(y["start"], pair(y["pillar"])) for y in years] == [("2027-01-04", "丙午"), ("2027-02-03", "丁未")]


def test_la_residencia_mueve_la_fecha_local_del_cambio():
    def change(tz):
        return compute_bazi(req(residence_tz=tz))["years"][1]["start"]
    # Lì Chūn 2027: 4 de febrero, 01:46 UTC.
    assert (change("America/Santiago"), change("Asia/Tokyo"), change("Europe/Madrid")) == ("2027-02-03", "2027-02-04", "2027-02-04")
    assert compute_bazi(req(residence_tz="Asia/Tokyo"))["pillars"] == compute_bazi(req())["pillars"]


def test_relaciones_y_tono():
    """Regente y pilares conocidos: 己卯 · 丙子 · 戊午 · 戊午 (Pekín, 1-1-2000, mediodía)."""
    b = compute_bazi(beijing("2000-01-01", "12:00", start_date="2027-01-06", end_date="2028-01-05"))
    assert [pair(b["pillars"][k]) for k in ("year", "month", "day", "hour")] == ["己卯", "丙子", "戊午", "戊午"]
    by_branch = {m["pillar"]["branch"]: m for m in b["months"]}

    def rel(branch):
        return [(r["kind"], r["pillar"]) for r in by_branch[branch]["relations"]]

    assert rel("子") == [("choque", "day"), ("choque", "hour"), ("castigo", "year")]
    assert rel("丑") == [("armonia", "month"), ("dano", "day"), ("dano", "hour")]
    assert rel("午") == [("choque", "month"), ("castigo", "day"), ("castigo", "hour")]
    assert rel("酉") == [("choque", "year")]
    assert rel("寅") == []
    tones = {k: by_branch[k]["tone"] for k in "子丑午酉寅未"}
    assert tones == {"子": "roce", "丑": "apoyo", "午": "roce", "酉": "roce", "寅": "parejo", "未": "apoyo"}


def test_tono_mixto_solo_con_choque_y_armonia():
    seen = set()
    for day in range(1, 29):
        for m in compute_bazi(req(birth_date=f"1988-07-{day:02d}", end_date="2028-01-04"))["months"]:
            kinds = {r["kind"] for r in m["relations"]}
            want = "mixto" if {"choque", "armonia"} <= kinds else "roce" if "choque" in kinds else "apoyo" if "armonia" in kinds else "parejo"
            assert m["tone"] == want
            seen.add(want)
    assert seen == {"mixto", "roce", "apoyo", "parejo"}


# ── Numerología, escuela Phillips ─────────────────────────────────────────────

@pytest.mark.parametrize("case", PHILLIPS, ids=lambda c: c["id"])
def test_casos_de_libro_numerologia(case):
    n, want = compute_numerology(case["nacimiento"]), case["esperado"]
    if "camino_de_vida" in want:
        assert n["ruling_number"] == want["camino_de_vida"]
    if "edad_primera_cumbre" in want:
        assert n["first_peak_age"] == want["edad_primera_cumbre"]
    for digit, count in want.get("conteo_de_digitos", {}).items():
        assert n["digit_counts"][digit] == count
    if "flecha" in want:
        state = {"completa": "complete", "vacia": "empty"}[want["flecha"]["estado"]]
        assert {"digits": want["flecha"]["digitos"], "state": state} in n["arrows"]


def test_el_numero_regente_nunca_sale_de_su_escala():
    day, seen = date(1900, 1, 1), set()
    while day.year < 2100:
        seen.add(compute_numerology(day.isoformat())["ruling_number"])
        day += timedelta(days=1)
    assert seen == {2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 22}


# ── Endpoint ──────────────────────────────────────────────────────────────────

client = TestClient(main.app)


def test_endpoint():
    r = client.post("/api/council", json=req(sex="F"))
    assert r.status_code == 200
    body = r.json()
    assert set(body) == {"bazi", "numerology"}
    assert body["bazi"] == json.loads(json.dumps(compute_bazi(req(sex="F"))))
    assert body["numerology"]["school"] == "phillips"


@pytest.mark.parametrize("bad", [
    {"birth_date": "2024-02-30"}, {"birth_time": "25:00"}, {"sex": "X"}, {"tz_name": "Chile/Nada"},
    {"residence_tz": "Nada"}, {"end_date": "2027-01-04"}, {"end_date": "2028-03-01"}, {"longitude": 200},
])
def test_endpoint_rechaza_datos_invalidos(bad):
    assert client.post("/api/council", json=req(**bad)).status_code == 422
