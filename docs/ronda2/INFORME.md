# Informe Final — Ronda 2 (SPEC-004 v1.1: Tus próximos 6 meses)

**Rama:** `v1/ronda2-integracion` (base `release/v1-comercial` @ `b9aa427`) · **Veredicto A5 (clon limpio `5fa1d93`):** **APROBADO (C1–C6 PASAN)**.

## 1. Qué cambió por agente

- **A0 (`fabc34e`):** `docs/ronda2/MEGAPROMPT_RONDA2_ANTIGRAVITY.md` (v1.1), anexos A/B/C verificados por SHA-256, esqueletos iniciales, 67 claves i18n (`semester.*`, `residence.*`, `owner.*`) en `frontend/lib/locales/{es,en}.ts`, actualización de versión del stack en `AGENTS.md` (Next.js 16 + React 19) e informe final.
- **A1 (`c4fe0d3`, merge `219c65d`):** `frontend/lib/semester.ts` — lógica pura (§5.1–§5.4): `addDays`, `todayIn`, `semesterWindow`, `buildSemester`, `previewSemester` (`PREVIEW_DAYS = 30`), `adviceFor`, `backgroundCopy`, `contactSentence`, `resolveResidence` y `semesterRequest` (siempre 182 días).
- **A2 (`4374b83`, merge `90ad2c8`):** `frontend/lib/storage.ts` (`saveResidence`/`loadResidence`, `saveSemester`/`loadSemester`, limpieza en `deleteChart`, protección de residencia en `pruneStorage`), `frontend/components/ResidencePicker.tsx` (combobox accesible con `/api/places`) y toggle reversible de `No sé la hora` en `frontend/components/BirthDataForm.tsx`.
- **A4 (`64232b8`, merge `d6f6244`):** `frontend/lib/auth/owner.ts` (comparación en tiempo constante sobre SHA-256, requiere `OWNER_ACCESS_KEY >= 32` y `SESSION_SECRET >= 32`), `frontend/app/api/auth/owner/route.ts`, `frontend/app/acceso/{layout,page}.tsx` (`noindex`), soporte `isOwnerSession` en `frontend/app/api/pro/entitlements/route.ts`, límite `10/h` en `frontend/middleware.ts` y documentación en `DEPLOY.md`.
- **A3 (`e7f6464`, merge `5fa1d93`):** `frontend/app/semestre/layout.tsx` (`noindex`), `frontend/app/semestre/[id]/page.tsx`, `frontend/components/semester/{SemesterView.tsx,format.ts,semester.module.css}`, botón en `frontend/app/carta/[id]/page.tsx`, enlace en `frontend/app/transitos/[id]/page.tsx` y `frontend/e2e/semestre.spec.ts` (desktop + mobile).
- **A5 (clon limpio `/home/antigravity/.worktrees/ronda2-a5-clon`):** sin ediciones en código; verificó C1–C6, levantó backend y frontend reales con 5 cartas sintéticas (11/11 coincidencias exactas UI ↔ `exact_passes.local_date`), comparó Pro vs sin Pro, tomó capturas a 1280/390 px en ambos temas y corrió `gitleaks 8.24.3`.

## 2. Antes y después

| Métrica / Capacidad | Antes (`b9aa427`) | Después (`v1/ronda2-integracion`) |
|---|---|---|
| Pruebas de aceptación Ronda 2 (Anexo A) | 0 pasan (módulos inexistentes) | **30/30 pasan** (sin modificar anexos) |
| Suite unitaria frontend (`npm test`) | 39 passed (10 archivos) | **69 passed** (11 archivos) |
| Suite backend (`pytest backend/tests -q`) | 161 passed | **161 passed** (`backend/` sin cambios) |
| E2E Playwright (`desktop` + `mobile`) | 12 passed (`smoke.spec.ts`) | **20 passed** (`smoke.spec.ts` + `semestre.spec.ts`) |
| `npm audit --omit=dev --audit-level=high` | 0 vulnerabilidades | **0 vulnerabilidades** (0 deps nuevas) |
| `gitleaks 8.24.3` (`gitleaks git .`) | 0 fugas | **0 fugas** |
| Pantalla `/semestre/[id]`, residencia por carta y acceso dueño | Inexistentes | Operativos en ES/EN, dark/light, 1280 y 390 px |

## 3. Salida resumida de la Sección 8 (verificada por A5 en clon limpio)

- `pytest backend/tests -q`: **161 passed**, 2 warnings (`30.97 s`)
- `git diff --stat b9aa427 -- backend`: **vacío**
- `npm ci`: `added 500 packages` (`15 s`)
- `npm test`: **11 archivos · 69 passed** (`1.80 s`)
- `npm run typecheck`: `tsc --noEmit` → **0 errores**
- `npm run lint`: **0 errores**, 5 warnings preexistentes
- `npm run check:i18n`: **OK (657 claves en ambos idiomas)**
- `npm run check:interp`: **PASS**
- `npm audit --omit=dev --audit-level=high`: **found 0 vulnerabilities**
- `npm run build`: `Next.js 16.5.3 (webpack)` → **OK (30/30 páginas)**
- `npx playwright test`: **20 passed** (`9.2 s`, proyectos `desktop` y `mobile`)
- SHA-256 anexos A/B/C: `f702697d…`, `3eba4049…`, `67e31626…` (**intactos**)

## 4. Diferencias con la referencia (`docs/ronda2/referencia-seis-meses.html`)

- **Chrome global (esperado):** la app incluye `NavHeader`, el pie global del sitio y `Volver a la carta`, ausentes en el HTML autocontenido de referencia.
- **Truncamiento leve en desktop (`1280px`):** pares largos como `Júpiter y Ascendente` se truncan a `Júpiter y Ascende...` por el ancho fijo de `128px` de la columna en `.row`.
- Tipografía, jerarquía, colores por tono (`--ember`, `--accent`, `--ink-3`), banda vertical de ventana, histograma diario (desktop) y de 26 barras semanales (móvil), filtros y temas claro/oscuro coinciden con la referencia, con 0 desbordes horizontales. *(Capturas entregadas en el chat, fuera del repo).*

## 5. Hallazgos fuera de alcance

- **Medio:** error de hidratación React `#418` en `/en/semestre/[id]` heredado del patrón preexistente de `LanguageProvider` (`frontend/lib/i18n.tsx`, que inicializa `"es"` en SSR y lee `<html lang="en">` en cliente). No rompe el render ni deja textos sin traducir.
- **Bajo:** (1) truncamiento de `Júpiter y Ascendente` en columna de `128px` a 1280 px; (2) doble clic rápido en `¿Vives en otro lugar?` puede caer sobre el botón `Cancelar` recién montado del selector; (3) `NavHeader`/`Providers` dispara un ping `/api/health` que registra error de consola cuando no hay backend levantado (mitigado en E2E con mock).

## 6. Lo que no se pudo verificar

- **CI remoto en GitHub Actions y despliegue en Vercel/Render:** no se ha ejecutado `git push` (Parada 3 activa).
- **Configuración real de `OWNER_ACCESS_KEY` en Vercel:** verificada localmente con claves ficticias en memoria (`404`/`401`/`200` + `entitlements`), pendiente de configurar por el dueño en producción.
