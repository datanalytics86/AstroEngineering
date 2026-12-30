# AstroEngine — guía para agentes

Sitio que calcula cartas natales con Swiss Ephemeris y responde: **¿qué fechas de los próximos 6 meses debo marcar?** Las contrasta con BaZi y numerología. Es una lectura simbólica para planificar, no un pronóstico.

Lee también `AGENTS.md` (flujo de trabajo), `DEPLOY.md` (variables y despliegue) y `docs/consejo/` (reglas y fuentes de BaZi y numerología).

## Stack

- **Backend:** Python 3.11, FastAPI, pyswisseph, slowapi. Render (Docker, `render.yaml`).
- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind, Node 24. Vercel (carpeta `frontend`).
- **CI:** `.github/workflows/ci.yml`: backend, imagen de Render, frontend, navegador y gitleaks. **Vercel informa aparte:** revisa también su resultado en el commit.

## Ramas

- `main` es producción: Vercel y Render publican desde ahí. No se toca sin permiso explícito del dueño.
- `release/v1-comercial` reúne lo aprobado. El trabajo nuevo va en `v1/*`.

## Mapa del código

| Dónde | Qué hay |
|---|---|
| `backend/astro/chart.py`, `aspects.py`, `houses.py`, `timezone.py` | Carta natal, retorno solar y hora local a UTC |
| `backend/astro/transits.py`, `passes.py`, `calibration.py`, `local_sky.py` | Tránsitos, pasadas exactas, carga diaria y eclipses visibles |
| `backend/astro/bazi.py`, `numerology.py` | Consejo. Tablas en `backend/data/bazi.json` |
| `backend/astro/mundane.py`, `national.py`, `calendar.py` | Astrología mundial y calendario. Sin pantalla propia, pero los eclipses, las guías y `verify_corpus.py` los usan |
| `frontend/app/semestre/[id]` y `components/semester` | Pantalla principal de 6 meses |
| `frontend/lib/semester.ts`, `council.ts`, `hitlog.ts` | Fechas clave, síntesis y registro de aciertos. Módulos puros |
| `backend/astro/backtest.py`, `frontend/lib/facts.ts`, `app/hechos` | Diario de hechos y comparación con el azar. El servidor nunca recibe los hechos |
| `frontend/lib/sources.ts`, `app/fuentes` | Resumen en pantalla de `docs/consejo/fuentes.md`. Se cambian juntos |
| `frontend/lib/storage.ts` | Todo lo guardado en el navegador, y su respaldo |
| `frontend/middleware.ts`, `lib/auth`, `app/acceso` | Sitio privado: quién entra, límites y cabeceras de seguridad |

## Comandos

```bash
# Backend, desde la raíz
python backend/scripts/fetch_ephe.py          # descarga los .se1 en EPHE_PATH
python -m pytest backend/tests -q
(cd backend && python scripts/verify_corpus.py)
(cd backend && uvicorn main:app --reload --port 8000)

# Frontend, desde frontend/
npm ci && npm run dev
npm test && npm run typecheck && npm run lint && npm run check:i18n && npm run check:interp
npm run build && npx playwright test
```

## Lo que no hay que olvidar

1. **Efemérides por hilo.** Swiss Ephemeris guarda la ruta en cada hilo. El pool de `main.py` la fija al crear cada uno; sin eso las cartas salen sin Quirón.
2. **Clave entre servidores.** Con `ENV=production` el backend responde 403 sin `X-Astro-Proxy-Key`. Toda llamada desde Next usa `proxyHeaders()`.
3. **Fechas `YYYY-MM-DD`.** Se leen con `parseLocalDate`. `new Date("2027-06-13")` muestra el día anterior en Chile.
4. **BaZi.** Año y mes se deciden en UTC con el Sol real, nunca con hora de Pekín.
5. **El consejo no cambia fechas.** La astrología occidental las marca; el BaZi da el tono del mes; la numerología es contexto.
6. **Lo guardado que no se puede recalcular** (cartas, residencia, sexo, registro de aciertos y hechos) nunca se borra para hacer espacio.
7. **Sitio de una persona.** No hay pagos ni cuentas. Con `OWNER_ACCESS_KEY` y `SESSION_SECRET` todo pide entrar; en producción, sin ellas queda cerrado.
8. **Latitudes altas.** Placidus falla sobre 66°: `houses.py` pasa a signos enteros.
9. **Repo público.** Ningún dato de nacimiento, resultado ni captura de personas reales.
10. **La prueba no se ajusta.** Ningún peso, orbe ni umbral se cambia mirando los hechos del dueño.
11. **Textos.** Todo lo visible va en `es.ts` y `en.ts`, con las mismas claves.

## Decisiones vigentes

- Numerología de la escuela Phillips. Sexo opcional. Día chino desde la medianoche solar.
- El producto de pago se retiró el 28-12-2026. El sitio es para uso del dueño y para contrastar hechos con el pronóstico.
- Textos legales con nombre y correo, tomados de Vercel.
- El detalle de cada ronda está en `docs/ronda1`, `docs/ronda2`, `docs/ronda3`, `docs/ronda4` y `docs/v1/DECISIONS.md`.
