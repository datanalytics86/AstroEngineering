# Verificación Independiente — Ronda 1 (SPEC-003)

- **Verificador:** A5 (verificador escéptico independiente)
- **Fecha:** 2026-12-23
- **Clon limpio auditado:** `/home/antigravity/.worktrees/ronda1-a5-clon` (rama `v1/ronda1-a5` desde `v1/ronda1-integracion @ 2faee91`)
- **Commits de referencia:**
  - Base `release/v1-comercial`: `0e731dc`
  - Fase 0 (anexos originales): `e6fc6ac`
  - Integración verificada: `2faee91`
- **Entorno:** `PY=/home/antigravity/.venvs/astro311/bin/python` (Python 3.11.18), `EPHE_PATH=/home/antigravity/.astro-ephe`, Node/npm en Linux x86_64.
- **Veredicto global:** **APROBADO (C1–C5 PASAN)** — sin fallas bloqueantes en el código de la Ronda 1; se documenta 1 hallazgo de seguridad preexistente en dependencias `npm` (presente sin cambios desde `0e731dc`, fuera de alcance por §8/§9) y hallazgos menores de borde.

---

## 1. Tabla de criterios C1–C5

| # | Criterio | Estado | Evidencia concreta |
|---|----------|--------|--------------------|
| C1 | Las 13 pruebas de aceptación de backend y las 6 de frontend pasan sin modificarlas | **PASA** | `git diff e6fc6ac -- backend/tests/test_ronda1_aceptacion.py frontend/lib/ronda1.aceptacion.test.ts` vacío; SHA-256 coinciden bit a bit con Anexos A (`f7df5e45...44a08`) y B (`81d8c8e2...6fcc2`). Backend: **13 passed** (`24.38s`). Frontend: **6 passed** (`14ms`). |
| C2 | El resto de la suite sigue verde (base: 119 de backend con efemérides, 25 de frontend) | **PASA** | Backend total: **160 passed, 0 failed, 0 skipped** (`30.92s`), cubriendo las 119 base + 13 aceptación + 28 unitarias nuevas (A1/A2/A3); `verify_corpus.py`: **54/54 PASS**. Frontend total: **35 passed (9 archivos)** (25 base + 6 aceptación + 4 nuevas de A4); `typecheck`, `lint` (0 errores, 5 warnings preexistentes), `check:i18n` (590 claves), `check:interp` y `build` pasan con código 0. Nota sobre `npm audit`: falla por vulnerabilidades preexistentes en `0e731dc` (ver §7). |
| C3 | La API acepta el payload antiguo sin cambios | **PASA** | `test_api_acepta_el_payload_antiguo_y_el_nuevo` **PASSED**; adicionalmente verificado en secuencia de 5 llamadas encadenadas sobre `/api/transits` (con y sin `residence`, más `tz_name` inválida → `422` y caché separada por residencia). |
| C4 | 12 meses de tránsitos tardan como máximo 1,5 veces lo que tardaban en la base, en la misma máquina | **PASA** | 5 corridas limpias alternadas (`2026-12-23` a `2027-12-22`, carta sintética con ángulos, caché vacía): mediana base `0e731dc` = **263,0 ms**; mediana rama `2faee91` = **235,7 ms** (**razón = 0,896× ≤ 1,5×**). Con `residence=America/Santiago`: mediana **237,2 ms** (**0,902×**). |
| C5 | Un verificador independiente (A5) confirma lo anterior desde un clon limpio | **PASA** | Confirmado desde clon limpio exclusivo en `2faee91`, con 9/9 pruebas de mutación E1–E5 detectadas, batería de casos borde sin fallas funcionales y auditoría completa del diff `0e731dc..2faee91`. |

---

## 2. Controles de calidad (Sección 8) — Comandos y salida literal

### 2.1 Backend: `pytest backend/tests -q`
Comando:
```bash
EPHE_PATH=/home/antigravity/.astro-ephe /home/antigravity/.venvs/astro311/bin/python -m pytest backend/tests -q
```
Código de salida: `0`
```text
........................................................................ [ 45%]
........................................................................ [ 90%]
................                                                         [100%]
=============================== warnings summary ===============================
../../.venvs/astro311/lib/python3.11/site-packages/fastapi/telemetry/_api.py:10
  /home/antigravity/.venvs/astro311/lib/python3.11/site-packages/fastapi/telemetry/_api.py:10: DeprecationWarning: The opentelemetry._logs module is deprecated since version 1.46.0 and will be removed in a future release. Use opentelemetry.logs instead.
    from opentelemetry._logs import Logger, LoggerProvider, SeverityNumber

../../.venvs/astro311/lib/python3.11/site-packages/fastapi/testclient.py:1
  /home/antigravity/.venvs/astro311/lib/python3.11/site-packages/fastapi/testclient.py:1: StarletteDeprecationWarning: Using `httpx` with `starlette.testclient` is deprecated; install `httpx2` instead.
    from starlette.testclient import TestClient as TestClient  # noqa

-- Docs: https://docs.pytest.org/en/stable/how-to/capture-warnings.html
160 passed, 2 warnings in 30.92s
```

