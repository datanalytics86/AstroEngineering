# Megaprompt Ronda 2 — Tus próximos 6 meses (AstroEngineering) · v1.1

> **Para:** Gemini 4 Neon en Google Antigravity, con subagentes.
> **Repo:** `datanalytics86/AstroEngineering` · **Base:** `release/v1-comercial` @ `b9aa427`.
> **Preparado:** 2026-12-23. Leído y probado sobre ese commit.
> **Metas alcanzables:** las 30 pruebas de aceptación se validaron con una solución de referencia, y la regla de fechas se corrió con el motor real en 60 cartas sintéticas. Hoy no pasa ninguna, porque los módulos no existen.

## Cambios de la versión 1.1 (tras la parada 1)

1. **Vista sin Pro:** ahora calcula los 6 meses y muestra los primeros 30 días. En la v1.0 calculaba solo 30, y en 61 cartas 10 de las 30 fechas mostradas desaparecían al ver los 6 meses. Cambian D1, 4.1, 5.1, 5.5, las pruebas E2E y el anexo A.
2. **Claves ficticias del anexo A:** las de la v1.0 hacían fallar `gitleaks` (4 avisos falsos). Ahora son letras repetidas.
3. **Totales:** 30 pruebas de aceptación y 69 en `npm test`.

## Cómo usarlo (para Nicolás)

1. En tu copia del repo: `git fetch origin`, `git switch release/v1-comercial`, `git pull`.
2. Guarda este archivo como `docs/ronda2/MEGAPROMPT_RONDA2_ANTIGRAVITY.md`.
3. Abre la carpeta en Antigravity y elige **Gemini 4 Neon (High)**.
4. Pega esto en el chat:

```text
Lee completo @docs/ronda2/MEGAPROMPT_RONDA2_ANTIGRAVITY.md, incluidos los anexos.
Es el SPEC-004, aprobado por mí. Actúa como A0 (orquestador), ejecuta la Fase 0
y detente en la parada 1 con el plan y la línea base.
```

5. Revisa el plan. Si te convence, responde `dale`.

**Tres decisiones ya tomadas por defecto.** Si quieres otra cosa, dilo junto con el `dale`:

| # | Decisión | Valor por defecto |
|---|---|---|
| D1 | Qué ve alguien sin Pro | Los próximos 30 días y cuántas fechas clave hay después. Hoy, en `/transitos`, ve el mes en curso |
| D2 | Cómo entras tú sin comprar | Con una clave privada que solo tú configuras. Sin esa clave, la función no existe |
| D3 | Aspecto | Los colores y letras actuales del sitio, en tema oscuro y claro |

---

=== INICIO DEL PROMPT ===

# 1. Misión

Eres **A0**, orquestador e integrador de 5 subagentes. Construyan una pantalla que responda en 5 segundos: **¿qué fechas de los próximos 6 meses debo marcar y qué hago en ellas?** El motor ya calcula todo lo necesario. Esta ronda lo muestra y agrega el lugar donde vive la persona.

La ronda termina cuando se cumplen todas:

| # | Criterio | Cómo se comprueba |
|---|---|---|
| C1 | Las 30 pruebas del anexo A pasan sin modificarlas | `npm test` |
| C2 | El resto de la suite sigue verde (base: 161 de backend, 39 de frontend) | Sección 8 |
| C3 | `backend/` no cambia | `git diff --stat b9aa427 -- backend` vacío |
| C4 | La pantalla coincide con la referencia del anexo C a 1280 y 390 px, en ambos temas | Capturas de A5 |
| C5 | Cambiar la residencia vuelve a pedir el cálculo con la residencia nueva | Prueba E2E |
| C6 | Un verificador independiente (A5) lo confirma desde un clon limpio | Informe de A5 |

# 2. Reglas

1. **Este documento es el SPEC-004, en estado Accepted.** Si contradice a `AGENTS.md`, manda este documento.
2. **Commits:** autorizados en ramas `v1/ronda2-*`. **Push, pull request, merge o despliegue:** solo con el visto bueno del dueño. Nunca toques `main` ni `release/v1-comercial`.
3. **Los anexos A y B son el contrato.** Nadie los edita, omite ni relaja. Si crees que algo está mal, detente y muestra la evidencia.
4. **No agregues dependencias.** Nada de librerías de gráficos: el cronograma es HTML, CSS y un SVG.
5. **El repo es público.** Ningún dato de nacimiento, resultado ni captura de personas reales. Usa cartas sintéticas.
6. **Cada subagente edita solo sus archivos** (sección 6). Si necesita otro, se lo pide a A0.
7. **Informa solo lo que ejecutaste.** Pega la salida. Si algo no corrió, dilo.
8. **Cambia lo mínimo.** Los hallazgos ajenos van al informe final, no al código.
9. Código, comentarios y commits en español. Todo texto visible va en `es.ts` y `en.ts`.

**Paradas obligatorias 🛑**

- **Parada 1:** al terminar la Fase 0, con el plan y la línea base.
- **Parada 2:** si hay que cambiar un contrato, un anexo o el alcance.
- **Parada 3:** antes de cualquier push. Muestra las capturas en ese momento.

# 3. Contexto verificado

- `POST /api/transits` ya acepta `residence` y devuelve `daily_load` (`date`, `load`, `percentile`) y `current_transits` con `exact_passes`. **Ninguna pantalla los usa todavía.**
- El proxy `app/api/transits/route.ts` reenvía el cuerpo completo. No necesita cambios.
- La carga diaria usa Marte, Júpiter, Saturno, Urano, Neptuno y Plutón. No incluye Luna, Sol, Mercurio ni Venus. La pantalla lo dice.
- `residence` cambia las fechas locales y qué eclipses se ven. **No cambia la carta natal ni los contactos.** No prometas otra cosa.
- `lib/interpretation-engine.ts` tiene los 360 textos, pero son de plantilla ("es un clima activadora sobre tu identidad"). **No los uses en esta pantalla.** Usa el anexo B.
- `/api/transits` admite 5 solicitudes por minuto. Por eso la respuesta se guarda en el navegador.
- `useT()` reemplaza variables: `t("clave", { a: "…" })` cambia `{a}`.
- En las 60 cartas sintéticas salieron de 0 a 4 fechas. Cuatro cartas no tuvieron ninguna: **el estado sin fechas es normal, no un error.**

# 4. Qué se construye

## 4.1 Pantalla `/semestre/[id]`

`[id]` es la carta guardada en el navegador, igual que en `/transitos/[id]`. Si no existe, redirige a `/nueva`. El orden de la pantalla es fijo:

1. **Titular.** Según `topDates`:
   - Dos fechas: `Tus días más intensos: 27 de junio y 1 de septiembre`.
   - Una fecha: `Tu día más intenso: 27 de junio`.
   - Ninguna: `Un semestre parejo`.
2. **Bajada.** Si hay `calmUntil`: `Calma hasta el 24 de enero.` Si no: `Del 11 de junio al 9 de diciembre.` Sin fechas clave: `No hay cumbres claras en estos meses. Mira el tema de fondo.`
3. **Residencia.** `Vives en {lugar}` y el botón `Cambiar`. Si se supuso la ciudad natal: `Usamos tu ciudad de nacimiento, {lugar}` y el botón `¿Vives en otro lugar?`. Si no hay zona horaria: solo `¿Dónde vives?`.
4. **Fechas clave.** Hasta 4 tarjetas en orden cronológico: día, mes, consejo y ventana. Al tocar una se abren sus contactos y se marca su ventana en el cronograma. Al cargar queda abierta la primera de tono `roce`; si no hay, la primera.
   - Muestra hasta 4 contactos, los de mayor peso, en orden de fecha. Si hay más: `y 2 más en el cronograma`.
   - Si `contacts` viene vacío, muestra el `lead` sin fecha y con el texto `activo en esos días`.
5. **Tema de fondo.** Título y consejo de `backgroundCopy`, el contacto y sus fechas exactas. Si `background` es `null`, la sección no aparece.
6. **Carga y cronograma.** Filtros `Todo`, `Roce` y `Apoyo`; histograma diario; una fila por par. El botón `Ver todas las filas` muestra las que faltan.
   - En teléfono, el histograma pasa a 26 barras semanales y cada fila lleva su nombre arriba.
   - El filtro atenúa las barras de otro tono; no las borra.
7. **Pie.** `La carga suma los contactos de Marte a Plutón con tu carta. No incluye la Luna, el Sol, Mercurio ni Venus. Lectura simbólica para planificar, no un pronóstico.`

**Nombres de las áreas:** trabajo → Trabajo, dinero → Dinero, vinculos → Vínculos, hogar → Hogar, palabra → Acuerdos, energia → Energía, identidad → Identidad, ciclo → Ciclo largo.

**Color por tono, con las variables existentes:** `roce` → `--ember`, `apoyo` → `--accent`, `foco` → `--ink-3`. El color nunca es la única señal: el texto o un `aria-label` también dice el tono.

**Hora de nacimiento desconocida:** agrega `Sin tu hora de nacimiento no usamos Ascendente ni Medio Cielo.` No muestres filas de esos puntos.

**Sin Pro:** la misma pantalla con `previewSemester`. La solicitud pide siempre los 6 meses, y se recorta en el navegador, para que ninguna fecha cambie al pasar a Pro. Diferencias:

- Titular, según `topDates`: `Tus fechas clave del mes: 8 y 20 de enero`, `Tu fecha clave del mes: 8 de enero` o `Un mes sin fechas críticas`. Si las dos fechas caen en meses distintos: `28 de enero y 9 de febrero`.
- Bajada: la calma, si la hay. Si no, `Del 11 de junio al 10 de julio.`
- El eje del histograma y del cronograma cubre 30 días.
- Al final, si `hiddenDates` es mayor que 0: `Hay 3 fechas clave más en los próximos 6 meses.` (`Hay 1 fecha clave más…` en singular) y un enlace a `/pro`. Si es 0: `Los otros cinco meses van con el Mapa del Año.` y el mismo enlace. No reveles las fechas ocultas ni muestres datos falsos o borrosos.

**Estados:** cargando (esqueleto con `.lab-skeleton`, no una rueda), despertando el servidor (`postWithWakingRetry`), límite de solicitudes (429), error de red con `Reintentar` y sin fechas. Un error nunca deja la pantalla vacía.

