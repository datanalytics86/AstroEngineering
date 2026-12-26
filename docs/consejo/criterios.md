# Criterios de cálculo

## 1. La trampa de la hora de Pekín

Muchas bibliotecas chinas dan los términos solares en hora de Pekín. Si se comparan con la hora local de alguien nacido en Chile, el error es de 11 a 12 horas:

- El **pilar del mes** sale mal en cerca del 1,5 % de los nacimientos (12 cambios de mes al año × 11,5 h ÷ 8.766 h).
- El **inicio de los ciclos de suerte** se corre cerca de dos meses en casi todos (3 días equivalen a 1 año, y 1 día a 4 meses).

`Numerologist_skills` y `bazi-skill` tienen este problema, según la lectura de su código. `fengshui.skill` lo resuelve bien.

**Regla:** año y mes se deciden con la longitud real del Sol en el instante UTC, con Swiss Ephemeris. Día y hora se deciden con la hora del lugar de nacimiento. Prueba obligatoria: nacimientos en Santiago a menos de 12 h de un término solar.

## 2. Criterios que el resultado debe declarar

| Criterio | Opciones | Propuesta |
|---|---|---|
| Cambio de año | Lì Chūn (Sol a 315°) o año nuevo lunar | Lì Chūn |
| Cambio de mes | Los 12 términos *jié* (cada 30° desde 315°) | Términos *jié* |
| Cambio de día | A las 23:00 o a medianoche | **Por decidir.** Hay dos escuelas. Si nació entre 23:00 y 24:00, mostrar ambas |
| Hora | De reloj o solar verdadera | Solar verdadera, y avisar si cambia el pilar |
| Horario de verano | Descontarlo o no | Descontarlo con la base IANA |
| Dirección de los ciclos | Tronco del año y sexo | Año yang y hombre, o año yin y mujer: avanza. Si no, retrocede |
| Inicio de los ciclos | Días hasta el término *jié* ÷ 3 | Igual |

La dirección de los ciclos depende del sexo en la regla tradicional. El formulario no lo pide hoy: hay que decidir cómo preguntarlo y qué mostrar si la persona no responde.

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

**Propuesta:** elegir una sola escuela para todo el sitio y decirlo en pantalla. Mezclarlas permite que una misma persona reciba dos números distintos.

- **Año personal:** no se encontró fuente impresa. Queda sin verificar y hay que respaldarlo antes de usarlo.
- **Letra Y como vocal:** la regla no tiene fuente.
- La numerología no tiene textos clásicos comparables a los del BaZi. Por eso no debe pesar lo mismo en una alerta del consejo.