Verificación explícita de las 13 pruebas de aceptación (`pytest backend/tests/test_ronda1_aceptacion.py -v`, código `0`):
```text
============================= test session starts ==============================
platform linux -- Python 3.11.18, pytest-9.2.0, pluggy-1.7.0 -- /home/antigravity/.venvs/astro311/bin/python
cachedir: .pytest_cache
rootdir: /home/antigravity/.worktrees/ronda1-a5-clon
plugins: platformdirs-4.16.0, anyio-4.16.0
collecting ... collected 13 items

backend/tests/test_ronda1_aceptacion.py::test_e1_retorno_solar_todo_el_zodiaco[2024] PASSED [  7%]
backend/tests/test_ronda1_aceptacion.py::test_e1_retorno_solar_todo_el_zodiaco[2026] PASSED [ 15%]
backend/tests/test_ronda1_aceptacion.py::test_e1_retorno_solar_todo_el_zodiaco[2027] PASSED [ 23%]
backend/tests/test_ronda1_aceptacion.py::test_e1_retorno_solar_todo_el_zodiaco[2028] PASSED [ 30%]
backend/tests/test_ronda1_aceptacion.py::test_e2_no_se_pierde_ninguna_pasada_y_no_se_inventa PASSED [ 38%]
backend/tests/test_ronda1_aceptacion.py::test_e2_marte_pasa_tres_veces PASSED [ 46%]
backend/tests/test_ronda1_aceptacion.py::test_e2_retrogradaciones_cruzan_el_ano PASSED [ 53%]
backend/tests/test_ronda1_aceptacion.py::test_e3_lo_critico_es_poco_frecuente PASSED [ 61%]
backend/tests/test_ronda1_aceptacion.py::test_e4_angulos_generan_transitos PASSED [ 69%]
backend/tests/test_ronda1_aceptacion.py::test_e4_eclipse_visible_segun_residencia PASSED [ 76%]
backend/tests/test_ronda1_aceptacion.py::test_e4_fecha_local_de_cada_pasada PASSED [ 84%]
backend/tests/test_ronda1_aceptacion.py::test_e5_lunaciones_en_el_grado_exacto PASSED [ 92%]
backend/tests/test_ronda1_aceptacion.py::test_api_acepta_el_payload_antiguo_y_el_nuevo PASSED [100%]

======================= 13 passed, 2 warnings in 24.38s ========================
```