**Entradas a la pantalla:** un botón `Tus próximos 6 meses` en `/carta/[id]` y un enlace en `/transitos/[id]`. No agregues elementos al menú principal. `/semestre` y `/acceso` llevan `noindex`.

## 4.2 Residencia

- Se guarda **por carta**: la persona puede consultar la de alguien que vive en otro país.
- El selector busca ciudad con `/api/places`, igual que `BirthDataForm`: 250 ms de espera, desde 2 letras. Se maneja con teclado (flechas, Enter, Escape) y con `role="combobox"`.
- Al elegir: guarda, cierra y vuelve a calcular.
- Explica el efecto en una línea: `Ajusta las fechas a tu hora local. No cambia tu carta.`

## 4.3 Acceso del dueño

- Variable `OWNER_ACCESS_KEY` (mínimo 32 caracteres). También exige `SESSION_SECRET` con 32 o más, porque sin él la sesión se firma con un valor de desarrollo que está publicado en el repo.
- `POST /api/auth/owner` recibe `{ "key": "…" }` en el cuerpo. **Nunca** en la URL ni en los registros.
  - Sin configurar → `404`. Clave mala → `401`, sin detalles. Clave buena → cookie de sesión con `customerId: "owner"`, `email: "owner@local"`, y `200`.
  - Límite en `middleware.ts`: 10 por hora.
- `GET /api/pro/entitlements`: si `isOwnerSession(session)`, responde un derecho vigente con `sku: "owner"`, `chart_id: null`, `fingerprint: null`, `window_start: null` y `window_end: null`.
- Página `/acceso`: un campo de contraseña y un botón. Sin enlaces hacia ella.
- Quitar la variable revoca el acceso de inmediato.
- Documenta la variable en `DEPLOY.md`. **No generes ni escribas una clave real.**

## 4.4 Arreglo menor del formulario

En `BirthDataForm.tsx`, activar `No sé mi hora` no se puede deshacer. Conviértelo en un interruptor: al desactivarlo, el campo vuelve a pedir la hora y `birth_time_known` vuelve a `true`.

# 5. Contratos

Las firmas exactas están en las importaciones del anexo A.

## 5.1 `frontend/lib/semester.ts` (A1)

```ts
type Tone = "roce" | "apoyo" | "foco";     // tenso | armonioso | neutro
interface Contact { date: string | null; transit: string; aspect: string; natal: string; tone: Tone; retrograde: boolean; score: number }
interface KeyDate { date: string; percentile: number; start: string; end: string; tone: Tone; lead: Contact | null; contacts: Contact[] }
interface Background { transit: string; aspect: string; natal: string; tone: Tone; start: string; end: string; exact: string[] }
interface RowBar { start: string; end: string; tone: Tone; exact: string[] }
interface SemesterRow { area: AreaId; transit: string; natal: string; score: number; bars: RowBar[] }
interface Week { start: string; percentile: number; keyDate: string | null }   // percentile = máximo de la semana
interface Semester { calmUntil: string | null; dates: KeyDate[]; topDates: string[]; background: Background | null; rows: SemesterRow[]; hiddenRows: number; weeks: Week[] }
interface SavedResidence extends Residence { label: string }

addDays(iso, n) · todayIn(tz, now?) · semesterWindow(today, days = 182) → { start_date, end_date }
buildSemester(data, maxRows = 14) → Semester
adviceFor(natal, tone, lang) · backgroundCopy(transit, tone, lang) · contactSentence(contact, lang)
resolveResidence(birth, saved) → { residence, assumed }
semesterRequest(chart, birth, residence, now?) → TransitRequest          // siempre 182 días
previewSemester(data, days = 30, maxRows = 14) → Semester & { hiddenDates: number }
```

Este módulo es puro: sin React, sin `localStorage` y sin red.

## 5.2 Regla de las fechas clave

Se calcula sobre `load`, no sobre `percentile`, que viene redondeado.

1. Un **candidato** es un máximo local. Si hay una meseta, usa su centro redondeado hacia abajo. El primer y el último día nunca son candidatos.
2. Su **prominencia** es la altura menos el mayor de los dos valles que lo rodean. Cada valle se busca hacia un lado, mientras la carga no supere la del candidato.
3. Descarta los que tengan prominencia menor al 10 % de la carga máxima del período, o percentil menor a 60.
4. Recorre de mayor a menor prominencia y acepta hasta 4, a 10 días o más entre sí.
5. La **ventana** son los días seguidos con carga de al menos el 90 % de la cumbre, con tope de 7 días por lado.
6. `topDates` son las dos de mayor percentil, en orden cronológico.

## 5.3 Regla del consejo

1. **Contactos válidos:** los 5 aspectos mayores hacia Sol a Plutón, Ascendente y MC. Fuera Nodo Norte, Quirón y aspectos menores.
2. Toma todas las pasadas exactas cuya fecha local cae en la ventana. Si `local_date` es `null`, usa la fecha UTC.
3. Si no hay ninguna, usa los contactos activos ese día, con `date: null`.
4. **Peso** = `score × (1 − días de distancia ÷ 10)`.
5. **Tono de la fecha:** el de mayor suma de pesos. En empate: roce, foco, apoyo.
6. **`lead`:** el de mayor peso en ese tono. Si su par (punto natal, tono) ya se usó en otra fecha, toma el siguiente; si no queda ninguno en ese tono, el siguiente de cualquier tono, y la fecha adopta su tono. Solo se repite si no hay alternativa. Las fechas se procesan de mayor a menor prominencia.

## 5.4 Calma, fondo y filas

- **`calmUntil`:** último día del tramo inicial con percentil menor a 25, si dura 14 días o más.
- **Fondo:** entre Saturno, Urano, Neptuno y Plutón con al menos una pasada exacta. Primero los que tocan un punto personal (Sol, Luna, Mercurio, Venus, Marte, Ascendente, MC); después, mayor `score`.
- **Filas:** una por par (transitante, punto natal). Con más de 14, primero las que aparecen en una fecha clave o en el fondo, luego las que no son `ciclo`, luego por `score`. Se muestran por área y, dentro de ella, por `score`.
- **Área por punto natal:** Saturno y MC → trabajo; Júpiter → dinero; Venus → vinculos; Luna → hogar; Mercurio → palabra; Marte → energia; Sol y Ascendente → identidad; Urano, Neptuno y Plutón → ciclo.

- **Vista sin Pro (`previewSemester`):** calcula el semestre completo y después recorta. Quedan las fechas hasta el día 30; `topDates` se recalcula con ellas; `hiddenDates` cuenta las demás; el fondo queda solo si ya empezó; las filas sin barras en esos días desaparecen, y las barras y sus días exactos se cortan en el día 30. `calmUntil` no se recorta.

## 5.5 `frontend/lib/storage.ts` (A2)

- `saveResidence(id, r)`, `loadResidence(id)`: clave `astro_residence_{id}`. Si los datos están rotos, `null`.
- `saveSemester(id, key, data)`, `loadSemester(id, key)`: clave `astro_semester_v1:{id}`, una por carta. `key` es `{ start_date, end_date, tz_name }`; si no coincide entera, `null`.
- `deleteChart` borra ambas. `pruneStorage` puede borrar el semestre, **nunca** la residencia.

## 5.6 `frontend/lib/auth/owner.ts` (A4)

`ownerAccessConfigured()`, `verifyOwnerKey(input)` e `isOwnerSession(session)`. La comparación es en tiempo constante, sobre el SHA-256 de ambos valores.

# 6. Equipo y propiedad de archivos

| Agente | Rama | Archivos |
|---|---|---|
| **A0** | `v1/ronda2-integracion` | Anexos, `lib/locales/es.ts`, `lib/locales/en.ts`, `docs/ronda2/INFORME.md`, `AGENTS.md` (solo la versión del stack: Next.js 16 y React 19) |
| **A1** Lógica | `v1/ronda2-a1` | `lib/semester.ts` |
| **A2** Residencia | `v1/ronda2-a2` | `lib/storage.ts`, `components/ResidencePicker.tsx`, `components/BirthDataForm.tsx` (solo 4.4) |
| **A3** Pantalla | `v1/ronda2-a3` | `app/semestre/**`, `components/semester/**`, `e2e/semestre.spec.ts`, el botón en `app/carta/[id]/page.tsx` y el enlace en `app/transitos/[id]/page.tsx` |
| **A4** Acceso | `v1/ronda2-a4` | `lib/auth/owner.ts`, `app/api/auth/owner/route.ts`, `app/acceso/**`, `app/api/pro/entitlements/route.ts`, `middleware.ts` (una línea), `DEPLOY.md` |
| **A5** Verificador | clon limpio | Ninguno. Solo informa |

Las rutas son relativas a `frontend/`, salvo `docs/`, `AGENTS.md` y `DEPLOY.md`.

**Orden:** Fase 0 (A0) → 🛑 → A1, A2 y A4 en paralelo → A0 integra → A3 → A0 integra → A5 → 🛑.

# 7. Paquetes de trabajo

### Fase 0 — A0

1. Comprueba que `origin/release/v1-comercial` es `b9aa427` y crea `v1/ronda2-integracion` desde ahí.
2. Ejecuta el extractor del anexo D. Deja las pruebas, los textos y la referencia en su sitio.
3. Corre la línea base de la sección 8. Confirma que las pruebas anteriores pasan y que las nuevas fallan por módulos inexistentes.
4. Crea esqueletos de `lib/semester.ts`, `lib/auth/owner.ts` y las cuatro funciones nuevas de `lib/storage.ts`: las firmas de la sección 5, con `throw new Error("pendiente")`. El archivo de pruebas importa los tres módulos, y sin esto ningún agente podría correr su bloque por separado, por ejemplo `npx vitest run lib/ronda2.aceptacion.test.ts -t "fechas clave"`.
5. Agrega a `es.ts` y `en.ts` las claves `semester.*`, `residence.*` y `owner.*` con los textos de la sección 4. Traduce al inglés con el mismo tono directo. `npm run check:i18n` debe pasar.
6. Presenta plan, línea base y riesgos. **🛑 Parada 1.**

### Bloque para A1 — Lógica

