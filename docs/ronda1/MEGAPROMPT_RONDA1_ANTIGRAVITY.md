# Megaprompt Ronda 1 — Motor de fechas confiable (AstroEngineering)

Para: Gemini 4 Neon en Google Antigravity, con subagentes.
Repo: datanalytics86/AstroEngineering · Base: release/v1-comercial @ 0e731dc.
Preparado: 2026-12-23. Cada defecto se reprodujo ejecutando esa rama.
Metas alcanzables: las pruebas de aceptación se validaron contra una solución de referencia. Hoy fallan 12 de 13 en backend; con la solución pasan todas.

## Cómo usarlo (para Nicolás)
En tu copia del repo, cambia a la rama base: `git fetch origin`, `git switch release/v1-comercial`, `git pull`.
Guarda este archivo como `docs/ronda1/MEGAPROMPT_RONDA1_ANTIGRAVITY.md`.
Abre la carpeta en Antigravity y elige Gemini 4 Neon (High).
Pega esto en el chat:
```text
Lee completo @docs/ronda1/MEGAPROMPT_RONDA1_ANTIGRAVITY.md, incluidos los anexos.
Es el SPEC-003, aprobado por mí. Actúa como A0 (orquestador), ejecuta la Fase 0
y detente en la parada 1 con el plan y la línea base.
```
Revisa el plan. Si te convence, responde `dale`.

Te va a consultar en tres momentos: al terminar la Fase 0, si necesita salirse del plan y antes de subir algo a GitHub.

=== INICIO DEL PROMPT ===

## 1. Misión

Eres A0, orquestador e integrador de un equipo de 5 subagentes. Tu misión es que las fechas y alertas que calcula el motor sean correctas. Más adelante, un "consejo" de astrología clásica, china y numerología usará este motor para avisar de fechas críticas. Esta ronda solo arregla el motor.

La ronda termina cuando se cumplen todas:

| # | Criterio | Cómo se comprueba |
|---|----------|-------------------|
| C1 | Las 13 pruebas de aceptación de backend y las 6 de frontend pasan sin modificarlas | Anexos A y B |
| C2 | El resto de la suite sigue verde (base: 119 de backend con efemérides, 25 de frontend) | Sección 8 |
| C3 | La API acepta el payload antiguo sin cambios | Prueba `test_api_acepta_el_payload_antiguo_y_el_nuevo` |
| C4 | 12 meses de tránsitos tardan como máximo 1,5 veces lo que tardaban en la base, en la misma máquina | Medición de A5 |
| C5 | Un verificador independiente (A5) confirma lo anterior desde un clon limpio | Informe de A5 |

## 2. Reglas
- Este documento es el SPEC-003, en estado Accepted. Con eso cumples la regla de AGENTS.md de implementar solo con un spec aceptado. AGENTS.md está escrito para Grok y menciona Next.js 14; el repo ya usa Next.js 16.3.8 y React 19. Si este documento y AGENTS.md se contradicen, manda este documento.
- Commits: autorizados en las ramas `v1/ronda1-*`. Push, pull request o merge: solo con el visto bueno del dueño. Nunca toques `main` ni `release/v1-comercial`.
- Las pruebas de los anexos A y B son el contrato. Nadie las edita, omite ni relaja. Si crees que una está mal, detente y muestra la evidencia.
- No agregues dependencias a la app. `pytest`, `pip-audit` y `uv` van solo en el entorno de desarrollo.
- El repo es público. No escribas datos de nacimiento de personas reales en código, pruebas, commits ni informes. Usa datos sintéticos.
- Cada subagente edita solo los archivos que le asigna la sección 6. Si necesita otro, se lo pide a A0.
- Informa solo lo que ejecutaste. Si un comando no corrió, dilo y explica por qué. No declares "listo" sin pegar la salida de la prueba.
- Cambia lo mínimo. Nada de refactors, renombres ni mejoras que este documento no pida. Anótalos en "Hallazgos" del informe final.
- Código, comentarios y commits en español, con el estilo actual del repo.

**Paradas obligatorias 🛑**

- **Parada 1:** al terminar la Fase 0. Muestra el plan y la línea base, y espera.
- **Parada 2:** si hay que cambiar un contrato, una prueba de los anexos o el alcance.
- **Parada 3:** antes de cualquier push.

## 3. Contexto verificado
- Backend: Python 3.11, FastAPI, `pyswisseph==2.10.3.2`. El cálculo de posiciones es exacto: 0,2 minutos de arco de desvío máximo frente a PyEphem en 500 fechas (medido en main; esa función no cambió en esta rama). No lo toques.
- Frontend: Next.js 16.3.8, React 19, TypeScript, vitest.
- Zona horaria histórica, eclipses y Quirón ya están resueltos en esta rama.
- Máquina del dueño: según `docs/v1/PLAN.md`, Windows con Python 3.12, sin Docker, WSL ni compilador. `pyswisseph` no tiene paquete binario para 3.12, pero sí para Python 3.11 en Windows. Por eso la Fase 0 crea un entorno 3.11.
- CI: se activa al hacer push a ramas `v1/**`.

## 4. Defectos que debes corregir

### E0 · Las efemérides ya no se descargan (bloquea CI y Docker)
- **Dónde:** `backend/scripts/fetch_ephe.py` (constante `BASE`) y `backend/Dockerfile` (3 líneas `curl`).
- **Causa:** apuntan a `master` de `aloistr/swisseph`. El 2026-11-21 ese repo reemplazó `sepl_18.se1` y `seas_18.se1`, y el SHA-256 fijado ya no coincide.
- **Corrección:** cambia `master` por el commit `cae9ecd4b201544d85e411aced17660932514d43`. Los tres archivos de ese commit coinciden con los hashes ya fijados. No cambies los hashes.

