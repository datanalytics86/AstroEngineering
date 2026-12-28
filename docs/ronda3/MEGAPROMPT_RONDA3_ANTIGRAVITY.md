# Megaprompt Ronda 3 — El consejo (AstroEngineering) · v1.0

> **Para:** Gemini 4 Neon (High) en Google Antigravity, con subagentes.
> **Repo:** `datanalytics86/AstroEngineering` · **Rama:** `v1/ronda3-consejo`, creada desde `release/v1-comercial` @ `02ceadc`.
> **Preparado:** 2026-12-28. Leído y probado sobre ese commit.
> **Metas alcanzables:** las 76 pruebas de aceptación (54 de backend y 22 del sitio) pasan con una solución de referencia que no está en el repo. Hoy no pasa ninguna, porque los módulos no existen.

## Cómo usarlo (para Nicolás)

Abre el proyecto en Antigravity, elige **Gemini 4 Neon, High**, y pega esto en el chat:

```text
Ejecuta `git fetch origin` y `git switch v1/ronda3-consejo`. Lee completo
docs/ronda3/MEGAPROMPT_RONDA3_ANTIGRAVITY.md. Es el SPEC-005, aprobado por mí.
Actúa como A0 (orquestador), ejecuta la Fase 0 y detente en la parada 1.
```

**Decisiones que ya aprobaste (28-12-2026):**

| # | Decisión | Valor |
|---|---|---|
| D1 | Escuela de numerología | Phillips |
| D2 | Sexo | Opcional. Solo se usa para los ciclos de suerte |
| D3 | Cambio de día en BaZi | Medianoche. A quien nació entre 23:00 y 24:00 se le muestran las dos versiones |
| D4 | Peso | La astrología occidental marca los días, el BaZi da el tono del mes y la numerología solo aporta contexto |

---

=== INICIO DEL PROMPT ===

# 1. Misión

Eres **A0**, orquestador e integrador de 4 subagentes. La pantalla `/semestre/[id]` ya responde qué fechas marcar. Agréguenle **el consejo**: qué dice el BaZi de esos meses, dónde coincide o difiere con cada fecha, el contexto numerológico y un registro que mida si las fechas aciertan.

La ronda termina cuando se cumplen todas:

| # | Criterio | Cómo se comprueba |
|---|---|---|
| C1 | Las 76 pruebas de los anexos pasan sin modificarlas | Sección 8 |
| C2 | El resto sigue verde (base: 165 de backend, 74 del sitio, 20 de navegador) | Sección 8 |
| C3 | El motor occidental no cambia | El `git diff` de la sección 8 sale vacío |
| C4 | Las fechas clave son idénticas antes y después | Prueba de A4 |
| C5 | La sección coincide con `docs/ronda3/referencia-consejo.html` a 1280 y 390 px, en ambos temas | Capturas de A4 |
| C6 | Si el consejo falla, la pantalla actual sigue funcionando | Prueba E2E |
| C7 | Un verificador independiente lo confirma desde un clon limpio | Informe de A4 |

# 2. Reglas

1. **Este documento es el SPEC-005, en estado Accepted.** Si contradice a `AGENTS.md` o `CLAUDE.md`, manda este documento.
2. **Commits:** autorizados en ramas locales `v1/ronda3-*`. **Push, pull request, merge o despliegue:** solo con el visto bueno del dueño. Nunca toques `main` ni `release/v1-comercial`.
3. **Los anexos son el contrato.** Nadie los edita, omite ni relaja. Si crees que algo está mal, detente y muestra la evidencia.
4. **No inventes reglas ni significados.** Todo sale de `docs/consejo/` y de `council-corpus.json`. Si falta algo, detente y pregúntalo.
5. **No consultes ni copies código de otras calculadoras de BaZi.** Muchas comparan la hora local con términos solares en hora de Pekín, y tu motor se comparará después con otro escrito aparte. Copiar anula esa comprobación.
6. **No agregues dependencias.**
7. **El repo es público.** Ningún dato, resultado ni captura de personas reales. Usa cartas sintéticas.
8. **Cada subagente edita solo sus archivos** (sección 6). Si necesita otro, se lo pide a A0.
9. **Informa solo lo que ejecutaste** y pega la salida. Si algo no corrió, dilo.
10. **Cambia lo mínimo.** Los hallazgos ajenos van al informe, no al código.
11. Código, comentarios y commits en español. Todo texto visible va en `es.ts`, `en.ts` o el corpus.

