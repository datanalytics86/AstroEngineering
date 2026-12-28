# Registro de fuentes

Una regla que no esté aquí no se usa. Al agregar una, indica libro, capítulo y estado.

| Estado | Significado |
|---|---|
| **verificada** | El registro de origen la cotejó con el texto del libro |
| **consultada** | Se leyó el pasaje en la traducción publicada. Falta cotejarlo palabra por palabra |
| **calculada** | Se comprobó con un cálculo independiente |
| **escuela** | Hay varias versiones. Se debe decir cuál se usa |
| **sin verificar** | Es de uso común, sin cotejar con un libro |
| **producto** | Decisión propia de este proyecto. No es una regla tradicional y se dice así |
| **descartada** | No tiene fuente clásica conocida. No usar |

Los estados de BaZi vienen del registro de `fengshui.skill`, que trabajó con los textos de Wikisource. Este proyecto no repitió ese cotejo.

## Astrología occidental

Es la tradición que marca las fechas. Hasta el 28-12-2026 no tenía registro de fuentes.

Ptolomeo se cita por la traducción de F. E. Robbins (Loeb, 1940), en [LacusCurtius](https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Ptolemy/Tetrabiblos/home.html). Valente, por la de Mark Riley.

### Lo que el motor usa hoy

| Regla | Fuente | Estado |
|---|---|---|
| El zodiaco empieza en el equinoccio | Tetrabiblos I.10 (p. 61) y I.22 (pp. 109–111) | consultada |
| Trígono y sextil apoyan; cuadratura y oposición rozan | Tetrabiblos I.13 (pp. 73–75) | consultada |
| La conjunción es "foco", sin signo propio | I.13 no la cuenta entre los aspectos. Tratarla como neutra es nuestro | producto |
| Mirar los tránsitos sobre la carta natal | Tetrabiblos IV.10 (pp. 453–455). Ptolomeo los lee sobre los lugares del periodo, no sobre cualquier planeta natal | consultada |
| Tránsitos de Urano, Neptuno y Plutón | Uso moderno: los tres se descubrieron desde 1781. Robert Hand, *Planets in Transit* (1976) | escuela |
| Orbe de 3° (2° en el sextil) | Ptolomeo no da un número (I.24, p. 115) | producto |
| Pesos de cada planeta y de cada aspecto | Sin fuente | producto |
| El mismo peso sirve para el planeta que transita y para el punto natal | Sin fuente. Hace que el Plutón natal pese el doble que el Sol natal | producto |
| Área de vida según el planeta natal | El código cita a Tompkins y a Sasportas | sin verificar |
| Casas de Placidus | Una entre varias divisiones vigentes | escuela |
| Eclipses y retorno solar sobre la carta natal | Sin cotejar | sin verificar |
| Cumbres de carga, separación de 10 días y tope de 4 fechas | Regla propia | producto |

### Reglas clásicas que el motor todavía no usa

| Regla | Fuente | Estado |
|---|---|---|
| Cinco lugares y su asunto: Ascendente, cuerpo y viajes largos; Fortuna, bienes; Luna, ánimo y matrimonio; Sol, dignidad y prestigio; Medio Cielo, actividad, amistades e hijos | Tetrabiblos IV.10 (p. 449) | consultada |
| Señor del año: un signo por año de edad | Tetrabiblos IV.10 (pp. 451–453) y Valente, Antologías IV.11 | consultada |
| Señor del mes: 28 días por signo. Otros editores proponen 30 | Tetrabiblos IV.10 (p. 453 y nota 82) | escuela |
| Júpiter, Venus y la Luna favorecen; Saturno y Marte dañan; el Sol y Mercurio dependen de con quién estén | Tetrabiblos I.5 (pp. 39–41) | consultada |
| Carta de día o de noche: Saturno es del día y Marte de la noche, y en su bando se moderan | Tetrabiblos I.7 (p. 43) | consultada |

### Qué dicen los estudios

No hay evidencia aceptada de que la astrología anticipe hechos. Por eso el sitio mide sus aciertos en vez de darlos por supuestos.

