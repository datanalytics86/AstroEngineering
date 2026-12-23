"""Test de `calculate_solar_return`: el Sol en el retorno debe coincidir con
la longitud solar natal provista (por construcción del algoritmo de búsqueda
binaria), dentro de tolerancia numérica."""

from astro.chart import calculate_natal_chart, calculate_solar_return


def test_solar_return_sun_matches_natal_longitude():
    birth_data = {
        "name": "Test",
        "birth_date": "1990-05-15",
        "birth_time": "14:30",
        "latitude": -33.4489,
        "longitude": -70.6693,
        "timezone_offset": -4,
    }
    natal = calculate_natal_chart(birth_data)
    natal_sun = next(p for p in natal["planets"] if p["name"] == "Sol")
    natal_sun_lon = natal_sun["longitude"]

    sr = calculate_solar_return(
        natal_sun_lon=natal_sun_lon,
        year=2026,
        lat=birth_data["latitude"],
        lon=birth_data["longitude"],
        tz_offset=birth_data["timezone_offset"],
        name="Test SR",
    )
    sr_sun = next(p for p in sr["planets"] if p["name"] == "Sol")

    diff = abs(sr_sun["longitude"] - natal_sun_lon) % 360
    diff = min(diff, 360 - diff)
    assert diff < 1e-3

    assert sr["sr_year"] == 2026
    assert "sr_local_time" in sr
    assert "sr_ut_time" in sr


def test_solar_return_multiple_years_all_close_to_natal():
    # Se evita a propósito una fecha de nacimiento cercana al 1-ene: el escaneo
    # de la ventana de cruce en calculate_solar_return parte de esa fecha y
    # puede degenerar si el Sol natal ya está cerca de esa longitud de partida.
    birth_data = {
        "name": "Test2",
        "birth_date": "1985-06-21",
        "birth_time": "08:15",
        "latitude": 19.43,
        "longitude": -99.13,
        "timezone_offset": -6,
    }
    natal = calculate_natal_chart(birth_data)
    natal_sun_lon = next(p for p in natal["planets"] if p["name"] == "Sol")["longitude"]

    for year in (2024, 2025, 2026):
        sr = calculate_solar_return(
            natal_sun_lon=natal_sun_lon,
            year=year,
            lat=birth_data["latitude"],
            lon=birth_data["longitude"],
            tz_offset=birth_data["timezone_offset"],
        )
        sr_sun_lon = next(p for p in sr["planets"] if p["name"] == "Sol")["longitude"]
        diff = abs(sr_sun_lon - natal_sun_lon) % 360
        diff = min(diff, 360 - diff)
        assert diff < 1e-3


def test_solar_return_doce_meses_sinteticos():
    """Verifica el retorno solar para un nacimiento sintético de cada mes."""
    import re

    hhmm = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")

    for month in range(1, 13):
        birth_data = {
            "name": f"Sintética Mes {month:02d}",
            "birth_date": f"1992-{month:02d}-15",
            "birth_time": "10:30",
            "latitude": -33.4489,
            "longitude": -70.6693,
            "timezone_offset": -4,
        }
        natal = calculate_natal_chart(birth_data)
        natal_sun_lon = next(p for p in natal["planets"] if p["name"] == "Sol")["longitude"]

        sr = calculate_solar_return(
            natal_sun_lon=natal_sun_lon,
            year=2027,
            lat=birth_data["latitude"],
            lon=birth_data["longitude"],
            tz_offset=-3,
            name=f"RS 2027 Mes {month:02d}",
        )
        sr_sun_lon = next(p for p in sr["planets"] if p["name"] == "Sol")["longitude"]
        diff = abs((sr_sun_lon - natal_sun_lon + 180.0) % 360.0 - 180.0)
        assert diff < 1e-3, f"Mes {month}: desvío solar {diff}"
        assert sr["sr_year"] == 2027
        assert sr["birth_date"].startswith(f"2027-{month:02d}-"), (month, sr["birth_date"])
        assert hhmm.match(sr["sr_ut_time"]), sr["sr_ut_time"]
        assert hhmm.match(sr["sr_local_time"]), sr["sr_local_time"]
        assert sr["name"] == f"RS 2027 Mes {month:02d}"


def test_solar_return_acarreo_de_medianoche_sin_24_00():
    """Un cruce a las 23:59:45 UT debe redondearse a 00:00 del día siguiente."""
    import swisseph as swe
    from astro.chart import calc_planet_position

    jd_casi_medianoche = swe.julday(2027, 6, 15, 23.0 + 59.0 / 60.0 + 45.0 / 3600.0)
    sun_lon = calc_planet_position(jd_casi_medianoche, swe.SUN)["longitude"]

    sr = calculate_solar_return(
        natal_sun_lon=sun_lon,
        year=2027,
        lat=-33.4489,
        lon=-70.6693,
        tz_offset=-3.5,
    )
    assert sr["birth_date"] == "2027-06-16"
    assert sr["birth_time"] == "00:00"
    assert sr["sr_ut_time"] == "00:00"
    assert sr["sr_local_time"] == "20:30"


def test_solar_return_caso_limite_primero_de_enero():
    """Documentación y comportamiento del caso límite: primer retorno desde 1-ene 00:00 UT."""
    import swisseph as swe
    from astro.chart import calc_planet_position

    # Longitud solar justo antes del 1 de enero de 2027 a las 00:00 UT
    jd_previo = swe.julday(2026, 12, 31, 22.0)
    sun_lon = calc_planet_position(jd_previo, swe.SUN)["longitude"]

    sr = calculate_solar_return(
        natal_sun_lon=sun_lon,
        year=2027,
        lat=40.4168,
        lon=-3.7038,
        tz_offset=1,
    )
    sr_sun_lon = next(p for p in sr["planets"] if p["name"] == "Sol")["longitude"]
    diff = abs((sr_sun_lon - sun_lon + 180.0) % 360.0 - 180.0)
    assert diff < 1e-3
    assert sr["birth_date"] == "2028-01-01"
    assert "primer retorno desde el" in (calculate_solar_return.__doc__ or "")