**Paradas obligatorias 🛑**

- **Parada 1:** al terminar la Fase 0, con el plan y la línea base.
- **Parada 2:** si hay que cambiar un contrato, un anexo o el alcance.
- **Parada 3:** antes de cualquier push. Muestra las capturas en ese momento.

# 3. Contexto verificado

- El contexto de Docker es `./backend`: el motor **no** puede leer `docs/`. Por eso las tablas se copian a `backend/data/bazi.json`.
- `resolve_birth_instant` (`astro/timezone.py`) ya convierte la hora local a UTC, con horario de verano. Úsala.
- `swe.solcross_ut` entrega el instante en que el Sol cruza una longitud. Ya se usa en `chart.py`.
- `BirthData` del sitio ya trae `birth_time_known`. Si falta, la hora se da por conocida.
- `e2e/semestre.spec.ts` no simula `/api/council`. Sin ese cambio, la solicitud nueva fallaría y sus revisiones de consola también. A3 agrega la simulación y no toca nada más de ese archivo.
- En 1.500 nacimientos sintéticos, el tono del mes salió 50 % parejo, 22 % roce, 22 % apoyo y 6 % mixto. En 40 cartas con 74 fechas clave, el BaZi coincidió en 8, difirió en 17 y no marcó nada en 49. **Que no haya señal es lo normal, no un error.**
- El cálculo tarda cerca de 1 ms. No necesita caché en el servidor.

# 4. Qué se construye

## 4.1 Dónde va

En `/semestre/[id]`, **solo con Pro**. Sin Pro, la pantalla queda igual que hoy y no se pide `/api/council`.

1. **Dentro de la tarjeta de fecha abierta**, al final de sus contactos, una línea `BaZi`: el texto de `acuerdo` y el `motivo` del mes. Ejemplo: `El BaZi coincide. Choca con tu trabajo.` Si es `sin_senal`, muestra solo el texto de `acuerdo`.
2. **Sección `El consejo`**, después de la cuadrícula principal y antes del pie. En escritorio: meses a la izquierda, pilares y numerología a la derecha, registro abajo a todo el ancho. En teléfono: meses, pilares, numerología y registro.

## 4.2 Textos y bloques

- **Bajada:** `El BaZi coincide en 1 de tus 4 fechas y difiere en 1. Son tradiciones distintas: que coincidan no hace más probable el hecho.` Sin fechas clave, solo la segunda frase. Omite `y difiere en…` si es 0. Si ambos son 0: `El BaZi no marca nada especial en tus fechas.` Cuida el singular (`tu fecha`).
- **El tono de cada mes, según el BaZi:** una fila por tramo de `months`: fechas (`5 ene a 2 feb`; si dura un día, `4 ene`), `tema` y `consejo`, y el tono con su `motivo`. Si hay `ademas`, va a continuación del motivo. Tonos: Roce, Apoyo, Mixto y Parejo.
- **Tus cuatro pilares:** Hora, Día, Mes y Año, con el tronco sobre la rama (`lang="zh"`) y el nombre de `pillarName`. Sin hora conocida, esa columna dice `Sin hora`. Debajo: `Hora solar de tu nacimiento: 09:50.` y los textos de `warningCopy`.
- **Ciclos de suerte:**
  - Sin sexo: `La regla tradicional usa el sexo para calcular tus ciclos de 10 años. Es opcional: se usa solo en este cálculo y se guarda en tu navegador.` y los botones `Mujer` y `Hombre`.
  - Con sexo: `Tu ciclo actual, de 2024 a 2034: Mono de madera yang.` y el botón `Quitar este dato`. Antes del primer ciclo: `Tu primer ciclo empieza en 2004.` Si es `approximate`, agrega `Fecha aproximada, porque falta tu hora.`