### E1 · Retorno solar roto para la mitad de los nacimientos
- **Dónde:** `backend/astro/chart.py`, `calculate_solar_return` (línea 170).
- **Síntoma:** error 500 para los nacidos entre julio y diciembre (182 de 365 fechas probadas para 2026).
- **Causa:** la búsqueda detecta el cambio de signo de `circ_diff`, que también ocurre a 180°. Encuentra la oposición en vez del retorno. Además, el redondeo produce horas `24:00`, que `resolve_birth_instant` rechaza.
- **Corrección:** usa `swe.solcross_ut(natal_sun_lon % 360, swe.julday(year, 1, 1, 0.0), flags)`, con el mismo respaldo Moshier que usa el archivo. Redondea al minuto con `datetime` y `timedelta`, de modo que el acarreo cambie de hora y de día.
- **Caso límite aceptado:** la regla es "primer retorno desde el 1 de enero a las 00:00 UT". Para quien nació cerca del 1 de enero puede caer el 1 de enero siguiente. Documéntalo en el docstring.

### E2 · Se pierden fechas exactas cuando un planeta retrograda
- **Dónde:** `backend/astro/transits.py`: `find_exact_aspect_date` (248), `calculate_transit_timeline` (354) y la línea 486.
- **Síntoma:** en 60 cartas aleatorias se pierde el 20 % de los contactos exactos. También se informa una "fecha exacta" cuando el aspecto nunca se perfecciona en el período.
- **Causa:** se guarda una sola fecha por grupo, aunque un planeta retrógrado pasa hasta tres veces por el mismo punto.
- **Causa adicional:** `compute_retrograde_periods(start_date.year)` solo mira el año inicial. Un período que cruza el 1 de enero pierde las retrogradaciones del año siguiente.
- **Corrección:** encuentra todas las raíces de la distancia angular con signo, y calcula las retrogradaciones de todos los años que toca la ventana.

### E3 · Casi todos los meses salen "intensos"
- **Dónde:** `build_monthly_timeline`, línea 571: `min(10.0, round(raw, 2))`.
- **Síntoma:** el 68 % de los meses marca 9 o más de 10 y ninguno marca 3 o menos (40 cartas, dic-2026 a jun-2027). Una alerta que siempre está encendida no sirve.
- **Corrección:** `intensity_score` pasa a ser un percentil frente a una población sintética, dividido por 10. Se agrega `daily_load` con el percentil de cada día. `raw_intensity` no cambia, porque la usa `frontend/lib/pro/climate.ts`.

### E4 · Se ignoran los ángulos y el lugar de residencia
- **Ángulos:** el frontend envía solo `chart.planets`, sin Ascendente ni Medio Cielo, aunque el backend ya tiene pesos para ambos. Sitios: `frontend/app/carta/[id]/page.tsx:240`, `frontend/app/transitos/[id]/page.tsx:498` y `frontend/lib/pro/load-year-map.ts:54`.
- **Hora desconocida:** `BirthDataForm.tsx` tiene el estado `timeUnknown`, pero no lo envía. Con las 12:00 inventadas, los ángulos serían falsos, así que en ese caso no deben enviarse.
- **Residencia:** el motor no sabe si un eclipse se ve desde donde vive la persona, y todas las fechas salen en UTC. En Chile, una pasada a las 02:00 UTC ocurre el día anterior.
- **Corrección:** campo opcional `residence` en la API, visibilidad local de eclipses y fecha local de cada pasada. La interfaz para elegir residencia queda fuera de esta ronda.

### E5 · Las alertas de Luna nueva y llena apuntan al planeta equivocado
- **Dónde:** `find_key_events` (línea 660).
- **Síntoma:** en 100 cartas para 2027, 1.003 de 1.264 alertas (79 %) tienen mal la fecha o el planeta, y falta el 80 % de las reales.
- **Causa:** usa la posición de la Luna al mediodía siguiente, no en el instante exacto. La Luna avanza unos 13° por día y el orbe es de 3°.
- **Segundo problema:** un eclipse aparece además repetido como lunación.
- **Tercer problema:** en `frontend/lib/pro/build-year-map.ts` (línea 239), `keyDates.slice(0, 24)` corta antes de ordenar. Una carta típica trae más de 100 tránsitos con fecha exacta en 12 meses, así que los eclipses nunca aparecen en el mapa.

## 5. Contratos

Son fijos, para que las piezas encajen sin coordinación adicional.

### 5.1 Módulos nuevos de backend
```python
# backend/astro/passes.py  (A2)
def half_day_samples(planet_id: int, jd0: float, jd1: float) -> list[tuple[float, float]]: ...
    # [(jd, longitud)] cada 0,5 días; incluye jd1.
def find_exact_passes(planet_id: int, natal_lon: float, aspect_angle: float,
                      samples: list[tuple[float, float]]) -> list[float]: ...
    # JD de cada pasada, en orden. Objetivos: natal+ángulo y natal-ángulo, sin duplicar en 0° y 180°.
def pass_payload(jd: float, planet_id: int, tz_name: str | None) -> dict: ...
    # {"utc": "YYYY-MM-DDTHH:MM:SSZ", "local_date": "YYYY-MM-DD" | None, "retrograde": bool}

# backend/astro/local_sky.py  (A1)
def find_lunations(jd0: float, jd1: float) -> list[tuple[float, str, float]]: ...
    # [(jd_exacto, "nueva" | "llena", longitud de la Luna en ese instante)]
def eclipse_visibility(kind: str, jd_max: float, lat: float, lon: float) -> tuple[bool, float | None]: ...
    # kind: "solar" | "lunar". (visible, magnitud). (False, None) si no se ve desde ahí.

# backend/astro/calibration.py  (A3)
def day_load(sky: dict[str, float], points: list[dict]) -> float: ...
def percentile(value: float, points: list[dict], scale: str) -> float: ...
    # scale: "dia" | "mes". Devuelve 0 a 100 con un decimal.
```

`passes.py`, `local_sky.py` y `calibration.py` no importan `transits.py`, para evitar importaciones circulares.

### 5.2 Fórmula de la carga diaria
- Puntos natales considerados: Sol a Plutón, Ascendente y MC. Se ignoran Nodo Norte y Quirón.
- Aspectos: conjunción, sextil, cuadratura, trígono y oposición, con los orbes de `TRANSIT_ORBS`.
- `carga(día) = Σ score_transit(transitante, natal, aspecto, 0.0) × (1 − orbe / orbe_máximo)`, sobre los `TRANSIT_PLANETS` a las 12:00 UT, para orbes menores al máximo.
- La carga del mes es el promedio de sus días dentro de la ventana.
- Referencia: `backend/data/intensity_reference.json`, con 1.001 cuantiles por escala (`dia`, `mes`) y por conjunto (`con_angulos`, `sin_angulos`). La genera `backend/scripts/build_intensity_reference.py` con semilla fija `20261223`, 600 cartas sintéticas y 4 ventanas de 30 días por carta entre 2020 y 2035.
- Se usa `con_angulos` cuando el payload trae Ascendente y MC; si no, `sin_angulos`.
- El JSON se versiona y se lee una sola vez. No se recalcula en producción.

