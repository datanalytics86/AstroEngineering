"""Motor de numerología — escuela David A. Phillips (SPEC-005 §5.3).

Reglas:
- Número regente: suma todos los dígitos de la fecha y reduce hasta 11 o menos,
  conservando el 22 (el 33 se reduce a 6; el 10 no se reduce a 1).
- Edad de la primera cumbre: 36 menos el número regente (el 22 cuenta como 4).
- Cuadrícula 3 × 3 y flechas: completas si están los tres dígitos; vacías si no
  aparece ninguno.
"""

from __future__ import annotations

from datetime import date

# Líneas de la cuadrícula de Phillips (columnas, filas y diagonales).
_ARROW_LINES: tuple[tuple[int, int, int], ...] = (
    (1, 2, 3),
    (4, 5, 6),
    (7, 8, 9),
    (1, 4, 7),
    (2, 5, 8),
    (3, 6, 9),
    (1, 5, 9),
    (3, 5, 7),
)


def _ruling_number(digits: list[int]) -> int:
    """Reduce la suma de dígitos según la escuela Phillips (escala 2–11 y 22)."""
    total = sum(digits)
    while total > 11 and total != 22:
        total = sum(int(ch) for ch in str(total))
    return total


def compute_numerology(birth_date: str) -> dict:
    """Calcula el perfil numerológico Phillips para una fecha ISO (YYYY-MM-DD)."""
    # Valida que la fecha sea real aunque se llame fuera del endpoint.
    date.fromisoformat(birth_date)

    digits = [int(ch) for ch in birth_date if ch.isdigit()]
    ruling = _ruling_number(digits)

    digit_counts = {str(d): 0 for d in range(1, 10)}
    for d in digits:
        if 1 <= d <= 9:
            digit_counts[str(d)] += 1

    arrows: list[dict] = []
    for line in _ARROW_LINES:
        if all(digit_counts[str(d)] > 0 for d in line):
            arrows.append({"digits": list(line), "state": "complete"})
        elif all(digit_counts[str(d)] == 0 for d in line):
            arrows.append({"digits": list(line), "state": "empty"})

    peak_base = 4 if ruling == 22 else ruling
    first_peak_age = 36 - peak_base

    return {
        "school": "phillips",
        "ruling_number": ruling,
        "digit_counts": digit_counts,
        "arrows": arrows,
        "first_peak_age": first_peak_age,
    }