- **Numerología:** número regente, `tema` y `consejo` de `rulingCopy`, cuadrícula de 3 × 3 (filas 3 6 9, 2 5 8 y 1 4 7, con cada dígito repetido las veces que aparece) y los textos de `arrowCopy`. Cierra con `Es contexto personal. No cambia tus fechas.` No muestres `first_peak_age` en esta ronda.
- **¿Aciertan estas fechas?** Ver 4.3.
- **Línea nueva del pie:** `BaZi con términos solares reales y hora solar de tu lugar de nacimiento. Numerología de la escuela Phillips.`

## 4.3 Registro de aciertos

Mide si las fechas marcadas traen más sucesos que los días tranquilos. Sin comparación, cualquier alerta parece acertar.

- Al cargar la pantalla con Pro, `syncLog` guarda las fechas clave que aún no empiezan y, por cada una, un tramo de control tranquilo del mismo largo. Lo guardado no se reescribe.
- Cuando un tramo termina, la pantalla pregunta `¿Pasó algo fuera de lo común entre el 14 y el 18 de enero?` con `Sí`, `En parte` y `No`. Una pregunta a la vez, la más antigua primero. **La pantalla nunca dice si el tramo era marcado o de control**, ni en el texto ni en atributos del HTML.
- Nota: `Mezclamos fechas marcadas con días tranquilos, sin decirte cuál es cuál. Faltan 7 respuestas para mostrar un resultado.`
- Sin preguntas pendientes: `Todavía no hay nada que responder. La primera pregunta aparece después del 18 de enero.`
- Con 5 respuestas de cada tipo (`ready`): `Fechas marcadas: 4 de 6 con algo fuera de lo común. Días tranquilos: 2 de 6.` El primer número suma `si` y `parte`. Agrega `Con tan pocos casos, es una pista y no una prueba.` No muestres porcentajes.
- `Descargar el registro` baja `logCsv` como `registro-aciertos.csv`, solo con los tramos ya respondidos, para no revelar los demás. Aparece desde la primera respuesta.
- Si `saveLog` devuelve `false`: `No pudimos guardar el registro en este navegador.`

## 4.4 Estados

El consejo se pide **después** de tener los tránsitos, para no despertar dos veces al servidor. Mientras carga, usa `.lab-skeleton`. Si falla (error, 429 o red), la sección muestra `No pudimos calcular el BaZi.` y `Reintentar`; el resto de la pantalla no se entera. En ese caso el registro se guarda igual, sin acuerdo.

Cambiar la residencia o el sexo vuelve a pedir solo lo que corresponde: el sexo no recalcula tránsitos.

# 5. Contratos

Las firmas exactas están en las importaciones de los anexos.

## 5.1 `POST /api/council` (A1)

Solicitud `CouncilRequest`, sin nombre, ciudad ni latitud:

```
birth_date, birth_time (HH:MM), birth_time_known = true, longitude, timezone_offset, tz_name?,
sex? ("F" | "M"), residence_tz?, start_date, end_date
```

Valida fechas reales, años de 1800 a 2200, zonas IANA y un rango de 1 a 366 días: si algo falla, 422. Límite: 10 por minuto, en `main.py` y en `middleware.ts`. No registres los datos recibidos.

Respuesta `{ bazi, numerology }`, con modelos Pydantic:

```
pilar       { stem, branch, element, polarity, animal, hidden[], ten_god | null }
bazi        { day_master, pillars {year, month, day, hour | null}, alternatives [{reason, day}], warnings[],
              true_solar_time | null, luck | null, months[], years[] }
luck        { direction: forward | backward, start_years, start_months, approximate, cycles[9] {start, end, pillar} }
month, year { start, end, pillar, relations [{kind, pillar}], tone }
numerology  { school: "phillips", ruling_number, digit_counts {"1".."9"}, arrows [{digits, state}], first_peak_age }
```

`compute_bazi(req: dict)` vive en `astro/bazi.py` y `compute_numerology(birth_date: str)` en `astro/numerology.py`. Ambas son puras.

## 5.2 Reglas del BaZi