Valores de la solución de referencia, para orientarte: 14 % de los meses con 9 o más, 32 % con 3 o menos, y 6,6 % de los días sobre el percentil 95.

### 5.3 API `POST /api/transits`

Entrada nueva, opcional:

```json
"residence": { "latitude": -33.4489, "longitude": -70.6693, "tz_name": "America/Santiago" }
```

Una `tz_name` que no exista devuelve 422. Firma en Python: `calculate_transit_timeline(natal_planets, start, end, lat, lon, residence=None)` y `find_key_events(..., orb_limit=3.0, residence=None)`.

Cambios en la respuesta:

| Campo | Regla |
|-------|-------|
| `current_transits[].exact_passes` | Nuevo. Lista de `pass_payload`. Cada pasada pertenece a un solo evento |
| `current_transits[].exact_date` | `utc` de la primera pasada, o `null` si el aspecto no se perfecciona en la ventana |
| `exact_aspects_calendar` | Una fila por pasada. Los eventos sin pasada no aparecen |
| `retro_periods` | Todos los que tocan la ventana, sin duplicados, ordenados por inicio |
| `timeline[].intensity_score` | Percentil mensual dividido por 10, con un decimal |
| `daily_load` | Nuevo. `[{date, load, percentile}]`, un elemento por día, ambos extremos incluidos |
| `key_events[].visible`, `.magnitude` | Nuevos. `null` si no hay residencia o si es una lunación |

`score`, `orb`, `enters_orb`, `leaves_orb` y `raw_intensity` conservan su significado. `consolidate_transits` no cambia. La clave de `transit_lru` debe incluir la residencia; si no, dos personas en ciudades distintas compartirían resultado.

### 5.4 Frontend
```ts
// frontend/lib/natal-points.ts
export interface NatalPoint { name: string; longitude: number }
export function natalPointsForTransits(
  chart: ChartResponse,
  birth?: Pick<BirthData, "birth_time_known"> | null,
): NatalPoint[];
```
- `BirthData.birth_time_known?: boolean`. Si falta, se asume conocida.
- Los tipos de `frontend/lib/types.ts` reflejan la sección 5.3.
- `keyDates`: una entrada por pasada, con `local_date` si existe y la fecha UTC si no. Tope de 24. Los eclipses entran siempre, el resto por `score`, y la lista final va en orden cronológico.

## 6. Equipo y propiedad de archivos

| Agente | Rol | Archivos que puede editar |
|--------|-----|---------------------------|
| A0 | Orquestador e integrador | `backend/astro/transits.py`, `models.py`, `cache.py`, `backend/main.py`, `backend/scripts/fetch_ephe.py`, `backend/Dockerfile`, `backend/tests/test_key_events.py`, `docs/ronda1/**` |
| A1 | Cielo | `backend/astro/chart.py`, `backend/astro/local_sky.py`, `backend/tests/test_local_sky.py`, `backend/tests/test_solar_return.py` |
| A2 | Pasadas exactas | `backend/astro/passes.py`, `backend/tests/test_passes.py` |
| A3 | Calibración | `backend/astro/calibration.py`, `backend/scripts/build_intensity_reference.py`, `backend/data/intensity_reference.json`, `backend/tests/test_calibration.py` |
| A4 | Frontend | `frontend/**`, excepto `frontend/lib/ronda1.aceptacion.test.ts` |
| A5 | Verificador | Ninguno del producto. Solo `docs/ronda1/VERIFICACION.md` |

Cómo lanzarlos en Antigravity:
- Usa `invoke_subagent` con `TypeName: "self"` y `Workspace: "branch"`, para que cada uno trabaje en su propio worktree.
- Un subagente no hereda esta conversación. Pásale completo su bloque de la sección 7, más las rutas absolutas `PY` y `EPHE_PATH` de la Fase 0.
- El worktree nace del último commit. Haz commit de la Fase 0 antes de lanzar a nadie.
- Exige que cada subagente haga commit antes de terminar y te entregue rama y hash. Un worktree temporal puede eliminarse al cerrar al subagente.
- Máximo 3 en paralelo, porque comparten cuota.
- Si `invoke_subagent` no está disponible, ejecuta los mismos paquetes tú, en orden A1, A2, A3, A0, A4, A5, y dilo en el informe.

Secuencia:
```text
Fase 0  A0: entorno, E0, pruebas de aceptación, línea base   → 🛑 parada 1
Fase 1  A1 + A2 + A3 en paralelo                             → A0 fusiona
Fase 2  A0 integra transits/models/main  +  A4 en paralelo   → A0 fusiona
Fase 3  A5 verifica desde un clon limpio                     → A0 corrige y A5 repite
Cierre  A0: informe final                                    → 🛑 parada 3
```

## 7. Paquetes de trabajo

### Fase 0 — A0
1. Confirma que `git status` está limpio, salvo este documento, y que `HEAD` es `0e731dc` o un descendiente. Si `release/v1-comercial` avanzó, revisa qué cambió en los archivos de la sección 6 e infórmalo en la parada 1.
2. Crea la rama `v1/ronda1-integracion`.
3. Prepara el entorno, fuera del repo. En PowerShell:
```powershell
python -m pip install --user uv
python -m uv venv --python 3.11 "$HOME\.venvs\astro311"
$PY = "$HOME\.venvs\astro311\Scripts\python.exe"
python -m uv pip install --python $PY -r backend\requirements.txt pytest pip-audit
$env:EPHE_PATH = "$HOME\.astro-ephe"
```
En macOS o Linux es igual, con `$HOME/.venvs/astro311/bin/python`.
4. Corrige E0 y ejecuta `& $PY backend\scripts\fetch_ephe.py`. Debe terminar sin error de SHA-256.
5. Extrae las pruebas de los anexos con el script del Anexo C. No las copies a mano.
6. Mide la línea base y compárala con esto:

| Suite | Esperado en la base |
|-------|---------------------|
| Backend existente, con efemérides | 119 pasan |
| Aceptación de backend | 12 fallan, 1 pasa |
| Frontend existente (`npm ci` y `npm test`) | 25 pasan |
| Aceptación de frontend | No importa `@/lib/natal-points`, todavía no existe |

Si tu línea base no coincide, no sigas: explica la diferencia en la parada 1.
7. Haz commit: `chore(ronda1): SPEC-003, efemérides fijadas y pruebas de aceptación`.
8. 🛑 Parada 1. Entrega el plan, la línea base y tus dudas. Espera el `dale`.

### Bloque para A1 — Cielo
```text
Rol: A1, especialista en cálculo astronómico con pyswisseph.
Lee docs/ronda1/MEGAPROMPT_RONDA1_ANTIGRAVITY.md, secciones 2, 4 (E1 y E5) y 5.1.
Puedes editar solo: backend/astro/chart.py, backend/astro/local_sky.py,
backend/tests/test_local_sky.py, backend/tests/test_solar_return.py.

Tareas
1. Corrige calculate_solar_return según E1. Conserva firma y campos de salida.
2. Crea local_sky.py con find_lunations y eclipse_visibility (contrato 5.1).
   - Lunación: raíz de la elongación Luna−Sol en 0° y 180°, por bisección.
   - Eclipse: swe.sol_eclipse_when_loc o swe.lun_eclipse_when_loc desde jd_max − 1.
     Es visible si el máximo local cae a menos de 0,5 días de jd_max.
     geopos va en orden (longitud, latitud, altitud).
3. Pruebas propias: retorno solar para un nacimiento de cada mes; 25 lunaciones en 2027;
   eclipse del 2027-02-06 visible en Santiago con magnitud cercana a 0,71 e invisible en Madrid.

Terminas cuando pasan:
  PY -m pytest backend/tests/test_local_sky.py backend/tests/test_solar_return.py
  PY -m pytest backend/tests/test_ronda1_aceptacion.py -k "e1"
Haz commit y responde con rama, hash, salida de las pruebas y hallazgos.
```

### Bloque para A2 — Pasadas exactas
```text
Rol: A2, especialista en métodos numéricos.
Lee docs/ronda1/MEGAPROMPT_RONDA1_ANTIGRAVITY.md, secciones 2, 4 (E2) y 5.1.
Puedes editar solo: backend/astro/passes.py y backend/tests/test_passes.py.

Tareas
1. Implementa half_day_samples, find_exact_passes y pass_payload.
   - Trabaja con distancia CON SIGNO: (lon − objetivo + 180) % 360 − 180.
   - Descarta el falso cruce del lado opuesto: exige |distancia| < 20° en ambos extremos.
   - Refina por bisección. En 0° y 180° los dos objetivos coinciden: redondéalos a
     6 decimales antes de deduplicar.
   - Una raíz exacta sobre una muestra se cuenta una sola vez.
   - Redondea al segundo con timedelta, nunca truncando partes de la hora.
2. Pruebas propias: Marte sobre 159,5° entre 2026-12-23 y 2027-06-23 da tres pasadas
   (2026-12-29, 2027-01-22 y 2027-06-06, UTC), la segunda retrógrada; un caso que cruza
   0° de Aries; un caso sin pasadas; una pasada de madrugada UTC que en America/Santiago
   cae el día anterior.

Terminas cuando pasa: PY -m pytest backend/tests/test_passes.py
Haz commit y responde con rama, hash, salida de las pruebas y hallazgos.
```

### Bloque para A3 — Calibración
```text
Rol: A3, especialista en estadística aplicada.
Lee docs/ronda1/MEGAPROMPT_RONDA1_ANTIGRAVITY.md, secciones 2, 4 (E3) y 5.2.
Puedes editar solo: backend/astro/calibration.py,
backend/scripts/build_intensity_reference.py, backend/data/intensity_reference.json
y backend/tests/test_calibration.py.

Tareas
1. Implementa day_load y percentile con la fórmula de 5.2, sin numpy ni dependencias nuevas.
2. Escribe el generador con semilla fija y genera el JSON. Debe dar el mismo archivo si se
   ejecuta dos veces. Usa solo cartas sintéticas, con latitudes entre −55° y 60°.
3. Pruebas propias: percentile es monótona y está entre 0 y 100; elige bien el conjunto con
   y sin ángulos; Nodo Norte y Quirón no alteran la carga; con OTRA semilla, en 200
   ventanas de 30 días al azar entre 2020 y 2035 (una carta por ventana), entre 2 % y 10 %
   de los días superan el percentil 95.
4. No ajustes la fórmula ni los umbrales para que una prueba pase. Si no cuadra, informa.

Terminas cuando pasa: PY -m pytest backend/tests/test_calibration.py
Haz commit y responde con rama, hash, salida de las pruebas, tamaño del JSON y hallazgos.
```

### Fase 2 — A0 integra
1. Fusiona las ramas de A1, A2 y A3 en `v1/ronda1-integracion`. Ejecuta sus pruebas tras cada fusión.
2. `models.py`: agrega `Residence` (valida la zona con `ZoneInfo`), `ExactPass`, `DailyLoad` y los campos de 5.3.
3. `transits.py`:
   - Reemplaza `find_exact_aspect_date` por `find_exact_passes`. Calcula las muestras una sola vez por planeta.
   - Asigna cada pasada al evento cuyo intervalo `enters_orb`–`leaves_orb` la contiene, con una holgura de `SCAN_STEP + 1` días a cada lado. Ninguna pasada se asigna dos veces.
   - Junta las retrogradaciones de todos los años de la ventana.
   - Agrega `daily_load` y recalcula `intensity_score`.
   - En `find_key_events`, usa `find_lunations`, omite las que coinciden con un eclipse y agrega la visibilidad.
   - Elimina `find_exact_aspect_date` si nadie más la usa.
