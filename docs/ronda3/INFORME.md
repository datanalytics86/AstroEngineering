# Informe final — Ronda 3: El consejo (SPEC-005)

**Rama:** `v1/ronda3-consejo` · **Base:** `release/v1-comercial` @ `02ceadc` · **Fecha:** 2026-12-28
**Veredicto de A4 (verificador independiente, clon limpio @ `7390b50`):** **APROBADO** (C1–C7 en verde).

---

## 1. Qué cambió por agente

| Agente | Rama / Commit | Archivos | Resumen |
|---|---|---|---|
| **A0** | `v1/ronda3-consejo` (`a6b1701`, `7390b50`) | 5 anexos instalados, `frontend/lib/locales/{es,en}.ts`, `docs/consejo/README.md`, `docs/ronda3/INFORME.md` | Instalación y verificación SHA-256 de anexos; esqueletos iniciales; 51 claves `council.*` (708 en paridad ES/EN) + sexo opcional en `privacy.p3`; actualización de estado en `docs/consejo/README.md`; integración de ramas. |
| **A1** | `v1/ronda3-a1` (`0f3fc66` → `50c85e8`) | `backend/astro/bazi.py`, `backend/astro/numerology.py`, `backend/astro/models.py` (solo adiciones), `backend/main.py`, `backend/tests/test_bazi_horario.py` | Motor puro BaZi (`compute_bazi` con Swiss Ephemeris `solcross_ut`/`time_equ`, tablas desde `backend/data/bazi.json`, doble llamada a `resolve_birth_instant` para preservar `ambiguous_dst`/`nonexistent_dst` sin tocar `timezone.py`, fechas históricas aceptadas); numerología Phillips (`compute_numerology`); `POST /api/council` (`10/minute`, validación 1800–2200 en `CouncilRequest`, cero datos de nacimiento en logs); 4 pruebas DST en Santiago + comprobación manual ±10 min de Lì Chūn 2026. |
| **A2** | `v1/ronda3-a2` (`c196dd4` → `f334d38`) | `frontend/lib/council.ts`, `frontend/lib/hitlog.ts`, `frontend/lib/storage.ts` | Módulos puros de síntesis/textos (`council-corpus.json`), registro de aciertos (`syncLog`, `dueQuestions`, `answerLog`, `logSummary`, `logCsv`) y persistencia (`astro_council_v1`, `astro_sex_`, `astro_log_v1`; `pruneStorage` nunca borra sexo ni registro; `deleteChart` limpia todo). |
| **A3** | `v1/ronda3-a3` (`54fe044` → `b5eb897`) | `frontend/components/semester/{CouncilSection.tsx,council.module.css,SemesterView.tsx,semester.module.css,format.ts}`, `frontend/app/semestre/[id]/page.tsx`, `frontend/app/api/council/route.ts`, `frontend/middleware.ts` (+1 línea), `frontend/e2e/consejo.spec.ts`, `frontend/e2e/semestre.spec.ts` (solo mock) | Sección `El consejo` solo con Pro, línea `BaZi` en tarjeta abierta, petición posterior a `/api/transits`, cambio de sexo sin recalcular tránsitos, registro de aciertos con ceguera estricta en HTML, proxy `/api/council` (`10/min`) y 12 pruebas E2E nuevas (desktop + mobile). |
| **A4** | clon limpio (`~/.worktrees/ronda3-a4-clon`) | Ninguno (solo lectura) | Sección 8 completa, 3 cartas sintéticas contra backend/frontend reales (incluyendo cambio de residencia a Tokio), equivalencia exacta `buildSemester` `02ceadc` vs `7390b50` (C4), 8 capturas 1280/390 px dark/light, casos límite, `gitleaks` y auditoría de logs del servidor. |

---

## 2. Salida de controles (Sección 8 y seguridad)