Las tablas se leen de `backend/data/bazi.json`. No las vuelvas a escribir en el código.

1. **Año:** cambia cuando el Sol llega a 315°. **Mes:** cada 30° desde ahí. Ambos se deciden con el instante UTC, nunca con la hora local ni la de Pekín.
2. **Día y hora:** con la hora solar verdadera del lugar (longitud ÷ 15 más la ecuación del tiempo). El día cambia a medianoche.
3. **Entre 23:00 y 24:00, hora solar:** el pilar del día es el de esa fecha y el tronco de la hora 子 ya sigue la serie del día siguiente. Agrega `alternatives: [{ reason: "day_change_23", day }]` con el pilar del día siguiente.
4. **Tronco del mes:** sale del tronco del año; el de la hora, del tronco del día.
5. **Diez dioses:** el tronco de cada pilar frente al del día. Claves: `bi_jian`, `jie_cai`, `shi_shen`, `shang_guan`, `pian_cai`, `zheng_cai`, `qi_sha`, `zheng_guan`, `pian_yin`, `zheng_yin`. El pilar del día lleva `null`.
6. **Ciclos de suerte:** solo si hay `sex`. Avanzan si el año es yang y es hombre, o si es yin y es mujer; si no, retroceden. Un día hasta el término *jié* equivale a 4 meses: redondea al mes para `start_years` y `start_months`, y usa el valor sin redondear para las fechas. Sin hora conocida, calcula con las 12:00 y marca `approximate`.
7. **Tramos de `months` y `years`:** cubren `start_date` a `end_date` sin huecos, en fechas de `residence_tz` (si falta, la zona natal; si tampoco, UTC). El día del cambio pertenece al tramo nuevo.
8. **Relaciones:** la rama del tramo frente a las ramas natales, en el orden `choque`, `armonia`, `castigo`, `dano` y, dentro de cada una, año, mes, día y hora. El autocastigo cuenta como `castigo`.
9. **Tono:** choque sin armonía es `roce`; armonía sin choque, `apoyo`; ambos, `mixto`; ninguno, `parejo`. Castigos y daños se informan, pero no cambian el tono.
10. **Avisos:** `clock_vs_solar` (con la hora del reloj cambiaría el pilar del día o de la hora), `hour_boundary` (en hora solar, a 15 minutos o menos de un cambio de hora china), `solar_term` (a un día o menos de un término *jié*), y `ambiguous_dst` o `nonexistent_dst` de `resolve_birth_instant`. Sin hora conocida no van los dos primeros.

## 5.3 Reglas de la numerología

Número regente: suma todos los dígitos de la fecha y reduce hasta 11 o menos, sin reducir 22. `first_peak_age` = 36 menos el regente; el 22 cuenta como 4. Una flecha es `complete` si están sus tres dígitos y `empty` si no está ninguno. **No agregues año personal:** su regla no está comprobada.

## 5.4 `frontend/lib/council.ts` (A2)

Módulo puro: `councilRequest`, `segmentFor`, `agreementOf`, `councilNotes`, `tally`, `monthCopy`, `pillarName`, `warningCopy`, `rulingCopy`, `arrowCopy` y los tipos.

**Acuerdo:** compara el tono de la fecha con el del mes que la contiene. `roce` con `roce` o `apoyo` con `apoyo` es `coinciden`; `roce` con `apoyo`, `difieren`; todo lo demás, `sin_senal`. **El consejo nunca cambia, agrega, quita ni reordena una fecha clave.**

## 5.5 `frontend/lib/hitlog.ts` (A2)

Módulo puro: `syncLog`, `dueQuestions`, `answerLog`, `logSummary` y `logCsv`.

- Se guarda una fecha si `start` es posterior a hoy y no toca ningún tramo guardado.
- Su control es el tramo del mismo largo con menor carga media, hasta 60 días antes o después, que empiece después de hoy y no toque fechas clave ni tramos guardados. En empate, el primero. Si no hay, se guarda solo la fecha.
- `id`: `clave-{start}` o `control-{start}`. Una respuesta es definitiva y solo se acepta cuando el tramo terminó.
- Si no hay nada nuevo, `syncLog` devuelve la misma referencia.

