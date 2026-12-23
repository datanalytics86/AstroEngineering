# Informe Final — Ronda 1 (SPEC-003: Motor de fechas confiable)

## 1. Resultado

**Cumple 100 % con los criterios C1–C5** (verificación independiente de A5 en clon limpio aprobada sin bloqueantes).
Para el usuario, el retorno solar funciona todo el año sin errores 500, las pasadas retrógradas y retrogradaciones que cruzan año aparecen completas con fecha local, la intensidad mensual distingue meses realmente críticos de meses tranquilos, los ángulos natales se envían cuando se conoce la hora y las lunaciones/eclipses apuntan al grado exacto sin duplicarse ni quedar recortados del mapa del año.

---

## 2. Tabla C1–C5

| # | Criterio | Estado | Evidencia |
|---|----------|--------|-----------|
| **C1** | Las 13 pruebas de aceptación de backend y las 6 de frontend pasan sin modificarlas | **PASA** | `git diff e6fc6ac -- backend/tests/test_ronda1_aceptacion.py frontend/lib/ronda1.aceptacion.test.ts` vacío; SHA-256 intactos (`f7df5e45…44a08` y `81d8c8e2…6fcc2`). Aceptación backend **13/13 passed** (`24.38 s`), aceptación frontend **6/6 passed** (`14 ms`). |
| **C2** | El resto de la suite sigue verde (base: 119 backend con efemérides, 25 frontend) | **PASA** | Backend completo **160 passed, 0 failed, 0 skipped** (`30.92 s`), `verify_corpus.py` **54/54 PASS**, `pip_audit` **0 vulnerabilidades**. Frontend: `npm ci`, `npm test` **35/35 passed** (9 archivos), `typecheck` OK, `lint` **0 errores / 5 warnings preexistentes**, `check:i18n` OK (590 claves), `check:interp` OK, `npm run build` OK (código 0). |
| **C3** | La API acepta el payload antiguo sin cambios | **PASA** | `test_api_acepta_el_payload_antiguo_y_el_nuevo` PASSED y secuencia adicional de A5 con 5 llamadas multi-residencia (sin residencia, Santiago, Madrid, Kolkata, repetición Santiago con cache hit, `tz_name` inválida → `422`). |
| **C4** | 12 meses de tránsitos ≤ 1,5× el tiempo de la base en la misma máquina | **PASA** | Benchmark 5 corridas en subprocesos limpios con caché vacía (`2026-12-23`..`2027-12-22`, carta sintética con ángulos): base `0e731dc` mediana **263,0 ms** vs rama `2faee91` mediana **235,7 ms (0,896×)** sin residencia y **237,2 ms (0,902×)** con `America/Santiago`. Es ~10 % más rápido que la base. |
| **C5** | Un verificador independiente (A5) confirma lo anterior desde un clon limpio | **PASA** | Clon limpio `/home/antigravity/.worktrees/ronda1-a5-clon` (`v1/ronda1-a5`, commit `4182dc0`). 9/9 mutaciones E1–E5 detectadas (0 sobrevivientes), casos borde sin fallas funcionales, diff completo dentro de §6, 0 dependencias nuevas, 0 secretos ni PII. Informe completo en `docs/ronda1/VERIFICACION.md`. |

---

## 3. Tabla E0–E5