Implementa `lib/semester.ts` según 5.1 a 5.4, incluida la vista sin Pro. Importa `semester-corpus.json` tal cual. Terminas cuando pasan los bloques `ventana`, `fechas clave`, `contactos y consejo`, `tema de fondo y cronograma`, `vista sin Pro` y `textos` del anexo A.

### Bloque para A2 — Residencia

Implementa 5.5, el selector de 4.2 y el arreglo de 4.4. El selector recibe `value`, `onSelect` y `onCancel`, y no sabe nada de la pantalla. El bloque `residencia` también usa `lib/semester.ts`: A0 lo confirma al integrar.

### Bloque para A3 — Pantalla

1. Abre `docs/ronda2/referencia-seis-meses.html` a 1280 y 390 px, en ambos temas (`data-theme`). Es la referencia visual y de comportamiento, con una carta ficticia.
2. Replica su composición y jerarquía con React y las variables CSS del sitio. **No copies los números de color** ni agregues tarjetas, iconos, emojis, degradados o sombras que no estén ahí.
3. Las fechas se formatean desde el texto `YYYY-MM-DD` con `parseLocalDate`. `new Date("2027-06-13")` muestra el día anterior en Chile.
4. Todo control mide al menos 44 px. Se usa completo con teclado. Respeta `prefers-reduced-motion`.
5. `e2e/semestre.spec.ts`, en los dos proyectos (escritorio y teléfono). Simula `/api/transits`, `/api/places` y `/api/pro/entitlements` con `page.route`, y siembra una carta sintética en `localStorage`. Comprueba:
   - Con Pro: titular, fechas, y que la solicitud lleva `residence` y 182 días.
   - Cambiar la residencia envía una segunda solicitud con la zona nueva.
   - Tocar otra fecha abre sus contactos.
   - Sin Pro: la solicitud también pide 182 días, se ven solo las fechas de los primeros 30, aparece el conteo de las demás y el enlace a `/pro`, y ninguna fecha oculta está en el texto de la página.
   - Con Pro y sin fechas: aparece `Un semestre parejo`.
   - Error 500: aparece `Reintentar`.
   - No hay desborde horizontal ni errores de consola.

### Bloque para A4 — Acceso del dueño

Implementa 4.3 y 5.6. Prueba la ruta a mano con una clave inventada en `.env.local`, que ya está ignorado por git, y pega los cuatro casos: sin configurar, clave corta, clave mala y clave buena.

### Bloque para A5 — Verificador independiente

No viste el desarrollo. Desde un clon limpio de `v1/ronda2-integracion`:

1. Compara los SHA-256 de los anexos y ejecuta toda la sección 8.
2. Levanta backend y frontend reales. Crea 3 cartas sintéticas: una con hora desconocida, una en el hemisferio norte y una con residencia en otro continente. Compara 5 fechas de la pantalla con `exact_passes` de la API.
3. Captura la pantalla a 1280 y 390 px, en ambos temas, y ponla junto a la referencia. Lista las diferencias.
4. Con la misma carta, compara la vista sin Pro y la de Pro: las fechas de los primeros 30 días deben ser iguales. Busca fallas: carta borrada, `localStorage` lleno, doble clic en `Cambiar`, idioma inglés, percentil 100.
5. Corre `gitleaks` 8.24.3 (`gitleaks git .`), la versión que usa el CI, y revisa que ni la clave ni datos personales aparezcan en `git log -p`, en los registros ni en la URL.

# 8. Controles de calidad

Desde la raíz, con el entorno Python 3.11 de la Ronda 1 y `EPHE_PATH` definido:

```powershell
& $PY -m pytest backend\tests -q                 # 161, sin cambios
Push-Location frontend
npm ci; npm test; npm run typecheck; npm run lint; npm run check:i18n; npm run check:interp
npm audit --omit=dev --audit-level=high
npm run build
npx playwright install chromium; npx playwright test
Pop-Location
git diff --stat b9aa427 -- backend               # vacío
```

`npm test` debe terminar con 69 pruebas aprobadas: 39 de la base y 30 nuevas. Las que agregues tú se suman.

# 9. Fuera de alcance

Astrología china, numerología, profecciones, avisos por correo, cobro, textos legales, despliegue, cambios al motor y rediseño de otras pantallas.

# 10. Informe final

`docs/ronda2/INFORME.md`, en una página: qué cambió por agente, tabla antes y después, salida de la sección 8, diferencias con la referencia, hallazgos fuera de alcance y qué no se pudo verificar. Las capturas van en el chat, no en el repo.

# 11. Empieza ahora

Ejecuta la Fase 0 y detente en la parada 1.

=== FIN DEL PROMPT ===

---

# Anexo A — Pruebas de aceptación

<!-- archivo: frontend/lib/ronda2.aceptacion.test.ts sha256: f702697deac56f5c6c7beeb2ce33529ae8ac5c7c138a4f0985c6b5f712e0fd8f -->
````ts
/** SPEC-004 · Pruebas de aceptación de la Ronda 2. No modificar. */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { BirthData, ChartResponse, TransitEvent, TransitResponse } from "@/lib/types";
import {
  addDays, adviceFor, backgroundCopy, buildSemester, contactSentence, previewSemester, resolveResidence,
  semesterRequest, semesterWindow, todayIn,
} from "@/lib/semester";
import { deleteChart, loadResidence, loadSemester, saveResidence, saveSemester } from "@/lib/storage";
import { isOwnerSession, ownerAccessConfigured, verifyOwnerKey } from "@/lib/auth/owner";

const START = "2027-01-04";
const POINTS = ["Sol", "Luna", "Mercurio", "Venus", "Marte", "Júpiter", "Saturno", "Urano", "Neptuno", "Plutón", "Ascendente", "MC"];
const TONES = ["roce", "apoyo", "foco"] as const;

/** Carga sintética: base + campanas triangulares {centro, alto, ancho}. */
function loads(bumps: { at: number; h: number; w: number }[], base = 20, n = 182) {
  return Array.from({ length: n }, (_, i) => {
    const load = base + bumps.reduce((s, b) => s + Math.max(0, b.h * (1 - Math.abs(i - b.at) / b.w)), 0);
    return { date: addDays(START, i), load: Number(load.toFixed(4)), percentile: Number(Math.min(99.9, load).toFixed(1)) };
  });
}
function ev(tp: string, asp: string, np: string, day: number | number[], score: number, extra: Partial<TransitEvent> = {}): TransitEvent {
  const list = Array.isArray(day) ? day : [day];
  const nature = ["Cuadratura", "Oposición"].includes(asp) ? "tenso" : ["Trígono", "Sextil"].includes(asp) ? "armonioso" : "neutro";
  return {
    transit_planet: tp, transit_longitude: 0, transit_sign: "Aries", natal_planet: np, natal_longitude: 0, aspect_name: asp, orb: 0, applying: true,
    exact_date: list.length ? `${addDays(START, list[0])}T12:00:00Z` : null,
    exact_passes: list.map((d) => ({ utc: `${addDays(START, d)}T12:00:00Z`, local_date: addDays(START, d), retrograde: false })),
    enters_orb: addDays(START, Math.max(0, (list[0] ?? 20) - 6)), leaves_orb: addDays(START, (list.at(-1) ?? 20) + 6),
    nature, importance: "alta", score, ...extra,
  };
}
const build = (daily_load: ReturnType<typeof loads>, current_transits: TransitEvent[] = []) =>
  buildSemester({ daily_load, current_transits } as unknown as TransitResponse);
const day = (i: number) => addDays(START, i);

describe("ventana", () => {
  it("usa el día de la residencia, no el de UTC", () => {
    const now = new Date("2026-12-24T02:30:00Z");
    expect(todayIn("America/Santiago", now)).toBe("2026-12-23");
    expect(todayIn("Asia/Tokyo", now)).toBe("2026-12-24");
  });
  it("cubre 26 semanas exactas", () => {
    expect(semesterWindow("2026-12-23")).toEqual({ start_date: "2026-12-23", end_date: "2027-06-22" });
    const s = build(loads([]));
    expect(s.weeks).toHaveLength(26);
    expect(s.weeks[1].start).toBe(day(7));
  });
});

describe("fechas clave", () => {
  it("elige cumbres reales, en orden, y descarta ondas menores y bordes", () => {
    const s = build(loads([{ at: 47, h: 45, w: 12 }, { at: 90, h: 3, w: 6 }, { at: 120, h: 70, w: 12 }, { at: 150, h: 60, w: 10 }, { at: 181, h: 75, w: 9 }]));
    expect(s.dates.map((d) => d.date)).toEqual([day(47), day(120), day(150)]);
    expect(s.topDates).toEqual([day(120), day(150)]);
    expect(s.weeks.filter((w) => w.keyDate).map((w) => w.keyDate)).toEqual([day(47), day(120), day(150)]);
  });
  it("descarta una onda menor aunque ocurra en una zona alta", () => {
    const s = build(loads([{ at: 60, h: 25, w: 12 }, { at: 120, h: 4, w: 6 }], 65));
    expect(s.dates.map((d) => d.date)).toEqual([day(60)]);
  });
  it("entrega como máximo cuatro", () => {
    const s = build(loads([15, 45, 75, 105, 135, 165].map((at, i) => ({ at, h: 45 + i * 5, w: 10 }))));
    expect(s.dates.map((d) => d.date)).toEqual([75, 105, 135, 165].map(day));
  });
  it("no pone dos fechas a menos de 10 días", () => {
    const s = build(loads([{ at: 60, h: 70, w: 5 }, { at: 68, h: 60, w: 4 }]));
    expect(s.dates.map((d) => d.date)).toEqual([day(60)]);
  });
  it("ignora cumbres que no llegan al percentil 60", () => {
    expect(build(loads([{ at: 60, h: 35, w: 10 }])).dates).toEqual([]);
  });
  it("delimita la ventana al 90 % de la cumbre, con tope de 7 días por lado", () => {
    const sharp = build(loads([{ at: 60, h: 80, w: 20 }])).dates[0];
    expect([sharp.start, sharp.end]).toEqual([day(58), day(62)]);
    const wide = build(loads([{ at: 90, h: 60, w: 85 }])).dates[0];
    expect([wide.start, wide.end]).toEqual([day(83), day(97)]);
  });
  it("semestre parejo o respuesta vacía: sin fechas y sin fallar", () => {
    expect(build(loads([])).dates).toEqual([]);
    const s = build([]);
    expect(s).toMatchObject({ dates: [], topDates: [], background: null, rows: [], weeks: [], calmUntil: null, hiddenRows: 0 });
  });
  it("informa la calma inicial solo si dura 14 días o más", () => {
    expect(build(loads([{ at: 60, h: 60, w: 20 }])).calmUntil).toBe(day(41));
    expect(build(loads([{ at: 20, h: 60, w: 12 }])).calmUntil).toBeNull();
  });
});