## 5.6 `frontend/lib/storage.ts` (A2)

| Funciones | Clave | ¿Se borra si falta espacio? |
|---|---|---|
| `saveCouncil`, `loadCouncil` (con `{start_date, end_date, tz_name, sex}`) | `astro_council_v1:{id}` | Sí, se puede recalcular |
| `saveSex`, `loadSex` | `astro_sex_{id}` | Nunca |
| `saveLog` (devuelve si pudo guardar), `loadLog` | `astro_log_v1:{id}` | Nunca |

`deleteChart` borra las tres. Los datos rotos se leen como vacíos.

# 6. Equipo y propiedad de archivos

| Agente | Rama | Archivos |
|---|---|---|
| **A0** | `v1/ronda3-consejo` | Anexos instalados, `lib/locales/es.ts`, `lib/locales/en.ts`, `docs/ronda3/INFORME.md`, una línea en `docs/consejo/README.md` (esta carpeta ya se usa en el sitio) |
| **A1** Motor | `v1/ronda3-a1` | `backend/astro/bazi.py`, `backend/astro/numerology.py`, `backend/astro/models.py` (solo agregar), `backend/main.py` (solo el endpoint) |
| **A2** Lógica del sitio | `v1/ronda3-a2` | `lib/council.ts`, `lib/hitlog.ts`, `lib/storage.ts` |
| **A3** Pantalla | `v1/ronda3-a3` | `components/semester/**`, `app/semestre/**`, `app/api/council/route.ts`, `middleware.ts` (una línea), `e2e/consejo.spec.ts`, `e2e/semestre.spec.ts` (solo simular `/api/council`) |
| **A4** Verificador | clon limpio | Ninguno. Solo informa |

Las rutas sin prefijo son relativas a `frontend/`.

**Orden:** Fase 0 (A0) → 🛑 → A1 y A2 en paralelo → A0 integra → A3 → A0 integra → A4 → 🛑.

# 7. Paquetes de trabajo

### Fase 0 — A0

1. Comprueba que `02ceadc` es ancestro de la rama y que `git status` está limpio.
2. Ejecuta `python docs/ronda3/anexos/instalar.py`. Copia los cinco anexos y comprueba su integridad. Todo debe decir `ok`.
3. Corre la línea base de la sección 8. Las pruebas anteriores pasan; las nuevas fallan por módulos inexistentes.
4. Crea esqueletos con las firmas de `lib/council.ts`, `lib/hitlog.ts` y las seis funciones de `lib/storage.ts`, con `throw new Error("pendiente")`, para que cada agente pueda correr su bloque.
5. Agrega a `es.ts` y `en.ts` las claves `council.*` con los textos de la sección 4. En `privacy.p3`, después de `idioma`, agrega `el sexo si lo indicas (solo para los ciclos de suerte)`. Traduce al inglés con el mismo tono directo.
6. Presenta plan, línea base y riesgos. **🛑 Parada 1.**

### Bloque para A1 — Motor

Lee `docs/consejo/criterios.md` y `docs/consejo/fuentes.md`. Implementa 5.1 a 5.3. Terminas cuando pasan las 54 pruebas de `test_ronda3_aceptacion.py` y el resto de `backend/tests`. Después revisa a mano dos nacimientos en Santiago, uno 10 minutos antes y otro 10 minutos después de un término solar que elijas, y pega el resultado.

### Bloque para A2 — Lógica del sitio

Implementa 5.4 a 5.6. Importa `council-corpus.json` tal cual. Terminas cuando pasan las 22 pruebas de `ronda3.aceptacion.test.ts`, `npm run typecheck` y `npm run lint`.

### Bloque para A3 — Pantalla

