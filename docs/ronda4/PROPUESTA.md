# Ronda 4 · Contrastar hechos con el pronóstico

Estado, 30-12-2026: hechos los puntos 1, 2 y 4, y el respaldo. Del punto 3 está el método "personal" (sin los tres puntos generacionales) junto al actual. El clásico completo queda para después de tener hechos.

## Qué se midió

400 nacimientos sintéticos, próximos 182 días. Se repite con `anexos/medir.py` y `anexos/fechas.ts`.

| Medida | Hoy | Sin Urano, Neptuno y Plutón natales |
|---|---|---|
| Parte de la carga que viene de esos tres puntos | 32,5 % | 0 % |
| Fechas que coinciden (±3 días) con alguien de la misma generación | 29,0 % | 16,5 % |
| Fechas que coinciden con un desconocido cualquiera | 14,2 % | 16,3 % |
| Días del semestre cubiertos por fechas clave | 13,9 % | 14,2 % |

Lectura: hoy, parte de las fechas son de la generación y no de la persona. Sin esos tres puntos, alguien de la misma generación coincide tanto como un desconocido. Esto mide si las fechas son **personales**, no si **aciertan**.

## Qué se propone

1. **Diario de hechos.** Fecha, área, si fue bueno o malo y cuánto importó. Se anota sin ver el pronóstico de ese día.
2. **Prueba hacia atrás.** Los hechos pasados se comparan con la curva de esos años y con miles de calendarios corridos al azar.
3. **Dos métodos en paralelo.** El actual y uno clásico: cinco lugares, señor del año, y carta de día o de noche. Los dos se congelan con fecha y versión, y ninguno se ajusta mirando los resultados.
4. **Fuentes en pantalla.** Cada fecha muestra la regla que la marcó, el libro y el estado de esa cita.

## Cuántos hechos hacen falta

Las fechas clave cubren cerca del 14 % de los días, así que ese es el acierto esperable por azar. Como se prueban dos métodos, cada uno pide 2,5 % de falsa alarma. Con 80 % de probabilidad de notarlo:

| Si el método acierta… | Hechos necesarios |
|---|---|
| 1,5 veces más que el azar | 238 |
| 2 veces más | 71 |
| 2,5 veces más | 34 |
| 3 veces más | 23 |

Con 20 o 30 hechos solo se vería un efecto grande. No verlo no prueba que no exista uno pequeño.
