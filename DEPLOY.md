# AstroEngine Pro — Deploy & Ops (2026-08)

Guía corta y **actual**.

## Producción

| Capa | URL | Plataforma |
|------|-----|------------|
| Frontend | https://astro-engineering.vercel.app | Vercel (root dir: `frontend`) |
| **Backend API (real)** | **https://astroengine-backend.onrender.com** | Render Docker (`render.yaml`, service name) |
| Host corto (⚠️ stub) | https://astroengine.onrender.com | Responde `/health` `{"status":"ok"}` pero **404 en `/api/*`** (2026-08-03) |

> **Verificación 2026-08:** el FE en Vercel proxya correctamente carta/calendario (200). El host API real es `astroengine-backend.onrender.com` (`{"status":"ok","service":"astroengine-backend"}` + `/api/calendar` 200). Si se desea el host corto como canónico, hay que apuntarlo al mismo servicio Render o deprecarlo.

## Publicar el sitio privado, paso a paso

Hazlo en este orden. Las claves se crean en tu equipo con `openssl rand -hex 32` (una distinta para cada una) y no se escriben en el repositorio ni en un chat.

1. **Render**, servicio `astroengine-backend`, *Environment*: `BACKEND_PROXY_KEY` = clave 1. Revisa que `FRONTEND_URL` sea `https://astro-engineering.vercel.app`.
2. **Vercel**, *Settings → Environment Variables*, ambiente *Production*: `BACKEND_PROXY_KEY` = la misma clave 1; `OWNER_ACCESS_KEY` = clave 2, la que escribirás para entrar; `SESSION_SECRET` = clave 3; `NEXT_PUBLIC_LEGAL_NAME` y `NEXT_PUBLIC_SUPPORT_EMAIL`.
3. Unir `release/v1-comercial` a `main`. Render y Vercel publican solos.
4. Espera a que ambos digan que terminaron. Render tarda más; mientras tanto el sitio puede dar errores.
5. Abre el sitio en una ventana privada: debe pedir la clave. Entra, crea tu carta, abre los 6 meses y descarga un respaldo en **Mis cartas**.

Si algo sale mal: *Rollback*, más abajo.

## Variables de entorno

### Render (backend) — obligatorias

| Variable | Valor | Notas |
|----------|-------|-------|
| `ENV` | `production` | En `render.yaml` |
| `EPHE_PATH` | `/usr/share/swisseph/ephe` | En `render.yaml` |
| `FRONTEND_URL` | `https://astro-engineering.vercel.app` | **Manual** (sync: false). Sin trailing slash. |
| `BACKEND_PROXY_KEY` | secreto compartido con Vercel | **Manual** (sync: false). Obligatorio en `ENV=production`. Sin él (o si no coincide con Vercel) el API responde 403 a todo excepto `GET /health`. |

### Render — opcionales

| Variable | Valor | Notas |
|----------|-------|-------|
| `ALLOWED_ORIGINS` | origen extra exacto | Solo si hace falta un preview/admin adicional |
| `SENTRY_DSN` | DSN del proyecto Sentry | Fail-soft: sin DSN la app arranca |
| `SENTRY_ENVIRONMENT` | `production` | Default = valor de `ENV` |
| `SENTRY_TRACES_SAMPLE_RATE` | `0.05` | Opcional |

### Vercel (frontend) — obligatorias

| Variable | Valor | Notas |
|----------|-------|-------|
| `NEXT_PUBLIC_API_URL` | `https://astroengine-backend.onrender.com` | **Sin trailing slash. No localhost en prod.** Root dir: `frontend`. Debe ser el host que sirve `/api/*` (no el stub corto). Si falta, `next.config.mjs` usa este valor. El build **falla** si `VERCEL_ENV=production` y apunta a localhost o a `astroengine.onrender.com`. |
| `BACKEND_PROXY_KEY` | el mismo secreto que en Render | Server-only. Lo manda el proxy Next como `X-Astro-Proxy-Key`. |
| `NEXT_PUBLIC_SITE_URL` | `https://astro-engineering.vercel.app` | Dirección del sitio (`lib/site.ts`). |
| `NEXT_PUBLIC_LEGAL_NAME` | responsable del sitio | Se ve en los textos legales. No va en el repositorio. |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | correo de contacto | Igual que el anterior. Si falta uno, se ve el aviso de borrador. |

### Vercel — opcionales

| Variable | Valor | Notas |
|----------|-------|-------|
| `BACKEND_URL` | misma URL del BE | Server-only en proxies; si falta, usa `NEXT_PUBLIC_API_URL` |
| `NEXT_PUBLIC_SENTRY_DSN` | DSN frontend | Fail-soft |
| `NEXT_PUBLIC_SENTRY_ENVIRONMENT` | `production` | Opcional |
| `SITE_URL` | (opcional) | Alias server-side de `NEXT_PUBLIC_SITE_URL` |

### Vercel — sitio privado (obligatorias para usarlo)