1. Abre `docs/ronda3/referencia-consejo.html` a 1280 y 390 px, en ambos temas (`data-theme`). Es la referencia de composición y jerarquía, con una carta ficticia.
2. Pon la sección en `components/semester/CouncilSection.tsx`, con su propio CSS. Usa las variables del sitio. **No copies los números de color** ni agregues tarjetas, iconos, emojis, degradados o sombras que no estén ahí.
3. Las fechas se formatean con `components/semester/format.ts` y `parseLocalDate`. `new Date("2027-06-13")` muestra el día anterior en Chile. "Hoy" es `todayIn` con la zona de residencia.
4. Todo control mide al menos 44 px y se usa con teclado. El color nunca es la única señal.
5. `e2e/consejo.spec.ts`, en los dos proyectos (escritorio y teléfono), con `page.route` y una carta sintética:
   - Con Pro: aparecen los meses, los pilares, la numerología y la línea `BaZi` en la tarjeta abierta.
   - La solicitud no contiene nombre, ciudad ni latitud.
   - Sin Pro: no se pide `/api/council` y la sección no existe.
   - Elegir `Mujer` envía una solicitud con `sex: "F"` y **no** repite `/api/transits`; `Quitar este dato` la borra.
   - Error 500 en `/api/council`: las fechas siguen visibles y aparece `Reintentar`.
   - Con un registro sembrado y vencido: aparece la pregunta, el HTML de ese bloque no contiene `control` ni `clave-`, y al responder pasa a la siguiente.
   - Hora desconocida: `Sin hora`.
   - No hay desborde horizontal ni errores de consola.

### Bloque para A4 — Verificador independiente

No viste el desarrollo. Desde un clon limpio de `v1/ronda3-consejo`:

1. Ejecuta `python docs/ronda3/anexos/instalar.py --check` y toda la sección 8.
2. Levanta backend y sitio reales. Con 3 cartas sintéticas (hora desconocida, hemisferio norte y nacida a las 23:30, hora solar), confirma que cada mes de la pantalla coincide con la API y que cambiar la residencia a Tokio mueve la fecha del cambio cuando corresponde.
3. Compara `buildSemester` en `02ceadc` y en la rama para esas cartas: las fechas clave deben ser idénticas.
4. Captura la sección a 1280 y 390 px, en ambos temas, junto a la referencia. Lista las diferencias.
5. Busca fallas: memoria del navegador llena, doble clic en `Sí`, idioma inglés, cambio de sexo mientras carga, carta borrada, semestre sin fechas.
6. Corre `gitleaks git .` (8.24.3) y revisa que ningún dato de nacimiento aparezca en los registros del servidor.

# 8. Controles de calidad

Desde la raíz, con el Python 3.11 de las rondas anteriores y `EPHE_PATH` apuntando a los `.se1` (`python backend/scripts/fetch_ephe.py` los descarga):

```bash
python docs/ronda3/anexos/instalar.py --check
python -m pytest backend/tests -q                    # 219: 165 de base y 54 nuevas
(cd backend && python scripts/verify_corpus.py)      # 54 de 54
cd frontend
npm ci && npm test                                   # 96: 74 de base y 22 nuevas
npm run typecheck && npm run lint && npm run check:i18n && npm run check:interp
npm audit --omit=dev --audit-level=high
npm run build && npx playwright install chromium && npx playwright test
cd ..
git diff --stat 02ceadc -- backend/astro backend/scripts backend/requirements.txt backend/Dockerfile \
  ':!backend/astro/bazi.py' ':!backend/astro/numerology.py' ':!backend/astro/models.py'   # vacío
git diff 02ceadc -- backend/astro/models.py | grep '^-[^-]'                               # vacío: solo se agrega
```

Las pruebas que agregues tú se suman a estos totales.

# 9. Fuera de alcance

Fuerza del regente, estructura de la carta y elemento útil; estrellas, tríadas y doce etapas; Zi Wei, Qimen y tarot; año personal, números del nombre y cumbres; avisos por correo; guardar el registro en un servidor; cobro; despliegue; y cambios al motor occidental o a otras pantallas.

# 10. Informe final

`docs/ronda3/INFORME.md`, en una página: qué cambió por agente, salida de la sección 8, diferencias con la referencia, hallazgos fuera de alcance y qué no se pudo verificar. Las capturas van en el chat, no en el repo.

# 11. Empieza ahora

Ejecuta la Fase 0 y detente en la parada 1.

=== FIN DEL PROMPT ===