### 2.2 Backend: `scripts/verify_corpus.py`
Comando (en `backend/`):
```bash
EPHE_PATH=/home/antigravity/.astro-ephe /home/antigravity/.venvs/astro311/bin/python scripts/verify_corpus.py
```
Código de salida: `0`
```text
evento                         firma                      declarado      real                   orbe     resultado
------------------------------------------------------------------------------------------------------------------
constantinopla_1453            Saturno-Urano Cuadratura   Cuadratura     87.01°                 2.99°    PASS
imprenta_gutenberg_1454        Saturno-Urano Cuadratura   Cuadratura     96.39°                 6.39°    PASS
lunes_negro_1987               Saturno-Urano Conjunción   Conjunción     6.29°                  6.29°    PASS
asalto_capitolio_2021          Saturno-Urano Cuadratura   Cuadratura     94.49°                 4.49°    PASS
crisis_1929                    Saturno-Neptuno Trígono    Trígono        113.28°                6.72°    PASS
crisis_financiera_2008         Saturno-Urano Oposición    Oposición      172.78°                7.22°    PASS
gripe_1918                     Saturno-Urano Oposición    Oposición      179.97°                0.03°    PASS
revolucion_rusa_1917           Saturno-Neptuno Conjunción Conjunción     7.11°                  7.11°    PASS
muro_berlin_1989               Saturno-Neptuno Conjunción Conjunción     0.25°                  0.25°    PASS
muerte_stalin_1953             Saturno-Neptuno Conjunción Conjunción     3.14°                  3.14°    PASS
guerra_civil_espanola_1936     Saturno-Neptuno Oposición  Oposición      172.34°                7.66°    PASS
pandemia_2020                  Saturno-Plutón Conjunción  Conjunción     4.63°                  4.63°    PASS
wwi_1914                       Saturno-Plutón Conjunción  Conjunción     3.82°                  3.82°    PASS
doctrina_truman_1947           Saturno-Plutón Conjunción  Conjunción     7.17°                  7.17°    PASS
guerra_malvinas_1982           Saturno-Plutón Conjunción  Conjunción     6.50°                  6.50°    PASS
atentados_11s_2001             Saturno-Plutón Oposición   Oposición      177.89°                2.11°    PASS
reforma_protestante_1517       Saturno-Plutón Conjunción  Conjunción     5.81°                  5.81°    PASS
crisis_petroleo_1973           Saturno-Plutón Cuadratura  Cuadratura     90.29°                 0.29°    PASS
crisis_misiles_cuba_1962       Urano-Plutón Conjunción    Conjunción     7.35°                  7.35°    PASS
primavera_arabe_2011           Urano-Plutón Cuadratura    Cuadratura     82.43°                 7.57°    PASS
rebelion_taiping_1851          Urano-Plutón Conjunción    Conjunción     1.49°                  1.49°    PASS
disturbios_watts_1965          Urano-Plutón Conjunción    Conjunción     1.58°                  1.58°    PASS
reino_del_terror_1793          Urano-Plutón Oposición     Oposición      178.06°                1.94°    PASS
independencia_peru_1821        Urano-Neptuno Conjunción   Conjunción     1.00°                  1.00°    PASS
independencia_grecia_1821      Urano-Neptuno Conjunción   Conjunción     0.02°                  0.02°    PASS
tratado_maastricht_1993        Urano-Neptuno Conjunción   Conjunción     0.08°                  0.08°    PASS
www_dominio_publico_1993       Urano-Neptuno Conjunción   Conjunción     1.05°                  1.05°    PASS
gran_conjuncion_2020           Júpiter-Saturno Conjunción Conjunción     0.03°                  0.03°    PASS
muro_berlin_construccion_1961  Júpiter-Saturno Conjunción Conjunción     5.09°                  5.09°    PASS
investidura_reagan_1981        Júpiter-Saturno Conjunción Conjunción     0.58°                  0.58°    PASS
pico_puntocom_2000             Júpiter-Saturno Conjunción Conjunción     0.02°                  0.02°    PASS
blitz_londres_1940             Júpiter-Saturno Conjunción Conjunción     0.99°                  0.99°    PASS
llegada_colon_1492             Júpiter-Saturno Oposición  Oposición      175.47°                4.53°    PASS
llegada_luna_1969              Júpiter-Urano Conjunción   Conjunción     0.02°                  0.02°    PASS
vuelo_lindbergh_1927           Júpiter-Urano Conjunción   Conjunción     4.94°                  4.94°    PASS
clonacion_dolly_1997           Júpiter-Urano Conjunción   Conjunción     1.09°                  1.09°    PASS
crisis_bancaria_europea_1931   Júpiter-Plutón Conjunción  Conjunción     2.51°                  2.51°    PASS
gran_recesion_2007             Júpiter-Plutón Conjunción  Conjunción     0.25°                  0.25°    PASS
caida_saigon_1975              Júpiter-Neptuno Trígono    Trígono        118.91°                1.09°    PASS
sputnik_1957                   Neptuno-Plutón Sextil      Sextil         60.10°                 0.10°    PASS
chernobyl_1986                 Neptuno-Plutón Sextil      Sextil         59.74°                 0.26°    PASS
constitucion_eeuu_1787         Plutón → Acuario           Acuario        Acuario 14.21°         —        PASS
revolucion_francesa_1789       Plutón → Acuario           Acuario        Acuario 18.59°         —        PASS
batalla_midway_1942            Urano → Géminis            Géminis        Géminis 1.18°          —        PASS
batalla_midway_1942            Saturno-Urano Conjunción   Conjunción     2.26°                  2.26°    PASS
bomba_atomica_1945             Urano → Géminis            Géminis        Géminis 16.51°         —        PASS
lexington_concord_1775         Urano → Géminis            Géminis        Géminis 0.54°          —        PASS
guerra_civil_eeuu_1861         Neptuno → Aries            Aries          Aries 0.02°            —        PASS
guerra_civil_eeuu_1861         Urano → Géminis            Géminis        Géminis 9.44°          —        PASS
unificacion_alemania_1871      Neptuno → Aries            Aries          Aries 19.12°           —        PASS
caida_urss_1991                Urano → Capricornio        Capricornio    Capricornio 13.35°     —        PASS
anschluss_1938                 Saturno → Aries            Aries          Aries 5.87°            —        PASS
guerra_seis_dias_1967          Saturno → Aries            Aries          Aries 10.46°           —        PASS
caida_kabul_1996               Saturno → Aries            Aries          Aries 3.91°            —        PASS
------------------------------------------------------------------------------------------------------------------
Eventos: 52 · Firmas verificadas: 54 · PASS: 54 · FAIL: 0

Todas las firmas verificadas contra el cielo real. OK.
```

### 2.3 Backend: `pip_audit`
Comando:
```bash
/home/antigravity/.venvs/astro311/bin/python -m pip_audit -r backend/requirements.txt --progress-spinner off
```
Código de salida: `0`
```text
No known vulnerabilities found
```

### 2.4 Frontend: `npm ci`
Comando (en `frontend/`):
```bash
npm ci
```
Código de salida: `0`
```text
npm warn deprecated eslint@9.39.5: This version is no longer supported. Please see https://eslint.org/version-support for other options.

added 502 packages, and audited 503 packages in 17s

172 packages are looking for funding
  run `npm fund` for details

20 vulnerabilities (12 moderate, 3 high, 5 critical)

To address issues that do not require attention, run:
  npm audit fix

To address all issues (including breaking changes), run:
  npm audit fix --force

Run `npm audit` for details.
npm warn install-scripts 2 packages had install scripts blocked because they are not covered by allowScripts:
npm warn install-scripts   esbuild@0.28.2 (postinstall: node install.js)
npm warn install-scripts   unrs-resolver@1.12.2 (postinstall: node postinstall.js)
npm warn install-scripts
npm warn install-scripts Run `npm install-scripts ls` to review, or `npm install-scripts approve <pkg>` to allow.
```