- S. Carlson, "A double-blind test of astrology", *Nature* 318 (1985), 419–425: en contra.
- G. Dean e I. W. Kelly, "Is Astrology Relevant to Consciousness and Psi?", *Journal of Consciousness Studies* 10 (2003), 175–198: en contra, con metaanálisis.
- S. Ertel, revisión del estudio de Carlson: critica su diseño y dice que sus datos tampoco bastan para darla por comprobada.
- K. McRitchie, "Clearing the Logjam in Astrological Research", *Journal of Consciousness Studies* 23 (2016), 153–179: critica a Dean y Kelly.

## BaZi

| Regla | Fuente | Estado |
|---|---|---|
| Ciclos de generación y control de los cinco elementos | 三命通会, libro 1 | verificada |
| Combinación de troncos, armonías, choques, daños y castigos | 三命通会, libro 2 | verificada |
| La tríada exige tres ramas; con dos no se forma | 三命通会, libro 2 | verificada |
| Reuniones por estación | 渊海子平 | verificada |
| Doce etapas; los yang avanzan y los yin retroceden | 三命通会, libro 2 | verificada |
| Regente del mes por días | 三命通会, libro 2 | verificada |
| Prosperidad, espada, noble, caballo y vacío | 三命通会, libro 3 | verificada |
| Flor de durazno (咸池) | 三命通会, libro 2 | verificada |
| Dirección de los ciclos de suerte | 滴天髓阐微: 485 cartas cotejadas por el proyecto de origen | calculada |
| Inicio de los ciclos: 3 días por año | 神峰通考 y 三命通会: 5 ejemplos recalculados aquí | calculada |
| Tallos ocultos | Tabla de uso general; 三命通会 difiere en detalles | escuela |
| Cambio de día a las 23:00 o a medianoche | Dos escuelas vigentes | escuela |
| Hora solar verdadera | Práctica común | escuela |
| Fuerza del regente, estructura y elemento útil | 滴天髓, 穷通宝鉴 y 子平真诠, con enfoques distintos | escuela |
| Significado moderno de los diez dioses (dinero, jefatura, presión) | Interpretación actual | escuela |
| Área de cada pilar: año, familia de origen; mes, trabajo; día, pareja; hora, hijos y proyectos | Guías actuales. Algunas asignan el mes a los hermanos. Sin cotejar con un clásico | escuela |
| Estaciones sin invertir en el hemisferio sur | Uso más extendido. Sin cotejar | escuela |
| Tono del mes: choque es roce, armonía es apoyo, ambos es mixto | Usa los choques y armonías verificados; la lectura es nuestra | producto |

## Numerología

| Regla | Fuente | Estado |
|---|---|---|
| Tabla de letras A=1 … Z=8 | Decoz, p. 6 | sin verificar |
| Camino de vida por componentes | Decoz, pp. 20–21: 3 ejemplos recalculados | escuela |
| Camino de vida por dígitos | Phillips, pp. 82–83: 5 ejemplos recalculados | escuela |
| Cumbres y desafíos | Decoz, p. 220: 1 ejemplo recalculado | calculada |
| Edad de la primera cumbre | Phillips, p. 179: 3 ejemplos recalculados | escuela |
| Cuadrícula y flechas | Phillips, cap. 6: 13 ejemplos recalculados | escuela |
| Año personal | Phillips, cap. 9, sin cotejar. No se usa | sin verificar |
| Significado del número regente (2 a 11 y 22) | Phillips, cap. 7, a través de resúmenes. Los textos son propios | sin verificar |
| Significado de las flechas | Phillips, cap. 6, a través de resúmenes. Los textos son propios | sin verificar |

## Descartadas

| Afirmación | Motivo |
|---|---|
| Materiales asociados a elementos (vidrio, cristal, cerámica) | Sin fuente clásica |
| Objetos "protectores" (monedas, campanas, cristales) | Sin fuente clásica |
| Días de "arena roja" (红沙日) | Costumbre popular |
| Lista fija de actividades para cada uno de los 12 oficiales del día | Cada almanaque da una distinta |