| Variable | Valor | Notas |
|----------|-------|-------|
| `OWNER_ACCESS_KEY` | mínimo 32 caracteres | La clave que se escribe en `/acceso`. Límite: 10 intentos por hora. |
| `SESSION_SECRET` | mínimo 32 caracteres, distinta de la anterior | Firma la sesión, que dura 30 días. Cambiarla cierra todas las sesiones. |

- **Con las dos puestas,** todas las páginas llevan a `/acceso` y las rutas `/api/*` responden 401 sin sesión. Solo quedan abiertas `/acceso`, `/api/auth/owner`, `/api/health` y `/robots.txt`.
- **En producción, si falta alguna,** el sitio queda cerrado para todos.
- **En local, sin claves,** queda abierto.

Las variables de pagos, correo y analítica (`STRIPE_*`, `LEMONSQUEEZY_*`, `PRO_MODE`, `BILLING_PROVIDER`, `DATA_ENC_KEY`, `CHART_PEPPER`, `CRON_SECRET`, `RESEND_*`, `NEXT_PUBLIC_POSTHOG_*`) ya no se usan y se pueden quitar.

> **Hueco humano:** este repo no puede leer los dashboards de Vercel/Render. Verificar en UI que los valores de prod coinciden con la tabla. No inventar secrets.

## Auditoría live 2026-08-12

Verificado contra producción (no contra dashboards):

| Check | Resultado |
|-------|-----------|
| `GET /` Vercel | 200 |
| `GET https://astroengine-backend.onrender.com/health` | 200 `{"status":"ok","service":"astroengine-backend"}` (~22s en cold start) |
| `GET https://astroengine.onrender.com/health` | 200 stub `{"status":"ok"}` — **no usar como API** |
| `POST /api/chart` vía proxy (Santiago 1990-05-15 14:30) | 200; Sol Tauro, ASC Virgo |
| `GET /api/calendar?year=2026&month=8` | 200 |
| `GET /api/mundane/countries` | 200 |
| Headers FE | CSP, nosniff, DENY, Referrer-Policy, Permissions-Policy |

Cold start: keepalive cada 10 min + ping `/api/health` al abrir el sitio (una vez por pestaña).

## Keepalive anti cold-start

- Workflow: `.github/workflows/keepalive.yml`
- Cron: cada 10 min → `GET https://astroengine-backend.onrender.com/health`
- Best-effort (`|| true`): no alarma si falla

## Checklist pre-deploy

1. [ ] `release/v1-comercial` con CI verde (pytest + verify_corpus + pip-audit + lint + typecheck + vitest + i18n + interp + npm audit high + build + e2e + gitleaks)
2. [ ] Render: `FRONTEND_URL` exacto del FE de prod
3. [ ] Render + Vercel: **el mismo** `BACKEND_PROXY_KEY` **antes** de promover el deploy (si falta, 403 en `/api/*`)
4. [ ] Vercel: `NEXT_PUBLIC_API_URL` del BE de prod (sin `/` final) y `NEXT_PUBLIC_SITE_URL`
5. [ ] (Opcional) Sentry DSN BE + FE configurados
6. [ ] No hay secrets en el código ni en commits

## Checklist post-deploy

```bash
# Infra
curl -sI https://astro-engineering.vercel.app | head -n 20
curl -s https://astroengine-backend.onrender.com/health
# Esperado: {"status":"ok","service":"astroengine-backend"}

# Headers de seguridad (FE)
curl -sI https://astro-engineering.vercel.app | grep -iE "content-security-policy|x-content-type|x-frame|referrer-policy|permissions-policy"

# Sitio privado: sin sesión, el cálculo debe responder 401
curl -s -o /dev/null -w '%{http_code}\n' -X POST "https://astro-engineering.vercel.app/api/chart"

# API directa: GET /health (sin proxy key). POST /api/* en production = 403 sin X-Astro-Proxy-Key.
curl -s https://astroengine-backend.onrender.com/health
```

### UI manual

- `/acceso` con la clave → `/nueva` → calcular carta
- Tránsitos de una carta guardada
- `/semestre` de una carta. En otro navegador, sin clave, debe pedir entrar
- ES/EN sin claves rotas
- Consola: cero errores propios de la app

## Rollback

| Capa | Cómo |
|------|------|
| **Vercel** | Deployments → deployment anterior → **Promote to Production** |
| **Render** | Service → Events / Manual Deploy → redeploy del commit anterior, o rollback del deploy en el dashboard |
| **Git** | `git revert` del merge del PR de hardening y push a `main` (dispara redeploy) |

## Rate limits (prod)

| Ruta | Límite |
|------|--------|
| `GET /health` | sin límite (AD-10) |
| `POST /api/chart` | 20/min |
| `POST /api/transits` | 5/min |
| `POST /api/solar-return` | 10/min |
| `POST /api/council` | 10/min |
| `POST /api/history` | 5/min |
| `POST /api/mundane` | 5/min |
| `GET /api/mundane/countries` | 10/min |
| `GET /api/calendar` | 10/min |

**No martillar producción** para probar 429.

## Módulos sagrados (no romper)

- Carta natal, tránsitos, retorno solar, geopolítica, calendario
- i18n ES/EN (paridad de claves)
- Swiss Ephemeris / precisión ±0.05° y `verify_corpus`