describe("contactos y consejo", () => {
  const peak = [{ at: 60, h: 70, w: 30 }];
  it("el consejo sale del contacto más fuerte y cercano al día", () => {
    const d = build(loads(peak), [ev("Marte", "Oposición", "Júpiter", 63, 8.7), ev("Marte", "Cuadratura", "Sol", 60, 7.2), ev("Marte", "Sextil", "Venus", 61, 3)]).dates[0];
    expect(d.tone).toBe("roce");
    expect(d.lead?.natal).toBe("Sol");
    expect(d.contacts.map((c) => c.natal)).toEqual(["Sol", "Venus", "Júpiter"]);
  });
  it("cuenta todas las pasadas exactas, no solo la primera", () => {
    const d = build(loads(peak), [ev("Marte", "Trígono", "Luna", [20, 60, 100], 5)]).dates[0];
    expect(d.contacts.map((c) => c.date)).toEqual([day(60)]);
  });
  it("sin contacto exacto en la ventana usa el activo más fuerte, sin inventar fecha", () => {
    const d = build(loads(peak), [ev("Saturno", "Cuadratura", "Luna", [], 9, { enters_orb: day(10), leaves_orb: day(120) })]).dates[0];
    expect(d.contacts).toEqual([]);
    expect(d.lead).toMatchObject({ natal: "Luna", tone: "roce", date: null });
  });
  it("no repite consejo entre fechas si hay alternativa", () => {
    const s = build(loads([{ at: 50, h: 60, w: 15 }, { at: 120, h: 70, w: 15 }]), [
      ev("Marte", "Trígono", "Ascendente", [50, 120], 9), ev("Marte", "Trígono", "Neptuno", 51, 6),
    ]);
    expect(s.dates.map((d) => d.lead?.natal)).toEqual(["Neptuno", "Ascendente"]);
  });
  it("ignora aspectos menores, Nodo Norte y Quirón", () => {
    const s = build(loads(peak), [ev("Marte", "Quincuncio", "Sol", 60, 20), ev("Marte", "Cuadratura", "Nodo Norte", 60, 20), ev("Marte", "Cuadratura", "Quirón", 60, 20)]);
    expect(s.dates[0].contacts).toEqual([]);
    expect(s.rows).toEqual([]);
  });
});

describe("tema de fondo y cronograma", () => {
  it("prefiere un planeta lento exacto sobre un punto personal", () => {
    const s = build(loads([]), [
      ev("Neptuno", "Cuadratura", "Neptuno", 80, 14), ev("Plutón", "Cuadratura", "Sol", [], 13), ev("Neptuno", "Cuadratura", "Ascendente", 90, 12), ev("Júpiter", "Trígono", "Sol", 90, 15),
    ]);
    expect(s.background).toMatchObject({ transit: "Neptuno", natal: "Ascendente", tone: "roce", exact: [day(90)] });
  });
  it("una fila por par, con todas sus barras", () => {
    const s = build(loads([]), [ev("Marte", "Cuadratura", "Sol", 100, 5), ev("Marte", "Trígono", "Sol", 30, 7)]);
    expect(s.rows).toHaveLength(1);
    expect(s.rows[0]).toMatchObject({ area: "identidad", score: 7 });
    expect(s.rows[0].bars.map((b) => b.tone)).toEqual(["apoyo", "roce"]);
  });
  it("muestra 14 filas, nunca oculta las de una fecha clave y cuenta el resto", () => {
    const many = POINTS.flatMap((n) => [ev("Saturno", "Trígono", n, 150, 10), ev("Plutón", "Trígono", n, 150, 11)]);
    const s = build(loads([{ at: 60, h: 70, w: 15 }]), [...many, ev("Marte", "Cuadratura", "Mercurio", 60, 1)]);
    expect(s.rows).toHaveLength(14);
    expect(s.hiddenRows).toBe(11);
    expect(s.rows.some((r) => r.transit === "Marte" && r.natal === "Mercurio")).toBe(true);
    const order = ["trabajo", "dinero", "vinculos", "hogar", "palabra", "energia", "identidad", "ciclo"];
    const idx = s.rows.map((r) => order.indexOf(r.area));
    expect(idx).toEqual([...idx].sort((a, b) => a - b));
  });
});

describe("vista sin Pro", () => {
  const input = (daily_load: ReturnType<typeof loads>, current_transits: TransitEvent[] = []) => ({ daily_load, current_transits }) as unknown as TransitResponse;

  it("muestra las fechas de los próximos 30 días y cuenta las demás", () => {
    const data = input(loads([{ at: 15, h: 60, w: 9 }, { at: 100, h: 70, w: 12 }, { at: 150, h: 65, w: 12 }]));
    const p = previewSemester(data);
    expect(p.dates).toEqual(buildSemester(data).dates.slice(0, 1));
    expect(p.dates.map((d) => d.date)).toEqual([day(15)]);
    expect(p.topDates).toEqual([day(15)]);
    expect(p.hiddenDates).toBe(2);
    expect(p.weeks).toHaveLength(5);
  });
  it("no inventa una fecha que desaparecería al ver los 6 meses", () => {
    const daily = loads([{ at: 15, h: 9, w: 6 }, { at: 100, h: 60, w: 12 }], 62);
    expect(build(daily.slice(0, 30)).dates.map((d) => d.date)).toEqual([day(15)]);
    const p = previewSemester(input(daily));
    expect(p.dates).toEqual([]);
    expect(p.hiddenDates).toBe(1);
  });
  it("recorta el cronograma y el fondo al día 30", () => {
    const p = previewSemester(input(loads([]), [
      ev("Marte", "Cuadratura", "Sol", [10, 60], 5, { enters_orb: day(4), leaves_orb: day(70) }), ev("Marte", "Trígono", "Luna", 90, 9),
      ev("Neptuno", "Cuadratura", "MC", 120, 12, { enters_orb: day(80), leaves_orb: day(160) }),
    ]));
    expect(p.rows).toEqual([{ area: "identidad", transit: "Marte", natal: "Sol", score: 5, bars: [{ start: day(4), end: day(29), tone: "roce", exact: [day(10)] }] }]);
    expect(p.background).toBeNull();
    expect(p.hiddenRows).toBe(0);
  });
});

describe("textos", () => {
  it.each(["es", "en"] as const)("%s: 48 consejos completos, distintos y cortos", (lang) => {
    const a = POINTS.flatMap((p) => TONES.map((t) => adviceFor(p, t, lang)?.consejo));
    const b = ["Saturno", "Urano", "Neptuno", "Plutón"].flatMap((p) => TONES.map((t) => backgroundCopy(p, t, lang)?.consejo));
    const all = [...a, ...b];
    expect(all.every((x) => typeof x === "string" && x.length > 5 && x.length <= 42)).toBe(true);
    expect(new Set(all).size).toBe(48);
  });
  it("arma la frase del contacto en ambos idiomas", () => {
    const c = { transit: "Marte", aspect: "Cuadratura", natal: "MC" };
    expect(contactSentence(c, "es")).toBe("Marte en cuadratura a tu Medio Cielo");
    expect(contactSentence(c, "en")).toBe("Mars square your Midheaven");
  });
});

describe("residencia", () => {
  const birth = { name: "Prueba", birth_date: "2000-01-01", birth_time: "12:00", latitude: 10, longitude: 20, timezone_offset: 1, tz_name: "Europe/Madrid", city: "Ciudad natal", birth_time_known: true } as BirthData;
  const chart = { planets: [{ name: "Sol", longitude: 280 }], ascendant: { longitude: 15 }, midheaven: { longitude: 285 } } as unknown as ChartResponse;
  const home = { latitude: 35.68, longitude: 139.69, tz_name: "Asia/Tokyo", label: "Tokio, Japón" };
  const now = new Date("2026-12-23T20:00:00Z");

  beforeEach(() => {
    const store: Record<string, string> = {};
    const def = (k: string, value: unknown) => Object.defineProperty(store, k, { value, enumerable: false });
    def("getItem", (k: string) => (Object.prototype.propertyIsEnumerable.call(store, k) ? store[k] : null));
    def("setItem", (k: string, v: string) => { store[k] = String(v); });
    def("removeItem", (k: string) => { delete store[k]; });
    (globalThis as Record<string, unknown>).localStorage = store;
  });
  afterEach(() => { delete (globalThis as Record<string, unknown>).localStorage; });

  it("viaja al motor junto con los ángulos y fija la fecha de hoy", () => {
    const body = semesterRequest(chart, birth, home, now);
    expect(body.residence).toEqual({ latitude: 35.68, longitude: 139.69, tz_name: "Asia/Tokyo" });
    expect([body.start_date, body.end_date]).toEqual(["2026-12-24", "2027-06-23"]);
    expect(body.natal_planets.map((p) => p.name)).toEqual(["Sol", "Ascendente", "MC"]);
  });
  it("si falta, supone la ciudad natal y lo declara", () => {
    expect(resolveResidence(birth, null)).toMatchObject({ assumed: true, residence: { tz_name: "Europe/Madrid", label: "Ciudad natal" } });
    expect(resolveResidence(birth, home)).toEqual({ assumed: false, residence: home });
    expect(resolveResidence({ ...birth, tz_name: undefined }, null)).toEqual({ assumed: true, residence: null });
  });
  it("se guarda por carta, tolera datos rotos y se borra con la carta", () => {
    const key = { start_date: "2026-12-23", end_date: "2027-06-22", tz_name: "Asia/Tokyo" };
    const data = { daily_load: [], current_transits: [], timeline: [], exact_aspects_calendar: [] } as unknown as TransitResponse;
    saveResidence("a", home); saveResidence("b", { ...home, label: "Otra" }); saveSemester("a", key, data);
    expect(loadResidence("a")).toEqual(home);
    expect(loadSemester("a", key)).toEqual(data);
    expect(loadSemester("a", { ...key, tz_name: "America/Santiago" })).toBeNull();
    expect(loadSemester("a", { ...key, start_date: "2026-12-24" })).toBeNull();
    deleteChart("a");
    expect(loadResidence("a")).toBeNull();
    expect(loadSemester("a", key)).toBeNull();
    expect(loadResidence("b")?.label).toBe("Otra");
    localStorage.setItem("astro_residence_c", "{roto");
    expect(loadResidence("c")).toBeNull();
  });
});