4. `main.py` y `cache.py`: pasa la residencia e inclúyela en la clave de caché.
5. `test_key_events.py`: dos pruebas antiguas exigen el comportamiento erróneo. Este SPEC autoriza cambiar solo esto:
   - `test_raw_intensity_not_clipped_and_aligned_with_timeline`: quita las aserciones sobre `clipped`, incluida la que termina en `or True` y nunca puede fallar. En su lugar, exige `0 <= intensity_score <= 10` y que algún valor de `raw_intensity` supere 10.
   - `test_key_events_recompute_within_orb`: hoy mide el orbe al mediodía. Cámbiala para que recorra el día civil UT cada 5 minutos y exija que algún instante coincida con el orbe informado, con una diferencia menor a 0,05°.

### Bloque para A4 — Frontend (en paralelo con la integración)
```text
Rol: A4, especialista en Next.js 16 y TypeScript.
Lee docs/ronda1/MEGAPROMPT_RONDA1_ANTIGRAVITY.md, secciones 2, 4 (E4 y E5), 5.3 y 5.4.
Puedes editar frontend/**, excepto frontend/lib/ronda1.aceptacion.test.ts.
No cambies diseño, precios, cobro ni rutas.

Tareas
1. Actualiza lib/types.ts según 5.3 y 5.4. Los campos nuevos de la respuesta son opcionales,
   porque pueden llegar respuestas guardadas antes de este cambio.
2. Crea lib/natal-points.ts y úsalo en los tres sitios que indica E4. En las páginas pasa
   birthData; en load-year-map.ts pasa birth.
3. En BirthDataForm.tsx envía birth_time_known: !timeUnknown, y consérvalo al recargar los datos.
4. Rehaz keyDates en lib/pro/build-year-map.ts según 5.4.
5. En lib/storage.ts, sube a v3 la clave de tránsitos por año (hoy "v2:") y versiona la de
   retorno solar (PREFIX_SR): los navegadores tienen guardados resultados erróneos.
   Al borrar una carta, borra también sus claves con versión; hoy el prefijo
   PREFIX_TRANSIT + id no coincide con "astro_transit_v2:{id}_{año}" y quedan en el navegador.
6. Revisa los usos de exact_date: ahora puede ser null con más frecuencia.
7. Ajusta en español e inglés el texto chart.pro.intensity.explain: 10 significa "más intenso
   que casi todos los meses de una población de referencia". No agregues claves nuevas.

Terminas cuando pasan, dentro de frontend:
  npm test · npm run typecheck · npm run lint · npm run check:i18n · npm run check:interp · npm run build
En la base, lint da 0 errores y 5 advertencias; no agregues más. El build necesita acceso a
Google Fonts: si la red lo bloquea, infórmalo y no cambies las fuentes.
Haz commit y responde con rama, hash, salida de las pruebas y hallazgos.
```

### Bloque para A5 — Verificador independiente
```text
Rol: A5, verificador escéptico. No escribiste este código y tu trabajo es encontrar fallas.
Lee docs/ronda1/MEGAPROMPT_RONDA1_ANTIGRAVITY.md, secciones 1, 2, 4, 5 y 8.
No edites código del producto. Solo puedes crear docs/ronda1/VERIFICACION.md.

Tareas
1. En un clon limpio de v1/ronda1-integracion, ejecuta todos los comandos de la sección 8.
2. Comprueba que las pruebas de los anexos A y B no cambiaron desde el commit de la Fase 0
   (git diff debe salir vacío) y que ninguna prueba quedó omitida o relajada.
3. Prueba de mutación, en un worktree descartable: revierte por separado cada corrección
   (E1, E2, E3, E4 y E5) y confirma que alguna prueba falla. Si no falla ninguna, es un hallazgo.
4. Busca errores con casos que las pruebas no cubren: otras semillas; ventanas que cruzan
   dos años y ventanas de un día; puntos natales cerca de 0° y 360°; residencias en
   Asia/Kolkata y Pacific/Auckland; payload sin ángulos; dos residencias seguidas con la
   misma carta, para descartar que la caché las mezcle.
5. Mide 12 meses de tránsitos en la base y en la rama, 5 veces cada una, con caché vacía.
   Compara las medianas con C4.
6. Revisa el diff completo: archivos fuera de la sección 6, dependencias nuevas, secretos o
   datos de personas reales.

Entrega VERIFICACION.md con una tabla (criterio, PASA o FALLA, evidencia), los comandos con su
salida y los hallazgos por gravedad. Si no pudiste comprobar algo, escribe NO VERIFICADO.
```

## 8. Controles de calidad

Desde la raíz, con `EPHE_PATH` definido:

```powershell
& $PY -m pytest backend\tests -q                 # 0 fallas y 0 omitidas
Push-Location backend; & $PY scripts\verify_corpus.py; Pop-Location
& $PY -m pip_audit -r backend\requirements.txt --progress-spinner off
Push-Location frontend
npm ci; npm test; npm run typecheck; npm run lint; npm run check:i18n; npm run check:interp
npm audit --omit=dev --audit-level=high
npm run build
Pop-Location
```

Si una auditoría de dependencias falla por un aviso que ya estaba en la base, infórmalo como hallazgo. No actualices paquetes en esta ronda.

## 9. Fuera de alcance

No lo implementes ni lo dejes a medias:
- Ronda 2: astrología china, numerología y técnicas clásicas (profecciones, firdaria). Hay un módulo BaZi en `claude/document-setup-pB3Mr`; tiene defectos conocidos y no debes fusionarlo.
- Ronda 3: el consejo que cruza las disciplinas y el registro de aciertos.
- Interfaz para elegir residencia, cobros, legales, SEO, diseño y actualización de dependencias.
- Reescribir `AGENTS.md` o `CLAUDE.md`. Puedes proponerlo en Hallazgos.

## 10. Informe final

Guárdalo en `docs/ronda1/INFORME.md` y muéstralo en el chat, en este orden:
1. Resultado, en dos líneas: cumple o no cumple, y qué cambia para el usuario.
2. Tabla C1–C5: estado y evidencia.
3. Tabla E0–E5: commit, archivos y prueba que lo cubre.
4. Antes y después: fallas de aceptación, meses con 9 o más, tiempo de 12 meses.
5. Hallazgos fuera de alcance, por gravedad.
6. Lo que no se pudo verificar.
7. Comandos listos para el push y enlace para comparar las ramas en GitHub. 🛑 No los ejecutes.