| Control | Base (`02ceadc`) | Final (`v1/ronda3-consejo`) | Resultado |
|---|---|---|---|
| `python docs/ronda3/anexos/instalar.py --check` | 5/5 ok (anexos instalados) | `ok` en los 5 anexos | **PASS** |
| `pytest backend/tests -q` | 165 passed | **223 passed**, 2 warnings (165 base + 54 aceptación + 4 DST) | **PASS** |
| `backend/scripts/verify_corpus.py` | 54/54 PASS | **54/54 PASS** (FAIL: 0) | **PASS** |
| `frontend` `npm test` (vitest) | 74 passed | **96 passed** (74 base + 22 aceptación) | **PASS** |
| `npm run typecheck` (`tsc --noEmit`) | 0 errores | **0 errores** | **PASS** |
| `npm run lint` (`eslint .`) | 0 errores, 5 warnings | **0 errores**, 5 warnings (preexistentes) | **PASS** |
| `npm run check:i18n` | 657 claves | **708 claves** en paridad ES/EN | **PASS** |
| `npm run check:interp` | PASS | **PASS** | **PASS** |
| `npm audit --omit=dev --audit-level=high` | 0 vulnerabilidades | **0 vulnerabilidades** | **PASS** |
| `npm run build` (`next build --webpack`) | OK (30 rutas) | **OK** (31 rutas, incluye `/api/council`) | **PASS** |
| `npx playwright test` (desktop + mobile) | 20 passed | **32 passed** (20 base + 12 de `consejo.spec.ts`) | **PASS** |
| `git diff --stat 02ceadc` (motor occidental) | vacío | **vacío** | **PASS** |
| `git diff 02ceadc -- backend/astro/models.py \| grep '^-[^-]'` | vacío | **vacío** (solo adiciones) | **PASS** |
| `gitleaks git .` (8.24.3) | 0 fugas | **0 fugas** | **PASS** |
| Auditoría de logs del servidor (`POST /api/council`) | — | Solo `event=council.compute.success duration_ms=...` (0 datos personales) | **PASS** |

---

## 3. Diferencias visuales frente a `referencia-consejo.html` (C5)

Las 8 capturas (`1280×900` y `390×844`, `dark` y `light`, app real vs referencia) se adjuntan en el chat (no en el repo). La composición, jerarquía, grilla 3×3, pilares y contraste coinciden sin desborde horizontal. Diferencias menores observadas:

1. **Tipografía de la referencia offline:** `referencia-consejo.html` abierto vía `file://` sin Google Fonts CDN cae a `Georgia`/`system-ui`; el sitio real renderiza `Fraunces` e `IBM Plex Sans` locales.
2. **Color del tono `Parejo`:** el sitio usa el token existente `--ink-3` en lugar del `--foco` local de la referencia (regla de no copiar colores crudos); sigue legible en ambos temas.
3. **Tarjeta abierta y pie:** en la app real la línea `BaZi` va dentro de la tarjeta completa de Ronda 2 (con columna de fecha), y el pie de SPEC-005 se suma encima del pie de SPEC-004 y del `SiteFooter` global.
4. **Estado del registro en la captura real:** la carta sintética real (28-12-2026) no tenía tramos vencidos, por lo que muestra el estado vacío con la fecha de primera pregunta en lugar de una pregunta activa.

---

## 4. Hallazgos fuera de alcance

- **[Medio — Preexistente en `02ceadc`] Error de hidratación React `#418` en `/en/*`:** `frontend/lib/i18n.tsx` (sin cambios en Ronda 3) inicializa en `"es"` durante SSR y cambia a `"en"` al hidratar en cliente. El contenido final en inglés de `El consejo` se muestra completo y correcto. Mejora futura: inyectar `initialLang` desde el servidor a `LanguageProvider`.
- **[Bajo — UX] Doble clic rápido de mouse (`dblclick`, ~10 ms) sobre `Sí` con ≥2 preguntas vencidas:** `hitLogRef` impide duplicar respuestas para un mismo tramo, pero al re-renderizar en <10 ms el segundo clic responde a la pregunta siguiente. Mejora futura: añadir `key={currentQuestion.id}` y un breve enfriamiento (~250 ms).
- **[Info — Operativo preexistente]:** arrancar `next start` con `-H 127.0.0.1` provoca doble ejecución de `NextResponse.rewrite` en `middleware.ts` para `/en/*`; sin `-H` y en Vercel opera con normalidad.

---

## 5. Qué no se pudo verificar

- **Despliegue real en Vercel y Render** (prohibido por el alcance de la ronda).
- **Contraste cruzado con un segundo motor de BaZi escrito aparte** (mencionado en §2 regla 5 como verificación posterior externa).
- **Fuentes de Google Fonts online en `referencia-consejo.html`:** el entorno de verificación corre sin descarga externa de fuentes para el archivo HTML estático de referencia.