describe("acceso del dueño", () => {
  const CLAVE = "a".repeat(40);
  beforeEach(() => { process.env.SESSION_SECRET = "b".repeat(40); });
  afterEach(() => { delete process.env.OWNER_ACCESS_KEY; delete process.env.SESSION_SECRET; });
  it("está apagado sin clave o con una clave corta", () => {
    expect(ownerAccessConfigured()).toBe(false);
    expect(verifyOwnerKey("")).toBe(false);
    process.env.OWNER_ACCESS_KEY = "corta";
    expect(ownerAccessConfigured()).toBe(false);
    expect(verifyOwnerKey("corta")).toBe(false);
  });
  it("está apagado si falta SESSION_SECRET, para que nadie falsifique la sesión", () => {
    process.env.OWNER_ACCESS_KEY = CLAVE;
    delete process.env.SESSION_SECRET;
    expect(ownerAccessConfigured()).toBe(false);
    expect(verifyOwnerKey(CLAVE)).toBe(false);
    expect(isOwnerSession({ customerId: "owner" })).toBe(false);
  });
  it("acepta solo la clave exacta y se revoca al quitarla", () => {
    process.env.OWNER_ACCESS_KEY = CLAVE;
    expect(verifyOwnerKey(CLAVE)).toBe(true);
    expect(verifyOwnerKey(CLAVE + "x")).toBe(false);
    expect(verifyOwnerKey(undefined)).toBe(false);
    expect(isOwnerSession({ customerId: "owner" })).toBe(true);
    expect(isOwnerSession({ customerId: "cus_1" })).toBe(false);
    expect(isOwnerSession(null)).toBe(false);
    delete process.env.OWNER_ACCESS_KEY;
    expect(isOwnerSession({ customerId: "owner" })).toBe(false);
  });
});
````

# Anexo B — Textos de consejo (es y en)

<!-- archivo: frontend/lib/semester-corpus.json sha256: 3eba4049d1103ff7f4c923db8ce423f8df51692f00154b0e301709085ee804bc -->
````json
{
 "version": 1,
 "contactos": {
  "Sol": {
   "roce": {
    "es": {
     "efecto": "choque de voluntades",
     "consejo": "No fuerces la discusión"
    },
    "en": {
     "efecto": "a clash of wills",
     "consejo": "Don't force the argument"
    }
   },
   "apoyo": {
    "es": {
     "efecto": "más confianza y visibilidad",
     "consejo": "Muéstrate y pide lo que necesitas"
    },
    "en": {
     "efecto": "more confidence and visibility",
     "consejo": "Step forward and ask for what you need"
    }
   },
   "foco": {
    "es": {
     "efecto": "todo pasa por ti",
     "consejo": "Elige una sola prioridad"
    },
    "en": {
     "efecto": "everything runs through you",
     "consejo": "Choose a single priority"
    }
   }
  },
  "Luna": {
   "roce": {
    "es": {
     "efecto": "ánimo revuelto y tensión en casa",
     "consejo": "Baja el ritmo en casa"
    },
    "en": {
     "efecto": "unsettled mood and tension at home",
     "consejo": "Slow things down at home"
    }
   },
   "apoyo": {
    "es": {
     "efecto": "calma y buen ambiente en casa",
     "consejo": "Resuelve los pendientes de la casa"
    },
    "en": {
     "efecto": "calm and a good mood at home",
     "consejo": "Sort out what is pending at home"
    }
   },
   "foco": {
    "es": {
     "efecto": "emociones a flor de piel",
     "consejo": "Escucha antes de reaccionar"
    },
    "en": {
     "efecto": "feelings close to the surface",
     "consejo": "Listen before you react"
    }
   }
  },
  "Mercurio": {
   "roce": {
    "es": {
     "efecto": "malentendidos y respuestas apuradas",
     "consejo": "Confirma por escrito"
    },
    "en": {
     "efecto": "misunderstandings and rushed replies",
     "consejo": "Confirm it in writing"
    }
   },
   "apoyo": {
    "es": {
     "efecto": "ideas claras y buenas conversaciones",
     "consejo": "Ten la conversación pendiente"
    },
    "en": {
     "efecto": "clear ideas and good conversations",
     "consejo": "Have the conversation you've put off"
    }
   },
   "foco": {
    "es": {
     "efecto": "muchos mensajes y trámites",
     "consejo": "Ordena tus papeles y pendientes"
    },
    "en": {
     "efecto": "plenty of messages and paperwork",
     "consejo": "Put your papers and to-dos in order"
    }
   }
  },
  "Venus": {
   "roce": {
    "es": {
     "efecto": "roces con tu gente cercana",
     "consejo": "Cuida el tono con los tuyos"
    },
    "en": {
     "efecto": "friction with people close to you",
     "consejo": "Mind your tone with your people"
    }
   },
   "apoyo": {
    "es": {
     "efecto": "cercanía y buenos acuerdos",
     "consejo": "Acércate a quien te importa"
    },
    "en": {
     "efecto": "closeness and good agreements",
     "consejo": "Reach out to someone who matters"
    }
   },
   "foco": {
    "es": {
     "efecto": "los vínculos piden atención",
     "consejo": "Dedica tiempo a una relación"
    },
    "en": {
     "efecto": "relationships ask for attention",
     "consejo": "Make time for one relationship"
    }
   }
  },
  "Marte": {
   "roce": {
    "es": {
     "efecto": "impaciencia y choques",
     "consejo": "Espera un día antes de responder"
    },
    "en": {
     "efecto": "impatience and clashes",
     "consejo": "Wait a day before you reply"
    }
   },
   "apoyo": {
    "es": {
     "efecto": "energía para avanzar",
     "consejo": "Buen momento para partir algo"
    },
    "en": {
     "efecto": "energy to move ahead",
     "consejo": "A good time to start something"
    }
   },
   "foco": {
    "es": {
     "efecto": "mucha energía y poca paciencia",
     "consejo": "Pon la energía en una sola tarea"
    },
    "en": {
     "efecto": "lots of energy, little patience",
     "consejo": "Put your energy into one task"
    }
   }
  },
  "Júpiter": {
   "roce": {
    "es": {
     "efecto": "ganas de exagerar",
     "consejo": "No gastes ni prometas de más"
    },
    "en": {
     "efecto": "an urge to overdo it",
     "consejo": "Don't overspend or overpromise"
    }
   },
   "apoyo": {
    "es": {
     "efecto": "puertas que se abren",
     "consejo": "Pide, postula o negocia"
    },
    "en": {
     "efecto": "doors that open",
     "consejo": "Ask, apply or negotiate"
    }
   },
   "foco": {
    "es": {
     "efecto": "ganas de crecer",
     "consejo": "Revisa tus números antes de crecer"
    },
    "en": {
     "efecto": "an urge to grow",
     "consejo": "Check your numbers before you grow"
    }
   }
  },
  "Saturno": {
   "roce": {
    "es": {
     "efecto": "trabas y más carga de trabajo",
     "consejo": "Deja holgura en los plazos"
    },
    "en": {
     "efecto": "obstacles and a heavier workload",
     "consejo": "Leave slack in your deadlines"
    }
   },
   "apoyo": {
    "es": {
     "efecto": "orden y constancia",
     "consejo": "Cierra lo que está a medias"
    },
    "en": {
     "efecto": "order and steady progress",
     "consejo": "Finish what is half done"
    }
   },
   "foco": {
    "es": {
     "efecto": "más responsabilidad",
     "consejo": "Toma solo lo que puedas cumplir"
    },
    "en": {
     "efecto": "more responsibility",
     "consejo": "Take on only what you can deliver"
    }
   }
  },
  "Urano": {
   "roce": {
    "es": {
     "efecto": "cambios que no pediste",
     "consejo": "Ten listo un plan B"
    },
    "en": {
     "efecto": "changes you didn't ask for",
     "consejo": "Have a plan B ready"
    }
   },
   "apoyo": {
    "es": {
     "efecto": "novedades que ayudan",
     "consejo": "Prueba algo distinto"
    },
    "en": {
     "efecto": "news that helps",
     "consejo": "Try something different"
    }
   },
   "foco": {
    "es": {
     "efecto": "ganas de romper la rutina",
     "consejo": "Cambia una cosa, no todas"
    },
    "en": {
     "efecto": "an urge to break the routine",
     "consejo": "Change one thing, not everything"
    }
   }
  },
  "Neptuno": {
   "roce": {
    "es": {
     "efecto": "poca claridad",
     "consejo": "Aclara las dudas antes de comprometerte"
    },
    "en": {
     "efecto": "little clarity",
     "consejo": "Clear up doubts before you commit"
    }
   },
   "apoyo": {
    "es": {
     "efecto": "intuición y creatividad",
     "consejo": "Deja espacio para crear"
    },
    "en": {
     "efecto": "intuition and creativity",
     "consejo": "Leave room to create"
    }
   },
   "foco": {
    "es": {
     "efecto": "límites borrosos",
     "consejo": "Pide una segunda opinión"
    },
    "en": {
     "efecto": "blurred limits",
     "consejo": "Ask for a second opinion"
    }
   }
  },
  "Plutón": {
   "roce": {
    "es": {
     "efecto": "luchas de poder",
     "consejo": "Evita medir fuerzas"
    },
    "en": {
     "efecto": "power struggles",
     "consejo": "Avoid a test of strength"
    }
   },
   "apoyo": {
    "es": {
     "efecto": "capacidad de rehacer las cosas",
     "consejo": "Suelta lo que ya no sirve"
    },
    "en": {
     "efecto": "the ability to rebuild things",
     "consejo": "Let go of what no longer works"
    }
   },
   "foco": {
    "es": {
     "efecto": "un cambio profundo en marcha",
     "consejo": "Avanza por etapas"
    },
    "en": {
     "efecto": "a deep change under way",
     "consejo": "Move in stages"
    }
   }
  },
  "Ascendente": {
   "roce": {
    "es": {
     "efecto": "roces en el trato con otros",
     "consejo": "Explica tus límites con calma"
    },
    "en": {
     "efecto": "friction in how you deal with others",
     "consejo": "Explain your limits calmly"
    }
   },
   "apoyo": {
    "es": {
     "efecto": "buena llegada con los demás",
     "consejo": "Preséntate y conoce gente"
    },
    "en": {
     "efecto": "an easy rapport with others",
     "consejo": "Introduce yourself and meet people"
    }
   },
   "foco": {
    "es": {
     "efecto": "una etapa nueva en cómo te presentas",
     "consejo": "Decide cómo quieres mostrarte"
    },
    "en": {
     "efecto": "a new stage in how you come across",
     "consejo": "Decide how you want to come across"
    }
   }
  },
  "MC": {
   "roce": {
    "es": {
     "efecto": "presión por tus metas",
     "consejo": "Acuerda expectativas en el trabajo"
    },
    "en": {
     "efecto": "pressure over your goals",
     "consejo": "Agree on expectations at work"
    }
   },
   "apoyo": {
    "es": {
     "efecto": "reconocimiento en el trabajo",
     "consejo": "Muestra tus resultados"
    },
    "en": {
     "efecto": "recognition at work",
     "consejo": "Show your results"
    }
   },
   "foco": {
    "es": {
     "efecto": "tu carrera queda a la vista",
     "consejo": "Define tu próximo paso profesional"
    },
    "en": {
     "efecto": "your career is on display",
     "consejo": "Define your next career step"
    }
   }
  }
 },
 "fondo": {
  "Saturno": {
   "roce": {
    "es": {
     "titulo": "Meses de exigencia",
     "consejo": "Prioriza y pide ayuda a tiempo"
    },
    "en": {
     "titulo": "Demanding months",
     "consejo": "Prioritise and ask for help early"
    }
   },
   "apoyo": {
    "es": {
     "titulo": "Meses para construir",
     "consejo": "Avanza un poco cada semana"
    },
    "en": {
     "titulo": "Months to build",
     "consejo": "Make a little progress every week"
    }
   },
   "foco": {
    "es": {
     "titulo": "Meses para tomar una decisión seria",
     "consejo": "Define qué vas a sostener"
    },
    "en": {
     "titulo": "Months to make a serious decision",
     "consejo": "Decide what you will stand by"
    }
   }
  },
  "Urano": {
   "roce": {
    "es": {
     "titulo": "Meses de cambios bruscos",
     "consejo": "Mantén margen para improvisar"
    },
    "en": {
     "titulo": "Months of sudden change",
     "consejo": "Keep some room to improvise"
    }
   },
   "apoyo": {
    "es": {
     "titulo": "Meses para renovar",
     "consejo": "Haz el cambio que venías pensando"
    },
    "en": {
     "titulo": "Months to renew",
     "consejo": "Make the change you've been considering"
    }
   },
   "foco": {
    "es": {
     "titulo": "Meses de quiebre con lo conocido",
     "consejo": "Prueba en pequeño antes de saltar"
    },
    "en": {
     "titulo": "Months of breaking with the familiar",
     "consejo": "Test small before you leap"
    }
   }
  },
  "Neptuno": {
   "roce": {
    "es": {
     "titulo": "Meses de poca claridad",
     "consejo": "Deja lo importante por escrito"
    },
    "en": {
     "titulo": "Months of little clarity",
     "consejo": "Put what matters in writing"
    }
   },
   "apoyo": {
    "es": {
     "titulo": "Meses de inspiración",
     "consejo": "Dale tiempo a un proyecto creativo"
    },
    "en": {
     "titulo": "Months of inspiration",
     "consejo": "Give time to a creative project"
    }
   },
   "foco": {
    "es": {
     "titulo": "Meses de búsqueda",
     "consejo": "No apures las definiciones"
    },
    "en": {
     "titulo": "Months of searching",
     "consejo": "Don't rush to define things"
    }
   }
  },
  "Plutón": {
   "roce": {
    "es": {
     "titulo": "Meses de presión de fondo",
     "consejo": "Elige bien qué batallas dar"
    },
    "en": {
     "titulo": "Months of underlying pressure",
     "consejo": "Choose your battles well"
    }
   },
   "apoyo": {
    "es": {
     "titulo": "Meses para rehacer algo de raíz",
     "consejo": "Ordena de una vez lo pendiente"
    },
    "en": {
     "titulo": "Months to rebuild from the root",
     "consejo": "Settle what has been pending for good"
    }
   },
   "foco": {
    "es": {
     "titulo": "Meses de cambio profundo",
     "consejo": "Date tiempo para adaptarte"
    },
    "en": {
     "titulo": "Months of deep change",
     "consejo": "Give yourself time to adapt"
    }
   }
  }
 }
}
````