| Defecto | Commits | Archivos | Pruebas que lo cubren |
|---------|---------|----------|-----------------------|
| **E0** · Efemérides fijadas | `e6fc6ac` | `backend/scripts/fetch_ephe.py`, `backend/Dockerfile` | Descarga real con SHA-256 verificado (`sepl_18.se1`, `semo_18.se1`, `seas_18.se1`) + 160 pruebas de backend con `EPHE_PATH`. |
| **E1** · Retorno solar | `ce175c4` (A1), merge `d468fb0` | `backend/astro/chart.py`, `backend/tests/test_solar_return.py` | `test_e1_retorno_solar_todo_el_zodiaco` (4 años × 48 longitudes = 192 casos) + 5 pruebas unitarias en `test_solar_return.py`. |
| **E2** · Pasadas exactas y retrogradaciones | `e133c24` (A2), merge `df87763`, `928520e` (A0) | `backend/astro/passes.py`, `backend/tests/test_passes.py`, `backend/astro/transits.py`, `backend/astro/models.py` | `test_e2_no_se_pierde_ninguna_pasada_y_no_se_inventa`, `test_e2_marte_pasa_tres_veces`, `test_e2_retrogradaciones_cruzan_el_ano` + 8 pruebas en `test_passes.py`. |
| **E3** · Intensidad calibrada | `df5cabc` (A3), merge `b4f7997`, `928520e` (A0) | `backend/astro/calibration.py`, `backend/scripts/build_intensity_reference.py`, `backend/data/intensity_reference.json`, `backend/tests/test_calibration.py`, `backend/astro/transits.py`, `backend/astro/models.py`, `backend/tests/test_key_events.py` | `test_e3_lo_critico_es_poco_frecuente` + 11 pruebas en `test_calibration.py` + `test_raw_intensity_not_clipped_and_aligned_with_timeline`. |
| **E4** · Ángulos, residencia y cielo local | `ce175c4` (A1), `928520e` (A0), `917fe3b` (A4), merge `2faee91` | `backend/astro/local_sky.py`, `backend/astro/models.py`, `backend/astro/cache.py`, `backend/astro/transits.py`, `backend/main.py`, `frontend/lib/types.ts`, `frontend/lib/natal-points.ts`, `frontend/components/BirthDataForm.tsx`, `frontend/app/carta/[id]/page.tsx`, `frontend/app/transitos/[id]/page.tsx`, `frontend/lib/pro/load-year-map.ts`, `frontend/lib/storage.ts`, `frontend/lib/locales/{es,en}.ts`, `frontend/lib/year-map.ts` | `test_e4_angulos_generan_transitos`, `test_e4_eclipse_visible_segun_residencia`, `test_e4_fecha_local_de_cada_pasada`, `test_api_acepta_el_payload_antiguo_y_el_nuevo`, `test_local_sky.py`, 3 pruebas E4 en `ronda1.aceptacion.test.ts` y 3 en `storage.test.ts`. |
| **E5** · Lunaciones exactas y `keyDates` | `ce175c4` (A1), `928520e` (A0), `917fe3b` (A4), merge `2faee91` | `backend/astro/local_sky.py`, `backend/astro/transits.py`, `backend/tests/test_key_events.py`, `frontend/lib/pro/build-year-map.ts`, `frontend/lib/pro/build-year-map.test.ts` | `test_e5_lunaciones_en_el_grado_exacto`, `test_key_events_recompute_within_orb`, `test_local_sky.py`, 3 pruebas E5 en `ronda1.aceptacion.test.ts` y 2 en `build-year-map.test.ts`. |

---

## 4. Antes y después

| Métrica | Antes (`0e731dc`) | Después (`v1/ronda1-integracion`) |
|---------|-------------------|-----------------------------------|
| Fallas de aceptación backend | **12 fallan**, 1 pasa (de 13) | **0 fallan**, **13 pasan** |
| Fallas de aceptación frontend | Fallo de import (`@/lib/natal-points` inexistente) | **0 fallan**, **6 pasan** |
| Meses con `intensity_score >= 9` (40 cartas semilla 23, `2026-12-23`..`2027-06-23`, 280 meses) | **62,50 %** (175/280; `<= 3`: 0,00 %) | **14,29 %** (40/280; `<= 3`: 32,14 %; días `>= p95`: 8,07 %) |
| Tiempo 12 meses de tránsitos (mediana de 5 corridas, caché vacía) | **263,0 ms** | **235,7 ms** sin residencia (**0,896×**) · **237,2 ms** con residencia (**0,902×**) |

---

## 5. Hallazgos fuera de alcance, por gravedad

### Crítico (preexistente en `0e731dc`, sin cambios de paquetes en esta ronda)
- **`npm audit --omit=dev --audit-level=high` reporta 1 vulnerabilidad crítica y 1 alta en producción** (ya presentes en `0e731dc`, `package.json` y `package-lock.json` sin modificaciones): `next@16.3.8` (crítica; fix disponible `next@16.5.3`) y `source-map-js` (alta), además de 3 moderadas (`baseline-browser-mapping`, `qs`, `semver`). Se recomienda priorizar una ronda chore de actualización de seguridad en frontend.

