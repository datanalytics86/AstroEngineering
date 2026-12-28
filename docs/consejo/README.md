# Consejo: material base para astrología china y numerología

Material para la ronda que sumará BaZi y numerología al producto. **Es documentación y datos: nada de esta carpeta se usa todavía en el sitio.**

| Archivo | Contenido |
|---|---|
| [`criterios.md`](criterios.md) | Reglas de cálculo que hay que respetar, avisos de borde y diferencias entre escuelas |
| [`fuentes.md`](fuentes.md) | De qué libro sale cada regla y qué tan verificada está |
| [`tablas-bazi.json`](tablas-bazi.json) | Tallos ocultos, relaciones entre ramas, doce etapas y estrellas |
| [`casos-libros.json`](casos-libros.json) | 26 ejemplos con resultado conocido, para usarlos como pruebas |
| [`LICENCIAS-TERCEROS.md`](LICENCIAS-TERCEROS.md) | Origen, versión y licencia de lo tomado |

## Cómo se verificó

Revisión del 26-12-2026, con código propio y sin ejecutar los programas de origen:

- **Tablas:** iguales al texto de origen y coherentes con las reglas estructurales (choques a seis ramas, armonías, daños, tríadas).
- **Casos:** los 21 de numerología y los 5 de BaZi dan el resultado esperado. BaZi se calculó con Swiss Ephemeris.
- **Sin verificar:** las páginas citadas de los libros. Se copiaron del registro de origen, no de los libros.

Esto prueba fidelidad a la tradición, **no que las predicciones se cumplan**. Para eso está previsto el registro de aciertos.

## Principios

1. El código calcula; los textos solo interpretan.
2. Toda regla usada debe estar en `fuentes.md`. Si no está, no se usa.
3. Cada resultado declara la escuela y los criterios con que se calculó.
4. Si las escuelas no coinciden, se elige una, se dice cuál y se mantiene.

## Qué se dejó fuera

| Proyecto | Motivo |
|---|---|
| `jinchenma94/bazi-skill` | Supone hora de Pekín para todos. No aporta tablas que falten |
| `Ming-H/yinyuan-skills` | Sin licencia y sin cálculo |
| `xr843/Master-skill` | Otro tema (budismo) y contenido con uso no comercial |
| `daman-ovo-0404/tarot-skill` | Licencia restrictiva, incompatible con la AGPL de este proyecto |
| Qimen Dunjia y Zi Wei Dou Shu de `Numerologist_skills` | Fuera del alcance. La mayoría de sus reglas sigue sin verificar en su propio registro |

## Idea para después

`fengshui.skill` también elige días favorables para firmar, mudarse o abrir un negocio. Complementaría las alertas de roce. Su puntaje es una heurística de su autor, no una regla clásica.
