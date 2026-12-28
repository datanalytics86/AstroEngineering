# Criterios de cálculo

## 1. La trampa de la hora de Pekín

Muchas bibliotecas chinas dan los términos solares en hora de Pekín. Si se comparan con la hora local de alguien nacido en Chile, el error es de 11 a 12 horas:

- El **pilar del mes** sale mal en cerca del 1,5 % de los nacimientos (12 cambios de mes al año × 11,5 h ÷ 8.766 h).
- El **inicio de los ciclos de suerte** se corre cerca de dos meses en casi todos (3 días equivalen a 1 año, y 1 día a 4 meses).

`Numerologist_skills` y `bazi-skill` tienen este problema, según la lectura de su código. `fengshui.skill` lo resuelve bien.

**Regla:** año y mes se deciden con la longitud real del Sol en el instante UTC, con Swiss Ephemeris. Día y hora se deciden con la hora del lugar de nacimiento. Prueba obligatoria: nacimientos en Santiago a menos de 12 h de un término solar.

## 2. Criterios que el resultado debe declarar

Decidido por el dueño el 28-12-2026.

| Criterio | Opciones | Decisión |
|---|---|---|
| Cambio de año | Lì Chūn (Sol a 315°) o año nuevo lunar | Lì Chūn |
| Cambio de mes | Los 12 términos *jié* (cada 30° desde 315°) | Términos *jié* |
| Cambio de día | A las 23:00 o a medianoche | A medianoche. Si nació entre 23:00 y 24:00 (hora solar), mostrar las dos versiones |
| Hora | De reloj o solar verdadera | Solar verdadera, y avisar si cambia el pilar |
| Horario de verano | Descontarlo o no | Descontarlo con la base IANA |
| Dirección de los ciclos | Tronco del año y sexo | Año yang y hombre, o año yin y mujer: avanza. Si no, retrocede |
| Inicio de los ciclos | Días hasta el término *jié* ÷ 3 | Igual |
| Hemisferio sur | Invertir las estaciones o no | No invertir. Es el uso más extendido; hay autores que sí invierten |

La dirección de los ciclos depende del sexo en la regla tradicional. Es un dato opcional: quien no responde ve todo menos los ciclos.

## 3. Avisos de borde

El cálculo debe avisar, sin cambiar el resultado, cuando:

- La hora está a **15 minutos o menos** de un cambio de hora china (01:00, 03:00, 05:00…).
- El nacimiento está a **24 horas o menos** de un término *jié*: puede cambiar el pilar del mes, y también el del año si es Lì Chūn.
- La hora no existió o se repitió por un cambio de horario.
- No se conoce la hora: se muestran tres pilares, sin el de la hora.

## 4. Lo que el código no debe decidir

La fuerza del regente del día, la estructura de la carta y el elemento útil (用神) dependen de la escuela. El código entrega los datos y el texto dice a qué escuela sigue.

## 5. Numerología: dos escuelas que no coinciden

| Punto | Decoz | Phillips |
|---|---|---|
| Camino de vida | Reducir mes, día y año por separado y después sumar | Sumar todos los dígitos de la fecha |
| Números maestros | 11, 22 y, en casos raros, 33 | 11 y 22. El 33 cuenta como 6 |
| ¿Existe el 1? | Sí | No: queda 10 |
| Primera cumbre | Sin verificar | 36 menos el número regente |

**Decisión (28-12-2026):** Phillips en todo el sitio, y se dice en pantalla. Mezclar escuelas permite que una misma persona reciba dos números distintos.

- **Año personal:** Phillips trata los ciclos de 9 años en su capítulo 9, pero la regla no se ha cotejado. No se usa hasta tener ejemplos comprobados.
- **Letra Y como vocal:** la regla no tiene fuente.
- La numerología no tiene textos clásicos comparables a los del BaZi. Por eso solo aporta contexto y no genera alertas.

## 6. Peso de cada tradición

Decidido el 28-12-2026: la astrología occidental marca los días, el BaZi da el tono del mes y la numerología solo aporta contexto. No se promedian: se muestra si coinciden o difieren.