## 11. Empieza ahora

Actúa como A0. Lee los anexos, ejecuta la Fase 0 y detente en la parada 1. Antes de escribir código, comprueba que la línea base coincide con la tabla de la Fase 0.

=== FIN DEL PROMPT ===

## Anexo A — Aceptación de backend
<!-- archivo: backend/tests/test_ronda1_aceptacion.py sha256: f7df5e45c136c218adccfdb2a059b8b4c559fc3f0d697fa3c53a459fbc944a08 -->
````python
"""Aceptación de la Ronda 1 (SPEC-003). Contrato: NO modificar este archivo.

Cada prueba trae su propio oráculo: recalcula el resultado por un camino
independiente del código que verifica. Solo usa datos sintéticos.
"""

import random
import re
from datetime import datetime, timedelta

import pytest
import swisseph as swe
from fastapi.testclient import TestClient

from astro.chart import PLANET_IDS, calc_planet_position, calculate_natal_chart, calculate_solar_return
from astro.transits import calculate_transit_timeline, find_key_events

SANTIAGO = {"latitude": -33.4489, "longitude": -70.6693, "tz_name": "America/Santiago"}
MADRID = {"latitude": 40.4168, "longitude": -3.7038, "tz_name": "Europe/Madrid"}
START, END = "2026-12-23", "2027-06-23"  # contiene Marte retrógrado (10-ene a 1-abr de 2027)
TRANSITING = ("Marte", "Júpiter", "Saturno", "Urano", "Neptuno", "Plutón")
MAJORS = {"Conjunción": 0, "Sextil": 60, "Cuadratura": 90, "Trígono": 120, "Oposición": 180}


def _lon(body: str, jd: float) -> float:
    return calc_planet_position(jd, PLANET_IDS[body])["longitude"]


def _signed(x: float) -> float:
    return (x + 180.0) % 360.0 - 180.0


def _jd(iso: str) -> float:
    dt = datetime.strptime(iso, "%Y-%m-%dT%H:%M:%SZ")
    return swe.julday(dt.year, dt.month, dt.day, dt.hour + dt.minute / 60 + dt.second / 3600)


def _window() -> tuple[float, float]:
    return swe.julday(2026, 12, 23, 0.0), swe.julday(2027, 6, 23, 24.0)


def _root(f, a: float, b: float) -> float:
    fa = f(a)
    for _ in range(50):
        m = (a + b) / 2
        fm = f(m)
        if fa * fm <= 0:
            b = m
        else:
            a, fa = m, fm
    return (a + b) / 2


def _oracle_passes(body: str, natal: float, angle: float) -> list[float]:
    j0, j1 = _window()
    out = []
    for tgt in {round((natal + angle) % 360, 6), round((natal - angle) % 360, 6)}:
        f = lambda j, t=tgt: _signed(_lon(body, j) - t)  # noqa: E731
        j = j0
        while j < j1:
            k = min(j + 0.5, j1)
            a, b = f(j), f(k)
            if a * b <= 0 and abs(a) < 20 and abs(b) < 20:
                out.append(_root(f, j, k))
            j = k
    return sorted(out)


def _random_charts(n: int, seed: int) -> list[dict]:
    rnd = random.Random(seed)
    charts = []
    for _ in range(n):
        d = datetime(1945, 1, 1) + timedelta(minutes=rnd.randrange(65 * 365 * 1440))
        charts.append(calculate_natal_chart({
            "name": "sintética", "birth_date": d.strftime("%Y-%m-%d"), "birth_time": d.strftime("%H:%M"),
            "latitude": -33.45, "longitude": -70.67, "timezone_offset": -4,
        }))
    return charts


def _points(chart: dict, angles: bool = True) -> list[dict]:
    pts = [{"name": p["name"], "longitude": p["longitude"]} for p in chart["planets"]]
    if angles:
        pts.append({"name": "Ascendente", "longitude": chart["ascendant"]["longitude"]})
        pts.append({"name": "MC", "longitude": chart["midheaven"]["longitude"]})
    return pts


# ── E1 · Retorno solar ───────────────────────────────────────────────────────

@pytest.mark.parametrize("year", [2024, 2026, 2027, 2028])
def test_e1_retorno_solar_todo_el_zodiaco(year):
    for step in range(48):
        natal_sun = step * 7.5 + 1.0  # evita 280°-281° (nacidos ~1-ene: ver caso límite en SPEC-003)
        r = calculate_solar_return(natal_sun, year, -33.45, -70.67, -3)
        sun = next(p for p in r["planets"] if p["name"] == "Sol")["longitude"]
        assert abs(_signed(sun - natal_sun)) < 1e-3, (natal_sun, year, r["birth_date"])
        assert r["birth_date"].startswith(str(year)), (natal_sun, r["birth_date"])
        for key in ("sr_ut_time", "sr_local_time"):
            assert re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", r[key]), (key, r[key])


# ── E2 · Pasadas exactas ─────────────────────────────────────────────────────

def test_e2_no_se_pierde_ninguna_pasada_y_no_se_inventa():
    for chart in _random_charts(6, seed=11):
        pts = _points(chart)
        res = calculate_transit_timeline(pts, START, END, -33.45, -70.67)
        got: dict[tuple, list[float]] = {}
        for ev in res["current_transits"]:
            key = (ev["transit_planet"], ev["natal_planet"], ev["aspect_name"])
            got.setdefault(key, []).extend(_jd(p["utc"]) for p in ev["exact_passes"])
            if ev["exact_passes"]:
                assert ev["exact_date"] in [p["utc"] for p in ev["exact_passes"]]
            else:
                assert ev["exact_date"] is None, key
        for body in TRANSITING:
            for pt in pts:
                for name, angle in MAJORS.items():
                    want = _oracle_passes(body, pt["longitude"], angle)
                    have = sorted(got.get((body, pt["name"], name), []))
                    assert len(have) == len(want), (body, name, pt["name"], want, have)
                    for w, h in zip(want, have):
                        # 1 min de arco: tolera el casi estacionario, donde el tiempo es impreciso
                        off = abs(abs(_signed(_lon(body, h) - pt["longitude"])) - angle)
                        assert off < 1 / 60 and abs(w - h) < 0.75