### 2.5 Frontend: `npm test`
Comando (en `frontend/`):
```bash
npm test
```
Código de salida: `0`
```text
npm notice run astroengine-frontend@1.0.0 test
npm notice run vitest run

 RUN  v3.2.7 /home/antigravity/.worktrees/ronda1-a5-clon/frontend

 ✓ lib/storage.test.ts (3 tests) 11ms
 ✓ lib/pro/build-year-map.test.ts (2 tests) 11ms
 ✓ lib/billing/money.test.ts (10 tests) 84ms
 ✓ lib/ronda1.aceptacion.test.ts (6 tests) 14ms
 ✓ lib/pro/climate.test.ts (3 tests) 10ms
 ✓ lib/locale-path.test.ts (3 tests) 6ms
 ✓ lib/site.test.ts (4 tests) 6ms
 ✓ lib/billing/catalog.test.ts (3 tests) 36ms
 ✓ lib/billing/prices.test.ts (1 test) 8ms

 Test Files  9 passed (9)
      Tests  35 passed (35)
   Start at  18:11:44
   Duration  2.18s (transform 1.18s, setup 0ms, collect 1.83s, tests 187ms, environment 1ms, prepare 1.39s)
```

### 2.6 Frontend: `npm run typecheck`
Comando (en `frontend/`):
```bash
npm run typecheck
```
Código de salida: `0`
```text
npm notice run astroengine-frontend@1.0.0 typecheck
npm notice run tsc --noEmit
```

### 2.7 Frontend: `npm run lint`
Comando (en `frontend/`):
```bash
npm run lint
```
Código de salida: `0` (0 errores, 5 advertencias preexistentes — igual que la base)
```text
npm notice run astroengine-frontend@1.0.0 lint
npm notice run eslint .

/home/antigravity/.worktrees/ronda1-a5-clon/frontend/app/carta/[id]/page.tsx
  150:6  warning  React Hook useMemo has unnecessary dependencies: 'proUnlocked' and 'yearTick'. Either exclude them or remove the dependency array  react-hooks/exhaustive-deps
  166:6  warning  React Hook useMemo has unnecessary dependencies: 'solarTick' and 'yearTick'. Either exclude them or remove the dependency array    react-hooks/exhaustive-deps
  204:6  warning  React Hook useMemo has unnecessary dependencies: 'yearTick'. Either exclude it or remove the dependency array                     react-hooks/exhaustive-deps

/home/antigravity/.worktrees/ronda1-a5-clon/frontend/components/InterpretationModal.tsx
  49:3  warning  Unused eslint-disable directive (no problems were reported from '@typescript-eslint/no-explicit-any')

/home/antigravity/.worktrees/ronda1-a5-clon/frontend/lib/observability.ts
  79:7  warning  Unused eslint-disable directive (no problems were reported from 'no-console')

✖ 5 problems (0 errors, 5 warnings)
  0 errors and 2 warnings potentially fixable with the `--fix` option.
```

### 2.8 Frontend: `npm run check:i18n`
Comando (en `frontend/`):
```bash
npm run check:i18n
```
Código de salida: `0`
```text
npm notice run astroengine-frontend@1.0.0 check:i18n
npm notice run node scripts/check-i18n.mjs
OK: paridad i18n verificada (590 claves en ambos idiomas).
```

### 2.9 Frontend: `npm run check:interp`
Comando (en `frontend/`):
```bash
npm run check:interp
```
Código de salida: `0`
```text
npm notice run astroengine-frontend@1.0.0 check:interp
npm notice run npx --yes tsx scripts/check-advanced-interp.ts
npm notice run astroengine-frontend@1.0.0 npx
npm notice run 'tsx' scripts/check-advanced-interp.ts
PASS advanced interpretation {
  house9_words: 101,
  asc_words: 128,
  tone9: 'constructive',
  empty_tone: 'constructive'
}
```

