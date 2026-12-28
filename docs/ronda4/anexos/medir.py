"""Cuánto de la carga diaria es personal y cuánto comparte toda una generación.

Uso, desde la raíz:  EPHE_PATH=... python docs/ronda4/anexos/medir.py /tmp/series.json
Solo nacimientos sintéticos (semilla fija). Después: fechas.ts lee el archivo.
"""
import json
import os
import random
import sys

sys.path.insert(0, "backend")
import swisseph as swe  # noqa: E402

from astro.aspects import angular_distance  # noqa: E402
from astro.calibration import _BASE_SCORES, MAJOR_ASPECTS, TRANSIT_PLANETS, day_load  # noqa: E402

swe.set_ephe_path(os.environ["EPHE_PATH"])
IDS = dict(Sol=0, Luna=1, Mercurio=2, Venus=3, Marte=4, Júpiter=5, Saturno=6, Urano=7, Neptuno=8, Plutón=9)
GRUPO = {"Urano": "generación", "Neptuno": "generación", "Plutón": "generación",
         "Júpiter": "Júpiter y Saturno", "Saturno": "Júpiter y Saturno", "Ascendente": "ángulos", "MC": "ángulos"}
VARIANTES = {"actual": set(), "sin_generacion": {"Urano", "Neptuno", "Plutón"}}


def lon(jd, p):
    return swe.calc_ut(jd, IDS[p], swe.FLG_SWIEPH)[0][0]


def natal(jd, lat, lng):
    ang = swe.houses(jd, lat, lng, b"P")[1]
    return [{"name": n, "longitude": lon(jd, n)} for n in IDS] + [
        {"name": "Ascendente", "longitude": ang[0]}, {"name": "MC", "longitude": ang[1]}]


INICIO = swe.julday(2026, 12, 28, 12.0)
CIELO = [{p: lon(INICIO + i, p) for p in TRANSIT_PLANETS} for i in range(182)]
rnd = random.Random(7)
lugar = lambda: (rnd.uniform(-45, 55), rnd.uniform(-180, 180))  # noqa: E731
fecha = lambda: swe.julday(rnd.randint(1950, 2005), rnd.randint(1, 12), rnd.randint(1, 28), rnd.random() * 24)  # noqa: E731
partes, total = {}, 0.0
salida = {v: [] for v in VARIANTES}
for _ in range(400):
    jd = fecha()
    base = natal(jd, *lugar())
    # Misma generación: nació entre 20 y 45 días antes o después, a otra hora y en otro lugar.
    par = natal(int(jd + rnd.choice([-1, 1]) * rnd.uniform(20, 45)) + rnd.random(), *lugar())
    otro = natal(fecha(), *lugar())
    for sky in CIELO[::7]:
        for tp, tl in sky.items():
            for pt in base:
                for asp, ang, orbe in MAJOR_ASPECTS:
                    d = abs(angular_distance(tl, pt["longitude"]) - ang)
                    if d < orbe:
                        w = _BASE_SCORES[(tp, pt["name"], asp)] * (1 - d / orbe)
                        g = GRUPO.get(pt["name"], "Sol a Marte")
                        partes[g] = partes.get(g, 0) + w
                        total += w
    for v, fuera in VARIANTES.items():
        salida[v].append({k: [day_load(s, [p for p in q if p["name"] not in fuera]) for s in CIELO]
                          for k, q in (("a", base), ("b", par), ("c", otro))})
print({g: f"{100 * w / total:.1f} %" for g, w in partes.items()})
json.dump(salida, open(sys.argv[1], "w"))