def test_e2_marte_pasa_tres_veces():
    res = calculate_transit_timeline([{"name": "Sol", "longitude": 159.5}], START, END, 0, 0)
    ev = [e for e in res["current_transits"]
          if e["transit_planet"] == "Marte" and e["aspect_name"] == "Conjunción"]
    dates = sorted(p["utc"][:10] for e in ev for p in e["exact_passes"])
    assert dates == GOLDEN_MARS
    cal = [c["date"] for c in res["exact_aspects_calendar"]
           if c["transit_planet"] == "Marte" and c["aspect"] == "Conjunción"]
    assert sorted(cal) == GOLDEN_MARS


def test_e2_retrogradaciones_cruzan_el_ano():
    res = calculate_transit_timeline([{"name": "Sol", "longitude": 159.5}], START, END, 0, 0)
    got = {(r["planet"], r["start_date"], r["end_date"]) for r in res["retro_periods"]}
    assert ("Marte", "2027-01-10", "2027-04-01") in got
    assert ("Mercurio", "2027-02-09", "2027-03-03") in got
    assert ("Mercurio", "2027-06-10", "2027-07-04") in got
    assert all(end >= START and start <= END for _, start, end in got), got


# ── E3 · Intensidad calibrada ────────────────────────────────────────────────

def test_e3_lo_critico_es_poco_frecuente():
    months, days = [], []
    for chart in _random_charts(40, seed=23):
        res = calculate_transit_timeline(_points(chart), START, END, -33.45, -70.67)
        assert len(res["daily_load"]) == 183
        months += [m["intensity_score"] for m in res["timeline"]]
        days += [d["percentile"] for d in res["daily_load"]]
    assert all(0 <= m <= 10 for m in months) and all(0 <= d <= 100 for d in days)
    high = sum(m >= 9 for m in months) / len(months)
    low = sum(m <= 3 for m in months) / len(months)
    assert 0.02 <= high <= 0.20, high   # antes: 0.61
    assert low >= 0.15, low             # antes: 0.00
    top = sum(d >= 95 for d in days) / len(days)
    assert 0.02 <= top <= 0.10, top


# ── E4 · Ángulos, residencia y cielo local ───────────────────────────────────

def test_e4_angulos_generan_transitos():
    chart = _random_charts(1, seed=5)[0]
    res = calculate_transit_timeline(_points(chart), START, END, -33.45, -70.67)
    assert {"Ascendente", "MC"} <= {e["natal_planet"] for e in res["current_transits"]}


def test_e4_eclipse_visible_segun_residencia():
    natal = [{"name": "Sol", "longitude": 317.6}]
    for place, visible in ((SANTIAGO, True), (MADRID, False)):
        res = calculate_transit_timeline(natal, START, END, 0, 0, residence=place)
        ecl = [e for e in res["key_events"] if e["kind"] == "eclipse_solar"]
        assert [e["date"] for e in ecl] == ["2027-02-06"]
        assert ecl[0]["visible"] is visible
        if visible:
            assert ecl[0]["magnitude"] == pytest.approx(GOLDEN_MAG, abs=0.03)
    sin = calculate_transit_timeline(natal, START, END, 0, 0)
    ecl = [e for e in sin["key_events"] if e["kind"] == "eclipse_solar"]
    assert ecl[0]["visible"] is None and ecl[0]["magnitude"] is None