### Alto
- Ninguno.

### Medio
1. **Asimetría en ventanas de 1 día (`start_date == end_date`):** `calculate_transit_timeline` las calcula correctamente, pero `TransitRequest` (`backend/astro/models.py`) rechaza `end <= start` con HTTP `422` (comportamiento heredado de `0e731dc`). Revisar si la Ronda 3 necesita consultar un día puntual por API.
2. **Carga parcial si un cliente externo envía solo un ángulo (`Ascendente` sin `MC` o viceversa):** `calibration.py` selecciona la curva `sin_angulos` (§5.2), pero `day_load` sí suma el ángulo enviado, introduciendo un sesgo leve al alza. No ocurre desde el frontend porque `natalPointsForTransits` envía ambos o ninguno.
3. **Compartir carta sin hora (`frontend/lib/share.ts`):** `encodeSharePayload` / `decodeSharePayload` aún no serializan `birth_time_known`; al abrir un enlace `?share=...` de una carta con hora desconocida se asumiría hora conocida.

### Bajo
1. **`calculate_solar_return` y cruce de medianoche local:** `birth_date` refleja la fecha UT mientras `sr_local_time` está en hora local, sin campo `sr_local_date` (heredado de `0e731dc`).
2. **UI de `exact_passes` y `chart.pro.intensity.explain`:** `TransitTimeline.tsx` y `TransitYearTimeline.tsx` siguen marcando solo `exact_date` (primera pasada); `chart.pro.intensity.explain` existe en `es.ts`/`en.ts` pero no está referenciada en UI; y en `BirthDataForm.tsx` activar "No sé mi hora" aún no ofrece toggle para desactivarlo.
3. **Duplicación controlada de `TRANSIT_PLANETS`:** replicada en `backend/astro/calibration.py` para evitar importar `transits.py`; conviene moverla a `aspects.py` en una limpieza futura.
4. **Mantenimiento / documentación:** `AGENTS.md` menciona Next.js 14 (el repo usa Next.js 16.3.8 y React 19); `npm ci` advirtió 2 scripts bloqueados (`esbuild`, `unrs-resolver`, sin impacto en pruebas ni build); 5 warnings preexistentes de ESLint, warnings de Next.js build (`middleware` → `proxy`, Edge Runtime, `fs` en `register-lab-fonts.ts`) y 2 `DeprecationWarning` de `fastapi`/`starlette` en `pytest`.

---

## 6. Lo que no se pudo verificar

- **Construcción de la imagen Docker (`backend/Dockerfile`):** no se ejecutó `docker build` dentro del entorno de verificación (los 3 URLs del commit `cae9ecd4b201544d85e411aced17660932514d43` y sus SHA-256 sí fueron verificados en vivo mediante `backend/scripts/fetch_ephe.py`).
- **CI remoto en GitHub Actions y despliegue en Vercel / Render:** prohibido hacer push hasta la Parada 3, por lo que no se disparó todavía el workflow de CI en ramas `v1/**`.
- **Nota de metodología sobre worktrees:** este entorno remoto solo admite `invoke_subagent` con `Workspace: "inherit"`; se mantuvo el aislamiento estricto creando worktrees manuales de Git en `/home/antigravity/.worktrees/ronda1-{a1..a4}` y un clon independiente en `/home/antigravity/.worktrees/ronda1-a5-clon`, auditando `git diff --name-only e6fc6ac...<rama>` antes de cada fusión.

---

## 7. Comandos listos para el push y comparación en GitHub (🛑 NO ejecutados)

```bash
# Desde /home/antigravity/datanalytics86/AstroEngineering (rama v1/ronda1-integracion)
git push -u origin v1/ronda1-integracion
```

Enlace para comparar en GitHub una vez autorizado y ejecutado el push:
- https://github.com/datanalytics86/AstroEngineering/compare/release/v1-comercial...v1/ronda1-integracion
