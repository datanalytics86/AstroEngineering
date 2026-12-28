"""Pruebas de cambio de horario (DST) en Santiago para BaZi (SPEC-005, Parada 1).

Verifica que `compute_bazi` conserve los avisos `ambiguous_dst` y `nonexistent_dst`
y no altere el resultado cuando el cliente envía un `timezone_offset` errado en 1 hora
pero informa `tz_name="America/Santiago"`.
"""

from astro.bazi import compute_bazi


def _santiago_req(birth_date: str, birth_time: str, timezone_offset: float) -> dict:
    return {
        "birth_date": birth_date,
        "birth_time": birth_time,
        "birth_time_known": True,
        "longitude": -70.6693,
        "timezone_offset": timezone_offset,
        "tz_name": "America/Santiago",
        "sex": None,
        "residence_tz": None,
        "start_date": "2027-01-04",
        "end_date": "2027-07-04",
    }


def test_santiago_hora_ambigua_offset_correcto():
    """2024-04-06 23:30 en Santiago (cambio de verano a invierno, UTC-3 -> UTC-4)."""
    res = compute_bazi(_santiago_req("2024-04-06", "23:30", -3))
    assert "ambiguous_dst" in res["warnings"]
    # 2024-04-06 23:30 UTC-3 = 2024-04-07 02:30 UTC; hora solar en -70.6693° ~ 21:44.
    assert res["true_solar_time"] in ("21:44", "21:45")
    assert res["pillars"]["hour"]["branch"] == "亥"


def test_santiago_hora_ambigua_offset_errado_conserva_resultado_y_aviso():
    """Un offset errado en 1 hora no cambia el resultado ni oculta `ambiguous_dst`."""
    correcto = compute_bazi(_santiago_req("2024-04-06", "23:30", -3))
    errado = compute_bazi(_santiago_req("2024-04-06", "23:30", -4))
    assert "ambiguous_dst" in errado["warnings"]
    assert errado == correcto


def test_santiago_hora_inexistente_offset_correcto():
    """2024-09-08 00:30 en Santiago (cambio de invierno a verano, UTC-4 -> UTC-3)."""
    res = compute_bazi(_santiago_req("2024-09-08", "00:30", -4))
    assert "nonexistent_dst" in res["warnings"]
    # 2024-09-08 00:30 con fold=0 (UTC-4) = 04:30 UTC; hora solar en -70.6693° ~ 23:49 del 7-sep.
    assert res["true_solar_time"] in ("23:49", "23:50")
    assert res["pillars"]["hour"]["branch"] == "子"


def test_santiago_hora_inexistente_offset_errado_conserva_resultado_y_aviso():
    """Un offset errado en 1 hora no cambia el resultado ni oculta `nonexistent_dst`."""
    correcto = compute_bazi(_santiago_req("2024-09-08", "00:30", -4))
    errado = compute_bazi(_santiago_req("2024-09-08", "00:30", -3))
    assert "nonexistent_dst" in errado["warnings"]
    assert errado == correcto