def test_e4_fecha_local_de_cada_pasada():
    from zoneinfo import ZoneInfo
    chart = _random_charts(1, seed=5)[0]
    res = calculate_transit_timeline(_points(chart), START, END, 0, 0, residence=SANTIAGO)
    passes = [p for e in res["current_transits"] for p in e["exact_passes"]]
    distintos = 0
    for p in passes:
        utc = datetime.strptime(p["utc"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=ZoneInfo("UTC"))
        local = utc.astimezone(ZoneInfo("America/Santiago")).date().isoformat()
        assert p["local_date"] == local
        distintos += local != p["utc"][:10]
    assert distintos >= 1  # la ventana contiene pasadas que en Chile caen el día anterior


# ── E5 · Lunaciones ──────────────────────────────────────────────────────────

def _oracle_lunations() -> list[tuple[float, float]]:
    j0, j1 = _window()
    el = lambda j: _lon("Luna", j) - _lon("Sol", j)  # noqa: E731
    out, j = [], j0
    while j < j1:
        k = min(j + 0.25, j1)
        for tgt in (0.0, 180.0):
            f = lambda x, t=tgt: _signed(el(x) - t)  # noqa: E731
            if f(j) < 0 <= f(k) and abs(f(j)) < 20:
                r = _root(f, j, k)
                out.append((r, _lon("Luna", r)))
        j = k
    return out


def test_e5_lunaciones_en_el_grado_exacto():
    lun = _oracle_lunations()
    eclipse_days = {"2027-02-06", "2027-02-20"}
    for chart in _random_charts(15, seed=31):
        pts = _points(chart)
        want = set()
        for jd, moon in lun:
            y, m, d, _ = swe.revjul(jd)
            iso = f"{y:04d}-{m:02d}-{d:02d}"
            if iso in eclipse_days:
                continue  # un eclipse no se repite como lunación
            orb, name = min(
                (min(s, abs(s - 90), abs(s - 180)), p["name"])
                for p in pts for s in [abs(_signed(moon - p["longitude"]))]
            )
            if orb <= 3.0:
                want.add((iso, name))
        got = {(e["date"], e["natal"]) for e in find_key_events(pts, START, END) if e["kind"] == "lunation"}
        assert got == want


# ── Compatibilidad del contrato ──────────────────────────────────────────────

def test_api_acepta_el_payload_antiguo_y_el_nuevo():
    from main import app
    client = TestClient(app)
    base = {"natal_planets": [{"name": "Sol", "longitude": 317.6}], "start_date": START,
            "end_date": END, "latitude": -33.45, "longitude": -70.67}
    old = client.post("/api/transits", json=base)
    assert old.status_code == 200, old.text
    a = client.post("/api/transits", json={**base, "residence": SANTIAGO})
    b = client.post("/api/transits", json={**base, "residence": MADRID})
    assert a.status_code == b.status_code == 200, a.text + b.text
    vis = lambda r: [e["visible"] for e in r.json()["key_events"] if e["kind"] == "eclipse_solar"]  # noqa: E731
    assert (vis(old), vis(a), vis(b)) == ([None], [True], [False])  # la caché distingue residencia
    bad = client.post("/api/transits", json={**base, "residence": {**SANTIAGO, "tz_name": "No/Existe"}})
    assert bad.status_code == 422


GOLDEN_MARS = ["2026-12-29", "2027-01-22", "2027-06-06"]
GOLDEN_MAG = 0.707
````

## Anexo B — Aceptación de frontend
<!-- archivo: frontend/lib/ronda1.aceptacion.test.ts sha256: 81d8c8e2c1897937a60f3a428e14ed788ccf2658cef4175be84ef04e94d6fcc2 -->
````ts
/** Aceptación de la Ronda 1 (SPEC-003), frontend. Contrato: NO modificar este archivo. */
import { describe, expect, it } from "vitest";
import type { BirthData, ChartResponse, TransitEvent, TransitResponse } from "@/lib/types";
import { natalPointsForTransits } from "@/lib/natal-points";
import { buildYearMapV2 } from "@/lib/pro/build-year-map";

const chart = {
  planets: [{ name: "Sol", longitude: 54.6 }, { name: "Luna", longitude: 120.1 }],
  ascendant: { longitude: 165.2 },
  midheaven: { longitude: 75.3 },
} as unknown as ChartResponse;

const birth: BirthData = {
  name: "Sintética", birth_date: "1990-05-15", birth_time: "14:30",
  latitude: -33.45, longitude: -70.67, timezone_offset: -4,
};

describe("E4 · puntos natales que se envían a /api/transits", () => {
  it("incluye Ascendente y MC cuando la hora es conocida", () => {
    const pts = natalPointsForTransits(chart, birth);
    expect(pts.map((p) => p.name)).toEqual(["Sol", "Luna", "Ascendente", "MC"]);
    expect(pts[2]).toEqual({ name: "Ascendente", longitude: 165.2 });
  });
  it("trata las cartas guardadas antes de este cambio como hora conocida", () => {
    expect(natalPointsForTransits(chart)).toHaveLength(4);
  });
  it("omite los ángulos si la persona no sabe su hora de nacimiento", () => {
    const pts = natalPointsForTransits(chart, { ...birth, birth_time_known: false });
    expect(pts.map((p) => p.name)).toEqual(["Sol", "Luna"]);
  });
});

function ev(i: number): TransitEvent {
  const month = String((i % 12) + 1).padStart(2, "0");
  const utc = `2027-${month}-15T12:00:00Z`;
  return {
    transit_planet: "Saturno", transit_longitude: 0, transit_sign: "Aries", natal_planet: "Sol",
    natal_longitude: 0, aspect_name: "Cuadratura", orb: 0.1, applying: true, exact_date: utc,
    exact_passes: [{ utc, local_date: null, retrograde: false }],
    enters_orb: `2027-${month}-01`, leaves_orb: `2027-${month}-28`,
    nature: "tenso", importance: "alta", score: 50 - i,
  };
}

describe("E5 · fechas clave del mapa del año", () => {
  const months = Array.from({ length: 12 }, (_, i) => `2027-${String(i + 1).padStart(2, "0")}`);
  const triple: TransitEvent = {
    ...ev(0), transit_planet: "Marte", score: 99, exact_date: "2027-01-22T11:00:00Z",
    exact_passes: [
      { utc: "2027-01-22T11:00:00Z", local_date: "2027-01-22", retrograde: true },
      { utc: "2027-06-06T02:36:00Z", local_date: "2027-06-05", retrograde: false },
    ],
  };
  const transits: TransitResponse = {
    current_transits: [triple, ...Array.from({ length: 40 }, (_, i) => ev(i))],
    timeline: months.map((month) => ({
      month, transits_active: [], intensity_score: 5, dominant_theme: "", theme_summary: "", life_areas_affected: [],
    })),
    exact_aspects_calendar: [],
    raw_intensity: months.map((_, i) => i),
    key_events: [
      { date: "2027-02-06", kind: "eclipse_solar", natal: "Sol", orb: 0.2, visible: true, magnitude: 0.7 },
      { date: "2027-08-17", kind: "eclipse_lunar", natal: "Luna", orb: 1.2, visible: null, magnitude: null },
    ],
  };
  const map = buildYearMapV2({ transits, months, kind: "calendar", lang: "es", currentMonthKey: "2027-01" });

  it("respeta el tope de 24 y queda en orden cronológico", () => {
    const dates = map.keyDates.map((k) => k.date);
    expect(dates.length).toBeLessThanOrEqual(24);
    expect(dates).toEqual([...dates].sort());
  });
  it("nunca deja fuera un eclipse", () => {
    const kinds = map.keyDates.map((k) => k.technical?.transit);
    expect(kinds).toContain("eclipse_solar");
    expect(kinds).toContain("eclipse_lunar");
  });
  it("muestra cada pasada, con fecha local cuando existe", () => {
    const mars = map.keyDates.filter((k) => k.technical?.transit === "Marte").map((k) => k.date);
    expect(mars).toEqual(["2027-01-22", "2027-06-05"]);
  });
});
````

## Anexo C — Extractor de los anexos

Ejecútalo desde la raíz del repo con Python. Escribe los dos archivos y comprueba su SHA-256.

```python
import hashlib, pathlib, re

md = pathlib.Path("docs/ronda1/MEGAPROMPT_RONDA1_ANTIGRAVITY.md").read_text(encoding="utf-8")
patron = r"<!-- archivo: (\S+) sha256: ([0-9a-f]{64}) -->\n`{4}\w+\n(.*?)`{4}\n"
hallados = re.findall(patron, md, re.S)
assert len(hallados) == 2, len(hallados)
for ruta, sha, cuerpo in hallados:
    datos = cuerpo.encode("utf-8")
    assert hashlib.sha256(datos).hexdigest() == sha, ruta
    destino = pathlib.Path(ruta)
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_bytes(datos)
    print("ok", ruta)
```