# Anexo C — Referencia visual (carta ficticia)

<!-- archivo: docs/ronda2/referencia-seis-meses.html sha256: 67e31626a87398279622aa7e0480603acbdce843d77023a7063d13e6a0c82fbe -->
````html
<!DOCTYPE html>
<html lang="es" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Referencia visual: tus próximos 6 meses (carta ficticia)</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400..600&family=IBM+Plex+Sans:wght@400;500;600&display=swap">
<style>
/* Mismos valores que app/globals.css. En el sitio usa las variables existentes, no copies estos números. */
:root{--bg:oklch(0.145 0.022 252);--sel:oklch(0.235 0.03 252);--track:oklch(0.195 0.026 252);--ink:oklch(0.94 0.018 96);--ink-2:oklch(0.78 0.02 250);--line:oklch(0.38 0.022 252);--line-strong:oklch(0.50 0.03 220);--accent:oklch(0.82 0.07 198);--ember:oklch(0.76 0.11 52);--foco:oklch(0.72 0.018 250)}
[data-theme=light]{--bg:oklch(0.965 0.012 96);--sel:oklch(0.995 0.006 96);--track:oklch(0.92 0.012 96);--ink:oklch(0.20 0.028 252);--ink-2:oklch(0.36 0.024 252);--line:oklch(0.82 0.014 250);--line-strong:oklch(0.62 0.02 230);--accent:oklch(0.38 0.07 230);--ember:oklch(0.42 0.12 48);--foco:oklch(0.42 0.022 252)}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:400 16px/1.4 "IBM Plex Sans",system-ui,sans-serif}
main{max-width:1280px;margin:auto;padding:30px 32px 24px}h1,.num strong{font-family:Fraunces,Georgia,serif;font-weight:400;font-variant-numeric:lining-nums}
h1{margin:0;font-size:clamp(31px,3.5vw,46px);line-height:1.1;letter-spacing:-.02em;text-wrap:balance}h2{font-size:17px;font-weight:600;margin:0}ul{list-style:none;margin:0;padding:0}em{font-style:normal;color:var(--ink-2)}button{font:inherit;color:inherit;cursor:pointer}button:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
.sub{margin:10px 0 0;font-size:18px;color:var(--ink-2)}.home{display:flex;align-items:center;gap:14px;margin:14px 0 24px;font-size:15px}.pill{min-height:44px;padding:0 16px;border:1px solid var(--line);border-radius:999px;background:none}.pill[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.grid{display:grid;grid-template-columns:minmax(0,390px) minmax(0,1fr);gap:28px 32px;align-items:start}.cards{display:flex;flex-direction:column;gap:10px}.cards>li{border:1px solid transparent;border-radius:11px 15px 13px 10px}.cards>li:has([aria-expanded=true]){background:var(--sel);border-color:var(--line-strong)}
.card{width:100%;display:grid;grid-template-columns:92px minmax(0,1fr);gap:16px;padding:14px 18px;border:0;background:none;text-align:left}.num,.txt{display:flex;flex-direction:column}.num strong{font-size:66px;line-height:.92;letter-spacing:-.03em}.num small{font-size:16px;color:var(--ink-2)}.txt{gap:5px;padding-top:5px}.txt strong{font-weight:600;font-size:19px;line-height:1.25}.txt small{font-size:15px;color:var(--ink-2)}
.contacts{display:none;padding:0 18px 16px 126px}.card[aria-expanded=true]+.contacts{display:grid;gap:7px}.contacts li{display:grid;grid-template-columns:48px minmax(0,1fr);font-size:14px}.contacts b{font-weight:600}.roce{color:var(--ember)}.apoyo{color:var(--accent)}.foco{color:var(--foco)}
.bg{padding:14px 18px 4px;display:flex;flex-direction:column;gap:5px;font-size:15px}.bg strong{font-size:19px;font-weight:600}
.bar-top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px 20px;margin-bottom:14px}.filters{display:flex;gap:8px}.hint{font-size:14px;color:var(--ink-2)}
.chart{position:relative}.under{position:absolute;inset:0 0 0 210px;pointer-events:none}.under i{position:absolute;top:104px;bottom:0;width:1px;background:var(--line);opacity:.6}.under .band{top:0;width:auto;background:var(--sel);opacity:1}
.load{position:relative;display:grid;grid-template-columns:210px minmax(0,1fr);align-items:end;height:104px;border-bottom:1px solid var(--ink-2)}.load h2{font-size:15px;padding-bottom:8px}.load svg{width:100%;height:100px;display:block}.months{position:relative;height:28px;margin-left:210px;font-size:14px;color:var(--ink-2)}.months span{position:absolute;top:5px;padding-left:6px}
.row{position:relative;display:grid;grid-template-columns:82px 128px minmax(0,1fr);height:31px;align-items:center;font-size:14px;border-top:1px solid transparent}.row.first:not(:first-child){border-color:var(--line)}.row strong{font-weight:600}.row>span{font-size:13px;color:var(--ink-2);white-space:nowrap}.off{opacity:.1!important}.track{position:relative;height:11px}.bar,.mark{position:absolute;top:0;height:11px;border-radius:2px;background:currentColor}.bar{opacity:.32}.mark{width:11px;margin-left:-5.5px;transform:rotate(45deg)}.r{color:var(--ember)}.a{color:var(--accent)}.f{color:var(--foco)}
.more{min-height:44px;border:0;background:none;color:var(--accent);padding:0}.weeks{display:none}footer{border-top:1px solid var(--line);margin-top:20px;padding-top:16px;font-size:14px;line-height:1.5;color:var(--ink-2)}
@media(max-width:860px){main{padding:22px 20px}.home{justify-content:space-between}.grid{grid-template-columns:minmax(0,1fr)}.cards,.bg{margin:0 -8px}.card{grid-template-columns:86px minmax(0,1fr);gap:10px;padding:12px}.num strong{font-size:56px}.contacts{padding:0 12px 14px 108px}.bg{padding:12px}.load,.months,.under{display:none}
.weeks{display:block;margin-bottom:24px}.weeks>div{display:grid;grid-template-columns:repeat(26,minmax(0,1fr));gap:3px;height:128px;align-items:end;margin-top:8px;border-bottom:1px solid var(--ink-2)}.weeks>div i{background:var(--line-strong);border-radius:2px 2px 0 0}.weeks>div i.on{background:var(--ink)}.weeks .months{display:block;margin:0}.weeks .months span{padding:0}
.row{display:flex;flex-wrap:wrap;gap:0 8px;height:auto;padding:7px 0;border:0!important}.row strong:empty{display:none}.row .track{flex-basis:100%;margin-top:5px;background:var(--track);border-radius:2px}.row:nth-child(n+7){display:none}}
@media(prefers-reduced-motion:no-preference){.under .band{transition:left .28s cubic-bezier(.33,1,.68,1),width .28s}}
</style></head><body><main>
<h1>Tus días más intensos: 27 de junio y 1 de septiembre</h1><p class="sub">Del 11 de junio al 9 de diciembre.</p>
<div class="home"><span><em>Vives en</em> Ciudad de ejemplo</span><button type="button" class="pill">Cambiar</button></div>
<div class="grid"><div><ul class="cards">
<li><button type="button" class="card" aria-expanded="true" data-a="12" data-b="18"><span class="num roce"><strong>27</strong><small>junio</small></span><span class="txt"><strong>Aclara las dudas antes de comprometerte</strong><small>Del 23 al 29 de junio</small></span></button><ul class="contacts"><li><b class="roce">23 jun</b><span>Marte en oposición a tu Sol<em>: choque de voluntades</em></span></li><li><b class="roce">27 jun</b><span>Marte en cuadratura a tu Neptuno<em>: poca claridad</em></span></li><li><b class="apoyo">28 jun</b><span>Marte en sextil a tu Urano<em>: novedades que ayudan</em></span></li><li><b class="roce">29 jun</b><span>Urano en cuadratura a tu Marte<em>: impaciencia y choques</em></span></li></ul></li>
<li><button type="button" class="card" aria-expanded="false" data-a="63" data-b="68"><span class="num foco"><strong>15</strong><small>agosto</small></span><span class="txt"><strong>Avanza por etapas</strong><small>Del 13 al 18 de agosto</small></span></button><ul class="contacts"><li><b class="foco">13 ago</b><span>Neptuno en conjunción con tu Mercurio<em>: muchos mensajes y trámites</em></span></li><li><b class="foco">15 ago</b><span>Marte en conjunción con tu Plutón<em>: un cambio profundo en marcha</em></span></li><li><b class="apoyo">18 ago</b><span>Marte en sextil a tu Neptuno<em>: intuición y creatividad</em></span></li></ul></li>
<li><button type="button" class="card" aria-expanded="false" data-a="80" data-b="85"><span class="num roce"><strong>1</strong><small>septiembre</small></span><span class="txt"><strong>No gastes ni prometas de más</strong><small>Del 30 de agosto al 4 de septiembre</small></span></button><ul class="contacts"><li><b class="roce">30 ago</b><span>Júpiter en oposición a tu Marte<em>: impaciencia y choques</em></span></li><li><b class="roce">1 sep</b><span>Marte en cuadratura a tu Júpiter<em>: ganas de exagerar</em></span></li><li><b class="roce">3 sep</b><span>Marte en cuadratura a tu Luna<em>: ánimo revuelto y tensión en casa</em></span></li></ul></li>
<li><button type="button" class="card" aria-expanded="false" data-a="152" data-b="154"><span class="num foco"><strong>10</strong><small>noviembre</small></span><span class="txt"><strong>Pide una segunda opinión</strong><small>Del 10 al 12 de noviembre</small></span></button><ul class="contacts"><li><b class="roce">10 nov</b><span>Marte en cuadratura a tu Sol<em>: choque de voluntades</em></span></li><li><b class="apoyo">10 nov</b><span>Marte en sextil a tu Plutón<em>: capacidad de rehacer las cosas</em></span></li><li><b class="foco">12 nov</b><span>Marte en conjunción con tu Neptuno<em>: límites borrosos</em></span></li></ul></li>
</ul><div class="bg"><span class="foco">De fondo, de junio a noviembre</span><strong>Meses de cambio profundo</strong><em>Date tiempo para adaptarte. Plutón en conjunción con tu Venus, exacto el 18 de junio.</em></div></div>
<div><section class="weeks"><h2>Semana a semana</h2><div><i style="height:96%"></i><i style="height:95%"></i><i style="height:97%" class=on></i><i style="height:87%"></i><i style="height:90%"></i><i style="height:89%"></i><i style="height:93%"></i><i style="height:84%"></i><i style="height:85%"></i><i style="height:93%" class=on></i><i style="height:78%"></i><i style="height:94%" class=on></i><i style="height:93%"></i><i style="height:89%"></i><i style="height:70%"></i><i style="height:55%"></i><i style="height:60%"></i><i style="height:56%"></i><i style="height:63%"></i><i style="height:86%"></i><i style="height:85%"></i><i style="height:90%" class=on></i><i style="height:86%"></i><i style="height:48%"></i><i style="height:66%"></i><i style="height:81%"></i></div><div class="months" style="height:28px;border:0"><span style="left:10.99%">jul</span><span style="left:28.02%">ago</span><span style="left:45.05%">sep</span><span style="left:61.54%">oct</span><span style="left:78.57%">nov</span><span style="left:95.05%">dic</span></div></section>
<div class="bar-top"><div class="filters"><button class="pill" aria-pressed="true" data-f="">Todo</button><button class="pill" aria-pressed="false" data-f="r">Roce</button><button class="pill" aria-pressed="false" data-f="a">Apoyo</button></div><span class="hint">El rombo marca el día exacto</span></div>
<div class="chart"><div class="under"><i class="band" style="left:6.59%;width:3.85%"></i><i style="left:10.99%"></i><i style="left:28.02%"></i><i style="left:45.05%"></i><i style="left:61.54%"></i><i style="left:78.57%"></i><i style="left:95.05%"></i></div>
<div class="load"><h2>Carga diaria</h2><svg viewBox="0 0 182 100" preserveAspectRatio="none" role="img" aria-label="Carga diaria de seis meses. Máximos el 27 de junio y el 1 de septiembre."><path d="M0 100V7.6h.72V100zM1 100V11.2h.72V100zM2 100V14.2h.72V100zM3 100V15.4h.72V100zM4 100V17.0h.72V100zM5 100V18.5h.72V100zM6 100V19.7h.72V100zM7 100V20.4h.72V100zM8 100V20.0h.72V100zM9 100V19.6h.72V100zM10 100V19.0h.72V100zM11 100V17.1h.72V100zM19 100V14.3h.72V100zM20 100V19.2h.72V100zM21 100V24.1h.72V100zM22 100V26.9h.72V100zM23 100V27.0h.72V100zM24 100V27.0h.72V100zM25 100V27.1h.72V100zM26 100V27.1h.72V100zM27 100V27.1h.72V100zM28 100V27.3h.72V100zM29 100V27.4h.72V100zM30 100V25.9h.72V100zM31 100V24.1h.72V100zM32 100V22.4h.72V100zM33 100V20.6h.72V100zM34 100V21.3h.72V100zM35 100V22.0h.72V100zM36 100V23.2h.72V100zM37 100V25.3h.72V100zM38 100V26.9h.72V100zM39 100V28.4h.72V100zM40 100V28.4h.72V100zM41 100V26.2h.72V100zM42 100V23.5h.72V100zM43 100V21.0h.72V100zM44 100V18.4h.72V100zM45 100V16.7h.72V100zM46 100V18.6h.72V100zM47 100V21.7h.72V100zM48 100V24.8h.72V100zM49 100V27.8h.72V100zM50 100V30.5h.72V100zM51 100V31.3h.72V100zM52 100V31.6h.72V100zM53 100V31.9h.72V100zM54 100V32.1h.72V100zM55 100V32.3h.72V100zM56 100V32.6h.72V100zM57 100V32.8h.72V100zM58 100V33.1h.72V100zM59 100V33.4h.72V100zM60 100V33.7h.72V100zM61 100V30.1h.72V100zM62 100V26.3h.72V100zM69 100V28.0h.72V100zM70 100V32.8h.72V100zM71 100V34.9h.72V100zM72 100V34.7h.72V100zM73 100V34.2h.72V100zM74 100V34.0h.72V100zM75 100V33.5h.72V100zM76 100V33.3h.72V100zM77 100V33.0h.72V100zM78 100V29.5h.72V100zM79 100V25.5h.72V100zM86 100V22.5h.72V100zM87 100V25.2h.72V100zM88 100V27.1h.72V100zM89 100V28.1h.72V100zM90 100V26.0h.72V100zM91 100V22.9h.72V100zM92 100V22.1h.72V100zM93 100V21.8h.72V100zM94 100V24.8h.72V100zM95 100V28.9h.72V100zM96 100V31.9h.72V100zM97 100V34.8h.72V100zM98 100V39.0h.72V100zM99 100V44.5h.72V100zM100 100V49.1h.72V100zM101 100V52.3h.72V100zM102 100V54.0h.72V100zM103 100V55.6h.72V100zM104 100V57.2h.72V100zM105 100V58.8h.72V100zM106 100V58.3h.72V100zM107 100V56.7h.72V100zM108 100V55.1h.72V100zM109 100V53.5h.72V100zM110 100V49.3h.72V100zM111 100V47.9h.72V100zM112 100V46.4h.72V100zM113 100V44.8h.72V100zM114 100V46.6h.72V100zM115 100V51.2h.72V100zM116 100V55.4h.72V100zM117 100V59.5h.72V100zM118 100V62.2h.72V100zM119 100V61.5h.72V100zM120 100V60.8h.72V100zM121 100V60.2h.72V100zM122 100V58.2h.72V100zM123 100V55.3h.72V100zM124 100V52.1h.72V100zM125 100V47.5h.72V100zM126 100V44.1h.72V100zM127 100V44.0h.72V100zM128 100V43.2h.72V100zM129 100V44.7h.72V100zM130 100V46.5h.72V100zM131 100V46.2h.72V100zM132 100V44.7h.72V100zM133 100V43.6h.72V100zM134 100V38.4h.72V100zM135 100V33.0h.72V100zM136 100V28.7h.72V100zM137 100V26.0h.72V100zM138 100V26.7h.72V100zM139 100V27.5h.72V100zM140 100V26.3h.72V100zM141 100V28.8h.72V100zM142 100V30.9h.72V100zM143 100V32.4h.72V100zM144 100V35.1h.72V100zM145 100V36.6h.72V100zM146 100V37.2h.72V100zM147 100V38.8h.72V100zM148 100V40.2h.72V100zM149 100V39.7h.72V100zM150 100V36.3h.72V100zM151 100V29.2h.72V100zM155 100V32.0h.72V100zM156 100V39.5h.72V100zM157 100V45.1h.72V100zM158 100V50.7h.72V100zM159 100V54.0h.72V100zM160 100V54.3h.72V100zM161 100V54.6h.72V100zM162 100V54.9h.72V100zM163 100V54.3h.72V100zM164 100V53.6h.72V100zM165 100V52.9h.72V100zM166 100V52.2h.72V100zM167 100V51.5h.72V100zM168 100V50.8h.72V100zM169 100V50.3h.72V100zM170 100V49.4h.72V100zM171 100V48.4h.72V100zM172 100V46.9h.72V100zM173 100V44.3h.72V100zM174 100V41.6h.72V100zM175 100V38.4h.72V100zM176 100V34.9h.72V100zM177 100V32.0h.72V100zM178 100V30.8h.72V100zM179 100V31.2h.72V100zM180 100V31.0h.72V100zM181 100V31.6h.72V100z" fill="var(--line-strong)"/><path d="M12 100V13.5h.72V100zM13 100V11.4h.72V100zM14 100V9.7h.72V100zM15 100V6.8h.72V100zM16 100V4.0h.72V100zM17 100V4.0h.72V100zM18 100V9.2h.72V100zM63 100V22.5h.72V100zM64 100V18.9h.72V100zM65 100V15.4h.72V100zM66 100V17.2h.72V100zM67 100V18.8h.72V100zM68 100V21.4h.72V100zM80 100V21.1h.72V100zM81 100V16.0h.72V100zM82 100V13.5h.72V100zM83 100V14.3h.72V100zM84 100V15.3h.72V100zM85 100V18.2h.72V100zM152 100V21.1h.72V100zM153 100V23.1h.72V100zM154 100V25.9h.72V100z" fill="var(--ink)"/></svg></div><div class="months"><span style="left:10.99%">jul</span><span style="left:28.02%">ago</span><span style="left:45.05%">sep</span><span style="left:61.54%">oct</span><span style="left:78.57%">nov</span><span style="left:95.05%">dic</span></div>
<div class="rows">
<div class="row first" data-t="f"><strong>Trabajo</strong><span>Júpiter y Saturno</span><div class="track"><i class="bar f" style="left:42.86%;width:15.38%"></i><i class="mark f" style="left:50.27%"></i></div></div>
<div class="row" data-t="r"><strong></strong><span>Urano y Saturno</span><div class="track"><i class="bar r" style="left:5.49%;width:93.96%"></i><i class="mark r" style="left:48.08%"></i><i class="mark r" style="left:57.97%"></i></div></div>
<div class="row" data-t="afr"><strong></strong><span>Marte y Saturno</span><div class="track"><i class="bar f" style="left:0.00%;width:1.10%"></i><i class="bar a" style="left:52.20%;width:3.30%"></i><i class="bar r" style="left:75.27%;width:4.40%"></i><i class="bar a" style="left:97.25%;width:2.75%"></i><i class="mark a" style="left:53.57%"></i><i class="mark r" style="left:77.20%"></i><i class="mark a" style="left:99.18%"></i></div></div>
<div class="row first" data-t="ar"><strong>Dinero</strong><span>Marte y Júpiter</span><div class="track"><i class="bar a" style="left:16.48%;width:3.85%"></i><i class="bar r" style="left:42.86%;width:4.95%"></i><i class="bar a" style="left:67.03%;width:4.40%"></i><i class="mark a" style="left:18.41%"></i><i class="mark r" style="left:45.33%"></i><i class="mark a" style="left:69.51%"></i></div></div>
<div class="row first" data-t="f"><strong>Vínculos</strong><span>Plutón y Venus</span><div class="track"><i class="bar f" style="left:0.00%;width:92.86%"></i><i class="mark f" style="left:4.12%"></i></div></div>
<div class="row first" data-t="ar"><strong>Hogar</strong><span>Marte y Luna</span><div class="track"><i class="bar a" style="left:18.13%;width:3.85%"></i><i class="bar r" style="left:43.96%;width:4.95%"></i><i class="bar a" style="left:68.13%;width:4.95%"></i><i class="mark a" style="left:20.05%"></i><i class="mark r" style="left:46.43%"></i><i class="mark a" style="left:70.60%"></i></div></div>
<div class="row first" data-t="f"><strong>Acuerdos</strong><span>Neptuno y Mercurio</span><div class="track"><i class="bar f" style="left:0.00%;width:99.45%"></i><i class="mark f" style="left:34.89%"></i></div></div>
<div class="row first" data-t="r"><strong>Energía</strong><span>Urano y Marte</span><div class="track"><i class="bar r" style="left:0.00%;width:99.45%"></i><i class="mark r" style="left:10.16%"></i><i class="mark r" style="left:98.08%"></i></div></div>
<div class="row" data-t="r"><strong></strong><span>Júpiter y Marte</span><div class="track"><i class="bar r" style="left:37.91%;width:13.74%"></i><i class="mark r" style="left:44.23%"></i></div></div>
<div class="row first" data-t="r"><strong>Identidad</strong><span>Júpiter y Sol</span><div class="track"><i class="bar r" style="left:64.29%;width:17.03%"></i><i class="mark r" style="left:72.80%"></i></div></div>
<div class="row" data-t="ar"><strong></strong><span>Marte y Sol</span><div class="track"><i class="bar r" style="left:3.85%;width:6.59%"></i><i class="bar a" style="left:58.24%;width:4.95%"></i><i class="bar r" style="left:81.32%;width:4.40%"></i><i class="mark r" style="left:6.87%"></i><i class="mark a" style="left:60.71%"></i><i class="mark r" style="left:83.79%"></i></div></div>
<div class="row first" data-t="af"><strong>Ciclo largo</strong><span>Marte y Plutón</span><div class="track"><i class="bar f" style="left:32.97%;width:5.49%"></i><i class="bar a" style="left:82.42%;width:2.75%"></i><i class="mark f" style="left:35.99%"></i><i class="mark a" style="left:83.79%"></i></div></div>
<div class="row" data-t="afr"><strong></strong><span>Marte y Neptuno</span><div class="track"><i class="bar r" style="left:6.04%;width:6.04%"></i><i class="bar a" style="left:35.71%;width:3.30%"></i><i class="bar f" style="left:82.97%;width:4.40%"></i><i class="mark r" style="left:9.07%"></i><i class="mark a" style="left:37.64%"></i><i class="mark f" style="left:84.89%"></i></div></div>
<div class="row" data-t="af"><strong></strong><span>Marte y Urano</span><div class="track"><i class="bar a" style="left:7.69%;width:4.40%"></i><i class="bar f" style="left:60.44%;width:4.40%"></i><i class="mark a" style="left:9.62%"></i><i class="mark f" style="left:62.36%"></i></div></div>
</div></div><button type="button" class="more">Ver todas las filas</button></div></div>
<footer>La carga suma los contactos de Marte a Plutón con tu carta. No incluye la Luna, el Sol, Mercurio ni Venus. Lectura simbólica para planificar, no un pronóstico.</footer>
</main><script>
const cards=[...document.querySelectorAll('.card')],band=document.querySelector('.band'),p=(x)=>100*x/182+'%';
cards.forEach((c)=>c.onclick=()=>{cards.forEach((o)=>o.setAttribute('aria-expanded',o===c));band.style.left=p(+c.dataset.a);band.style.width=p(c.dataset.b-c.dataset.a+1);});
document.querySelectorAll('[data-f]').forEach((b)=>b.onclick=()=>{document.querySelectorAll('[data-f]').forEach((o)=>o.setAttribute('aria-pressed',o===b));document.querySelectorAll('.bar,.mark').forEach((x)=>x.classList.toggle('off',!!b.dataset.f&&!x.classList.contains(b.dataset.f)));});
</script></body></html>
````

# Anexo D — Extractor de los anexos

Ejecútalo desde la raíz del repo con Python. Escribe los tres archivos y comprueba su SHA-256.

```python
import hashlib, pathlib, re

md = pathlib.Path("docs/ronda2/MEGAPROMPT_RONDA2_ANTIGRAVITY.md").read_text(encoding="utf-8")
patron = r"<!-- archivo: (\S+) sha256: ([0-9a-f]{64}) -->\n`{4}\w+\n(.*?)`{4}\n"
hallados = re.findall(patron, md, re.S)
assert len(hallados) == 3, len(hallados)
for ruta, sha, cuerpo in hallados:
    datos = cuerpo.encode("utf-8")
    assert hashlib.sha256(datos).hexdigest() == sha, ruta
    destino = pathlib.Path(ruta)
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_bytes(datos)
    print("ok", ruta)
```