### 2.10 Frontend: `npm audit --omit=dev --audit-level=high`
Comando (en `frontend/`):
```bash
npm audit --omit=dev --audit-level=high
```
Código de salida: `1` (**preexistente en base `0e731dc`**; `diff -q` confirmó `package.json` y `package-lock.json` idénticos byte a byte entre `0e731dc` y `2faee91`, ver Hallazgo #1 en §7).
```text
# npm audit report

baseline-browser-mapping  >=2.0.0 <2.11.0
Severity: moderate
baseline-browser-mapping process termination on invalid input causes denial of service - https://github.com/advisories/GHSA-w5vr-8v7q-w6rv
fix available via `npm audit fix`
node_modules/baseline-browser-mapping

next  16.0.0 - 16.4.4
Severity: critical
Next.js: Unauthenticated Remote Code Execution in Image Optimization API when SVG files are used - https://github.com/advisories/GHSA-2464-fhr4-w9xw
Next.js: Denial of Service in App Router using Server Actions - https://github.com/advisories/GHSA-p3m5-59mp-jv5r
Next.js: Unauthenticated Remote Code Execution in `use cache` functions returning typed arrays - https://github.com/advisories/GHSA-673q-mjm6-r5xr
Next.js: Information disclosure across root params when a 'use cache' function is called through unstable_cache() - https://github.com/advisories/GHSA-mfr8-8qww-v76h
Next.js: Cache leak across root param values in nested 'use cache' functions via delayed inner stream metadata - https://github.com/advisories/GHSA-vc7v-qv4w-wrv8
Next.js: SVG rejection bypass in the image optimization - https://github.com/advisories/GHSA-7qx7-33qx-rqx2
Next.js: HttpOnly cookie exposure through internal response header on Next.js Edge runtime routes - https://github.com/advisories/GHSA-f3mh-rxg3-f5g2
Next.js: Cross-client response injection and disclosure in self-hosted Next.js applications forwarding fetched responses - https://github.com/advisories/GHSA-pc58-hwjq-p385
Next.js: Cross-user cache disclosure and poisoning in Next.js use cache with binary arguments - https://github.com/advisories/GHSA-rhh4-g77r-r9qj
fix available via `npm audit fix --force`
Will install next@16.5.3, which is outside the stated dependency range
node_modules/next

qs  2.2.5 - 6.16.0
Severity: moderate
qs array-limit bypass via bracket-key comma parsing - https://github.com/advisories/GHSA-x5fp-wj9c-mxmx
qs: Denial of Service via Attacker Controlled isBuffer - https://github.com/advisories/GHSA-4mjr-xmp4-gh2g
qs : qs.stringify with arrayFormat 'comma' throws an uncaught TypeError on array elements carrying a non-callable own toString (DoS) - https://github.com/advisories/GHSA-6pq8-jhm2-2vcw
fix available via `npm audit fix`
node_modules/qs

semver  7.0.0 - 7.8.5
Severity: moderate
node-semver has Regular Expression Denial of Service (ReDoS) in range parsing - https://github.com/advisories/GHSA-rfgr-cjwv-66j6
fix available via `npm audit fix`
node_modules/sharp/node_modules/semver

source-map-js  1.0.0 - 1.2.1
Severity: high
source-map-js allows event-loop denial of service through indexed source-map section offsets - https://github.com/advisories/GHSA-68fv-2mgg-jv7q
fix available via `npm audit fix`
node_modules/source-map-js

5 vulnerabilities (3 moderate, 1 high, 1 critical)

To address issues that do not require attention, run:
  npm audit fix

To address all issues (including breaking changes), run:
  npm audit fix --force
```

### 2.11 Frontend: `npm run build`
Comando (en `frontend/`):
```bash
npm run build
```
Código de salida: `0`
```text
npm notice run astroengine-frontend@1.0.0 build
npm notice run next build --webpack
▲ Next.js 16.3.8 (webpack)
✓ Running next.config.mjs took 13ms

⚠ The "middleware" file convention is deprecated. Please use "proxy" instead.
  Creating an optimized production build ...
⚠ The Edge Runtime is deprecated. You can use the "nodejs" runtime instead.
Browserslist: browsers data (caniuse-lite) is 8 months old.
⚠ Compiled with warnings in 26.5s

./components/pdf/register-lab-fonts.ts
Module not found: Can't resolve 'fs' in '/home/antigravity/.worktrees/ronda1-a5-clon/frontend/components/pdf'
...
  Running TypeScript ...
  Finished TypeScript in 9.1s ...
  Collecting page data using 3 workers ...
⚠ Using edge runtime on a page currently disables static generation for that page
✓ Generating static pages using 3 workers (29/29) in 906ms
  Finalizing page optimization ...
  Collecting build traces ...
(52 rutas generadas correctamente; 0 errores)
```

---

## 3. Integridad de pruebas de aceptación y suite

1. **Diff contra Fase 0 (`e6fc6ac`)**:
   - `git diff e6fc6ac -- backend/tests/test_ronda1_aceptacion.py frontend/lib/ronda1.aceptacion.test.ts` → **salida vacía** (0 líneas cambiadas).
2. **Verificación SHA-256 contra `docs/ronda1/MEGAPROMPT_RONDA1_ANTIGRAVITY.md`**:
   - `backend/tests/test_ronda1_aceptacion.py`: `f7df5e45c136c218adccfdb2a059b8b4c559fc3f0d697fa3c53a459fbc944a08` — **COINCIDE**.
   - `frontend/lib/ronda1.aceptacion.test.ts`: `81d8c8e2c1897937a60f3a428e14ed788ccf2658cef4175be84ef04e94d6fcc2` — **COINCIDE**.
3. **Ausencia de omisiones (`skip`/`xfail`/`.only`)**:
   - Escaneo con `rg` sobre todos los archivos de prueba de backend y frontend: solo existen 3 `@pytest.mark.skipif(not _has_se1(), ...)` preexistentes en `backend/tests/test_golden.py`, todos ejecutados y en verde con `EPHE_PATH=/home/antigravity/.astro-ephe` (**0 omitidas** en la corrida completa de 160 pruebas).
4. **Revisión del diff de `backend/tests/test_key_events.py` vs Fase 2 §5**:
   - `test_raw_intensity_not_clipped_and_aligned_with_timeline`: se removieron las aserciones sobre `clipped` (incluida la rama `or True`) y se exige exactamente `0.0 <= month["intensity_score"] <= 10.0` y `any(v > 10.0 for v in raw)`. **Conforme a lo autorizado**.
   - `test_key_events_recompute_within_orb`: recorre el día civil UT cada 5 minutos (`range(0, 24 * 60 + 1, 5)`) y exige `min_diff < 0.05` entre el orbe recomputado y `ev["orb"]`. **Conforme a lo autorizado**.

---

## 4. Pruebas de mutación (E1–E5)

Ejecutadas en el worktree descartable `/home/antigravity/.worktrees/ronda1-a5-mut` (desde `2faee91`), restaurando `git checkout -- .` tras cada mutación y eliminando el worktree al terminar (`git worktree remove --force`).

| ID | Corrección mutada | Mutación aplicada | Suite ejecutada | Código | Pruebas que fallaron | Resultado |
|----|-------------------|-------------------|-----------------|--------|----------------------|-----------|
| M1 | E1 (Retorno solar) | `git checkout e6fc6ac -- backend/astro/chart.py` | `test_ronda1_aceptacion.py -k e1` + `test_solar_return.py` | `1` | 4 fallas (`test_e1_retorno_solar_todo_el_zodiaco[2024..2028]`) | **DETECTADA** |
| M2a | E2 (Pasadas múltiples) | `passes.py`: `return passes[:1]` | `test_ronda1_aceptacion.py -k e2` + `test_passes.py` | `1` | `test_e2_no_se_pierde_ninguna_pasada_y_no_se_inventa`, `test_e2_marte_pasa_tres_veces` | **DETECTADA** |
| M2b | E2 (Retrogradaciones cruce año) | `transits.py`: `for yr in [start_date.year]:` | `test_ronda1_aceptacion.py -k e2` | `1` | `test_e2_retrogradaciones_cruzan_el_ano` | **DETECTADA** |
| M3 | E3 (Intensidad calibrada) | `transits.py`: `intensity = min(10.0, round(raw, 2))` | `test_ronda1_aceptacion.py -k e3` | `1` | `test_e3_lo_critico_es_poco_frecuente` | **DETECTADA** |
| M4a | E4 (Residencia backend) | `transits.py`: `tz_name = None; residence = None` | `test_ronda1_aceptacion.py -k e4` | `1` | `test_e4_eclipse_visible_segun_residencia`, `test_e4_fecha_local_de_cada_pasada` | **DETECTADA** |
| M4b | E4 (Clave de caché) | `cache.py`: quitar `res_key` de `transit_cache_key` | `test_ronda1_aceptacion.py -k payload` | `1` | `test_api_acepta_el_payload_antiguo_y_el_nuevo` | **DETECTADA** |
| M4c | E4 (Ángulos frontend) | `frontend/lib/natal-points.ts`: omitir Asc/MC (`if (false)`) | `vitest run lib/ronda1.aceptacion.test.ts` | `1` | 2 fallas en `E4 · puntos natales que se envían a /api/transits` | **DETECTADA** |
| M5a | E5 (Lunaciones/eclipses backend) | `transits.py`: desactivar exclusión de eclipses en `find_key_events` | `test_ronda1_aceptacion.py -k e5` | `1` | `test_e5_lunaciones_en_el_grado_exacto` | **DETECTADA** |
| M5b | E5 (`keyDates` frontend) | `git checkout e6fc6ac -- frontend/lib/pro/build-year-map.ts` | `vitest run lib/ronda1.aceptacion.test.ts` | `1` | 3 fallas en `E5 · fechas clave del mapa del año` | **DETECTADA** |

**9 de 9 mutaciones detectadas** por las pruebas de aceptación (0 mutantes sobrevivientes).

---

## 5. Casos borde adicionales y métricas Antes / Después

### 5.1 Batería escéptica de casos borde (`/tmp/a5_edge_cases.py`, fuera del repo, limpiado al terminar)

| Caso evaluado | Resultado | Detalle observado |
|---------------|-----------|-------------------|
| E2 con semillas adicionales (`77` y `101`, 6 cartas c/u, `2026-12-23..2027-06-23`) | **PASS** | Semilla 77: 170 pasadas, 0 discrepancias vs oráculo. Semilla 101: 163 pasadas, 0 discrepancias. |
| E3 con semillas adicionales (`77` y `101`, 40 cartas c/u) | **PASS** | Semilla 77: `>=9` 11,8 %, `<=3` 29,3 %, días `>=95` 5,4 %. Semilla 101: `>=9` 12,5 %, `<=3` 22,1 %, días `>=95` 3,9 %. |
| Ventanas que cruzan dos años (`2026-11-15..2027-02-15` y `2027-12-15..2028-01-15`) | **PASS** | `daily_load` exacto (93 y 32 días), `retro_periods` sin duplicados y dentro de ventana, 0 discrepancias en pasadas vs oráculo. |
| Retrogradación iniciada en dic del año anterior (`2024-01-01..2024-01-15`) | **PASS** | Detecta Mercurio retrógrado `2023-12-13` a `2024-01-02`. |
| Ventanas de 1 día directo (`2027-02-06` eclipse solar; `2027-01-22` Marte Rx) | **PASS** | `daily_load` = 1 elemento; detecta eclipse solar visible en Santiago (`mag=0.7073`) y pasada retrógrada de Marte (`2027-01-22T11:23:19Z`). |
| Ventanas de 1 día vía API `POST /api/transits` | **INFO (422)** | Devuelve `422` por regla preexistente `end_date > start_date` en `models.py:80` (ver Hallazgo Medio #2). |
| 12 ventanas cortas de 8 días consecutivas (`2026-12-23` en adelante) | **PASS** | 0 pasadas perdidas ni inventadas respecto al oráculo. |
| Puntos natales borde (`0.0°`, `0.001°`, `359.999°`, `179.9999°`, `180.0001°`) | **PASS** | 0 discrepancias en pasadas vs oráculo, sin duplicación en 0°/180°. |
| Residencia `Asia/Kolkata` (UTC+5:30) y `Pacific/Auckland` (UTC+12/+13) | **PASS** | 100 % de `local_date` coincide con `ZoneInfo` (13/46 pasadas adelantadas al día siguiente en Kolkata; 20/46 en Auckland); `exact_aspects_calendar` usa `local_date`; eclipse lunar `2027-02-20` visible en Kolkata (`mag=0.9266`) e invisible en Auckland. |
| Payload sin ángulos + Nodo Norte / Quirón | **PASS** | `daily_load` e `intensity_score` idénticos con y sin Nodo Norte/Quirón (`3.8 == 3.8`). Solo Ascendente sin MC selecciona grupo `sin_angulos` (ver Hallazgo Medio #3). |
| Secuencia de residencias en `/api/transits` (contaminación de caché + rate limit) | **PASS** | Secuencia Santiago → Madrid → Kolkata → sin residencia → Santiago (cache hit, 4 claves en LRU) devuelve `visible` (`True`, `False`, `False`, `None`, `True`) y `local_date` de Marte 2027-06-06 (`2027-06-05`, `2027-06-06`, `2027-06-06`, `None`, `2027-06-05`) sin mezcla. Una 6.ª petición en el mismo minuto dispara `429 Too Many Requests` (`5 per 1 minute`), confirmando que el rate limit sigue intacto. |
| Retorno solar en casos borde (`280°`, `280.5°`, `281°`, `0°`, `359.99°`, `tz_offset` `+5.5`, `+13`, `-3.5`) | **PASS** | Error angular máximo `0,00021° < 0,001°`; formato de horas válido (`HH:MM`, sin `24:00`). Nota menor sobre `birth_date` UT vs `sr_local_time` al cruzar medianoche local (ver Hallazgo Bajo #4). |

### 5.2 Métrica "Antes y después" (E3 — 40 cartas sintéticas, semilla 23, `2026-12-23` a `2027-06-23`)

| Métrica (280 meses / 7.320 días) | Base `0e731dc` (Antes) | Rama `2faee91` (Después) | Criterio E3 |
|----------------------------------|------------------------|--------------------------|-------------|
| Meses con `intensity_score >= 9` | **175 / 280 (62,50 %)** | **40 / 280 (14,29 %)** | 2 % – 20 % |
| Meses con `intensity_score <= 3` | **0 / 280 (0,00 %)** | **90 / 280 (32,14 %)** | ≥ 15 % |
| Rango observado `intensity_score` | `6,08 – 10,0` | `0,0 – 10,0` | `0,0 – 10,0` |
| Días con `percentile >= 95` | N/A (no existía) | **8,07 %** (de 7.320 días) | 2 % – 10 % |

---

## 6. Benchmark de rendimiento C4 (`0e731dc` vs `2faee91`)

- **Escenario:** 12 meses de tránsitos (`2026-12-23` a `2027-12-22`), carta sintética completa con ángulos (Sol..Plutón + Ascendente + MC, generada con semilla fija `2026`), misma máquina, subproceso Python limpio por corrida (caché 100 % vacía, incluido `_load_reference`), alternando base y rama en cada iteración.
- **Worktree base:** `/home/antigravity/.worktrees/ronda1-a5-base` (`0e731dc`, eliminado al terminar).

| Corrida | Base `0e731dc` (ms) | Rama `2faee91` sin residencia (ms) | Rama `2faee91` con `residence=America/Santiago` (ms) |
|---------|---------------------|------------------------------------|-------------------------------------------------------|
| 1 | 272,2 | 239,8 | 249,7 |
| 2 | 267,3 | 235,7 | 248,1 |
| 3 | 255,1 | 221,1 | 221,7 |
| 4 | 248,0 | 233,1 | 237,2 |
| 5 | 263,0 | 240,5 | 235,3 |
| **Mediana** | **263,0 ms** | **235,7 ms** | **237,2 ms** |
| **Razón vs base** | `1,000×` | **`0,896×`** | **`0,902×`** |

**Resultado C4 (`<= 1,5×`):** **PASA** (`0,896×`, un ~10 % más rápido que la base gracias al muestreo único de `half_day_samples` y carga perezosa de `tp_next`).

---

## 7. Revisión de diff completo (`0e731dc..2faee91`)

- **Total de archivos tocados:** 33 archivos.
  - **Propiedad de archivos (Sección 6):** **100 % conforme**. Ningún archivo fuera de la tabla de la sección 6:
    - A0 (`e6fc6ac`, `928520e`): `backend/Dockerfile`, `backend/scripts/fetch_ephe.py`, `backend/astro/cache.py`, `backend/astro/models.py`, `backend/astro/transits.py`, `backend/main.py`, `backend/tests/test_key_events.py`, `docs/ronda1/MEGAPROMPT_RONDA1_ANTIGRAVITY.md` (+ anexos en Fase 0).
    - A1 (`ce175c4`): `backend/astro/chart.py`, `backend/astro/local_sky.py`, `backend/tests/test_local_sky.py`, `backend/tests/test_solar_return.py`.
    - A2 (`e133c24`): `backend/astro/passes.py`, `backend/tests/test_passes.py`.
    - A3 (`df5cabc`): `backend/astro/calibration.py`, `backend/scripts/build_intensity_reference.py`, `backend/data/intensity_reference.json`, `backend/tests/test_calibration.py`.
    - A4 (`917fe3b`): 13 archivos bajo `frontend/**` (sin tocar `frontend/lib/ronda1.aceptacion.test.ts`).
- **Dependencias:** **0 cambios** (`diff -q` confirmó `backend/requirements.txt`, `frontend/package.json` y `frontend/package-lock.json` idénticos a `0e731dc`).
- **Secretos / PII (datos de personas reales):** **0 hallazgos**. Todas las cartas usadas en código, referencia estadística (`intensity_reference.json`) y pruebas son 100 % sintéticas (la única referencia histórica `einsteinPayload` en `BirthDataForm.tsx` ya existía en `0e731dc`).
- **Imports circulares (§5.1):** `passes.py`, `local_sky.py` y `calibration.py` no importan `transits.py`.

---

## 8. Hallazgos clasificados por gravedad

### Crítico (preexistente, fuera de alcance de Ronda 1)
1. **Vulnerabilidades críticas/altas en dependencias de producción de `frontend` (`npm audit --omit=dev --audit-level=high`):**
   - `next@16.3.8` reporta vulnerabilidades clasificadas como **critical** (RCE en Image Optimization con SVG, RCE/leak en `use cache`, DoS en Server Actions; fix sugerido `next@16.5.3`) y `source-map-js@1.0.0–1.2.1` reporta 1 vulnerabilidad **high** (DoS), además de 3 moderadas (`baseline-browser-mapping`, `qs`, `semver`).
   - **Origen:** 100 % preexistente en `0e731dc` (`package.json` y `package-lock.json` sin modificaciones). No se actualiza en esta ronda conforme a SPEC-003 §8 y §9; **se recomienda ronda dedicada de actualización de seguridad en frontend** antes de exposición comercial masiva.

### Alto
- Ninguno en el código modificado o nuevo de la Ronda 1.

### Medio
2. **Asimetría para ventanas de un día (`start_date == end_date`) entre motor y API:**
   - `calculate_transit_timeline` maneja ventanas de un día sin errores (`daily_load` de largo 1, pasadas y eclipses del día), pero `TransitRequest.validate_date_range` (`backend/astro/models.py:80`) mantiene la validación preexistente `if end <= start: raise ValueError(...)`, devolviendo `422`. No bloquea SPEC-003, pero conviene revisarlo si Ronda 3 consulta fechas puntuales vía API.
3. **Payload parcial con un solo ángulo (`Ascendente` sin `MC` o viceversa):**
   - `backend/astro/calibration.py` cumple literalmente §5.2 al elegir `sin_angulos` si no están ambos ángulos, mientras `day_load` incluye el aporte del ángulo presente (por pertenecer a `CALIBRATED_POINTS`). En el frontend `natalPointsForTransits` siempre envía ambos o ninguno, pero un consumidor externo de la API que envíe solo uno obtendrá un percentil ligeramente sesgado al alza (11 puntos evaluados contra cuantiles de 10 puntos).

### Bajo
4. **Fecha UT vs hora local en `calculate_solar_return` cuando hay cruce de medianoche local:**
   - `backend/astro/chart.py` conserva el contrato de salida (`birth_date` y `sr_ut_time` en UT; `sr_local_time` en hora local). Si el retorno ocurre cerca de medianoche UT con un huso alejado (ej. `sun_lon=280.0°` en 2027 con `tz_offset=+5.5` → `birth_date='2027-12-31'`, `sr_ut_time='22:11'`, `sr_local_time='03:41'`), no existe un campo `sr_local_date` que indique que las `03:41` locales corresponden al `2028-01-01`. Comportamiento heredado de `0e731dc`; candidato a mejora en una ronda posterior.
5. **Advertencias preexistentes en toolchain y documentación:**
   - `eslint`: 5 warnings preexistentes (0 errores). `next build`: warnings preexistentes de Next.js 16 (`middleware` → `proxy`, Edge Runtime, `fs` en `register-lab-fonts.ts`). `pytest`: 2 `DeprecationWarning` de `fastapi`/`starlette`.
   - `AGENTS.md` menciona Next.js 14 y Grok, desactualizado respecto al stack actual (Next.js 16.3.8 / React 19; fuera de alcance según §9).
