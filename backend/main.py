"""
AstroEngine Pro — Backend API
FastAPI + pyswisseph
"""

import asyncio
import os
import time
import logging
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from typing import Any, Callable

import swisseph as swe
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.gzip import GZipMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from astro.models import (
    HistoryRequest, HistoryResponse,
    BirthData, TransitRequest, ChartResponse, TransitResponse, SolarReturnRequest,
    MundaneRequest, MundaneResponse, CountryInfo, CalendarResponse, PlaceHit,
    CouncilRequest, CouncilResponse,
)
from astro.chart import EPHE_PATH, calculate_natal_chart, calculate_solar_return, detect_ephe_mode
from astro.transits import calculate_transit_timeline
from astro.mundane import build_mundane_forecast
from astro.national import NATIONAL_CHARTS, compute_national_planets
from astro.calendar import compute_daily_calendar
from astro.places import get_index
from astro.cache import transit_lru, transit_cache_key
from astro.backtest import load_history
from astro.bazi import compute_bazi
from astro.numerology import compute_numerology

logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

_env = os.getenv("ENV", "development")
_PROXY_KEY = (os.getenv("BACKEND_PROXY_KEY") or os.getenv("BACKEND_INTERNAL_SECRET") or "").strip()
_MAX_BODY = 64 * 1024
_COMPUTE_TIMEOUT = float(os.getenv("COMPUTE_TIMEOUT_SEC", "30"))
_COMPUTE_SLOTS = int(os.getenv("COMPUTE_SLOTS", "2"))
_WEB_CONCURRENCY = int(os.getenv("WEB_CONCURRENCY", "1"))

# Un pool por proceso. N workers uvicorn = N pools (documentado AD-07).
# Swiss Ephemeris guarda la ruta por hilo: sin esto, los hilos de cálculo usan Moshier y omiten Quirón.
_compute_pool = ThreadPoolExecutor(
    max_workers=max(2, _COMPUTE_SLOTS),
    thread_name_prefix="compute",
    initializer=swe.set_ephe_path,
    initargs=(EPHE_PATH,),
)
_compute_sem = asyncio.Semaphore(_COMPUTE_SLOTS)


# ── Observabilidad fail-soft (Sentry opcional) ────────────────────────────────

def _init_sentry() -> bool:
    """Inicializa Sentry si hay DSN; nunca crashea la app si falta o falla."""
    dsn = (os.getenv("SENTRY_DSN") or "").strip()
    if not dsn:
        logger.warning(
            "SENTRY_DSN no configurado; telemetría de errores desactivada (fail-soft)"
        )
        return False
    try:
        import sentry_sdk

        sentry_sdk.init(
            dsn=dsn,
            environment=os.getenv("SENTRY_ENVIRONMENT", _env),
            traces_sample_rate=float(os.getenv("SENTRY_TRACES_SAMPLE_RATE", "0.05")),
            send_default_pii=False,
        )
        logger.info("Sentry inicializado (environment=%s)", os.getenv("SENTRY_ENVIRONMENT", _env))
        return True
    except Exception as exc:  # noqa: BLE001 — fail-soft obligatorio
        logger.warning("Sentry init falló (fail-soft): %s", exc)
        return False


_SENTRY_ENABLED = _init_sentry()


def _track(event: str, **fields: Any) -> None:
    """Log estructurado + breadcrumb Sentry. Sin PII de cartas (sin fecha/hora/coords completas)."""
    safe_parts = " ".join(f"{k}={v}" for k, v in fields.items())
    logger.info("event=%s %s", event, safe_parts)
    if not _SENTRY_ENABLED:
        return
    try:
        import sentry_sdk

        sentry_sdk.add_breadcrumb(
            category="compute",
            message=event,
            data={k: v for k, v in fields.items()},
            level="error" if event.endswith(".error") else "info",
        )
        if event.endswith(".error"):
            sentry_sdk.capture_message(event, level="error")
    except Exception:  # noqa: BLE001
        pass


def _capture_exc(exc: BaseException) -> None:
    if not _SENTRY_ENABLED:
        return
    try:
        import sentry_sdk

        sentry_sdk.capture_exception(exc)
    except Exception:  # noqa: BLE001
        pass


def signed_client_ip(request: Request) -> str:
    """IP del hop de Vercel firmada por el proxy; fallback a REMOTE_ADDR."""
    forwarded = (request.headers.get("x-astro-client-ip") or "").strip()
    if forwarded:
        return forwarded.split(",")[0].strip()
    return get_remote_address(request)


limiter = Limiter(key_func=signed_client_ip)


@asynccontextmanager
async def lifespan(app: FastAPI):
    mode = detect_ephe_mode()
    logger.info(
        "startup ephe.mode=%s workers=%s compute_slots=%s env=%s",
        mode, _WEB_CONCURRENCY, _COMPUTE_SLOTS, _env,
    )
    try:
        get_index().load()
    except Exception as exc:  # noqa: BLE001
        logger.warning("places load failed (fail-soft): %s", exc)
    yield
    _compute_pool.shutdown(wait=False)


app = FastAPI(
    title="AstroEngine Pro API",
    description="API de cálculos astrológicos con Swiss Ephemeris",
    version="1.0.0",
    docs_url="/docs" if _env != "production" else None,
    redoc_url="/redoc" if _env != "production" else None,
    openapi_url="/openapi.json" if _env != "production" else None,
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)
app.add_middleware(GZipMiddleware, minimum_size=500)


@app.middleware("http")
async def security_gates(request: Request, call_next):
    """Body ≤ 64 KB + proxy firmado en production (excepto GET /health)."""
    path = request.url.path
    if not (request.method == "GET" and path == "/health"):
        cl = request.headers.get("content-length")
        if cl:
            try:
                if int(cl) > _MAX_BODY:
                    return JSONResponse(status_code=413, content={"detail": "Payload too large"})
            except ValueError:
                return JSONResponse(status_code=400, content={"detail": "Invalid Content-Length"})
        if _env == "production":
            provided = (request.headers.get("x-astro-proxy-key") or "").strip()
            if not _PROXY_KEY or provided != _PROXY_KEY:
                return JSONResponse(status_code=403, content={"detail": "Forbidden"})
    return await call_next(request)


# CORS: en production solo FRONTEND_URL (+ ALLOWED_ORIGINS exactos). Sin regex abierta.


def build_cors_config(
    env: str,
    frontend_url: str = "",
    extra_origins: str = "",
) -> tuple[list[str], str | None]:
    """Construye allow_origins y allow_origin_regex según entorno.

    Production: solo orígenes exactos (FRONTEND_URL + ALLOWED_ORIGINS).
    Development: localhost + FRONTEND_URL + regex de Codespaces.
    """
    fe = (frontend_url or "").strip().rstrip("/")
    extras = [o.strip().rstrip("/") for o in (extra_origins or "").split(",") if o.strip()]

    if env == "production":
        origins: list[str] = []
        if fe:
            origins.append(fe)
        origins.extend(extras)
        return origins, None

    origins = ["http://localhost:3000", "http://localhost:3001"]
    if fe:
        origins.append(fe)
    origins.extend(extras)
    return origins, r"https://(.*\.app\.github\.dev|.*\.github\.dev)"


_frontend_url = (os.getenv("FRONTEND_URL") or "").strip()
_extra = os.environ.get("ALLOWED_ORIGINS", "")
allow_origins, _allow_origin_regex = build_cors_config(_env, _frontend_url, _extra)
if _env == "production" and not allow_origins:
    logger.warning(
        "ENV=production sin FRONTEND_URL/ALLOWED_ORIGINS: CORS sin orígenes permitidos"
    )

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_origin_regex=_allow_origin_regex,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


async def run_compute(fn: Callable[..., Any], *args: Any, **kwargs: Any) -> Any:
    """Ejecuta cómputo CPU en threadpool con semáforo y timeout 30 s (H-04)."""
    async with _compute_sem:
        loop = asyncio.get_running_loop()
        try:
            return await asyncio.wait_for(
                loop.run_in_executor(_compute_pool, lambda: fn(*args, **kwargs)),
                timeout=_COMPUTE_TIMEOUT,
            )
        except asyncio.TimeoutError as exc:
            raise HTTPException(status_code=504, detail="Cálculo agotó el tiempo") from exc


@app.get("/health")
def health():
    """Sin rate limit (AD-10). Render health check cada ~5 s en Starter."""
    return {"status": "ok", "service": "astroengine-backend"}


@app.exception_handler(Exception)
async def generic_exception_handler(request: Request, exc: Exception):
    logger.error("Unhandled error: %s", exc, exc_info=True)
    _capture_exc(exc)
    return JSONResponse(status_code=500, content={"detail": "Error interno del servidor"})


@app.get("/api/places", response_model=list[PlaceHit])
@limiter.limit("30/minute")
def get_places(request: Request, q: str = "", lang: str = "es", limit: int = 8):
    """Búsqueda de ciudades (GeoNames). Cache-Control 1 día."""
    if len((q or "").strip()) < 2:
        raise HTTPException(status_code=422, detail="q mínimo 2 caracteres")
    lang = "en" if lang == "en" else "es"
    hits = get_index().search(q, lang=lang, limit=limit)
    return JSONResponse(
        content=hits,
        headers={"Cache-Control": "public, max-age=86400"},
    )


@app.post("/api/chart", response_model=ChartResponse)
@limiter.limit("20/minute")
async def get_chart(request: Request, body: BirthData):
    """
    Calcula la carta natal completa.
    - 12 planetas (Sol → Quirón)
    - 12 casas (Placidus, fallback Whole Sign para latitudes extremas)
    - Ascendente y MC
    - Todos los aspectos mayores y menores entre planetas
    """
    t0 = time.perf_counter()
    birth_year = (body.birth_date or "")[:4]
    try:
        result = await run_compute(calculate_natal_chart, body.model_dump())
        duration_ms = int((time.perf_counter() - t0) * 1000)
        _track("chart.compute.success", duration_ms=duration_ms, birth_year=birth_year)
        return result
    except HTTPException:
        raise
    except Exception as exc:
        duration_ms = int((time.perf_counter() - t0) * 1000)
        logger.error("Chart calculation error: %s", exc)
        _track("chart.compute.error", duration_ms=duration_ms, birth_year=birth_year)
        _capture_exc(exc)
        raise HTTPException(status_code=500, detail="Error en cálculo de carta")


@app.post("/api/transits", response_model=TransitResponse)
@limiter.limit("5/minute")
async def get_transits(request: Request, body: TransitRequest):
    """
    Calcula tránsitos futuros de planetas lentos (Júpiter → Marte)
    contra los planetas natales provistos.
    Incluye fechas exactas de aspecto, duración en orbe, y timeline mensual.
    """
    t0 = time.perf_counter()
    natal = [p.model_dump() for p in body.natal_planets]
    residence = body.residence.model_dump() if body.residence is not None else None
    cache_key = transit_cache_key(
        natal, body.start_date, body.end_date, body.latitude, body.longitude, residence
    )
    cached = transit_lru.get(cache_key)
    if cached is not None:
        _track("transits.compute.cache_hit", planet_count=len(body.natal_planets))
        return cached
    try:
        result = await run_compute(
            calculate_transit_timeline,
            natal,
            body.start_date,
            body.end_date,
            body.latitude,
            body.longitude,
            residence,
        )
        transit_lru.set(cache_key, result)
        duration_ms = int((time.perf_counter() - t0) * 1000)
        _track(
            "transits.compute.duration_ms",
            duration_ms=duration_ms,
            planet_count=len(body.natal_planets),
        )
        return result
    except HTTPException:
        raise
    except Exception as exc:
        duration_ms = int((time.perf_counter() - t0) * 1000)
        logger.error("Transit calculation error: %s", exc)
        _track("transits.compute.error", duration_ms=duration_ms)
        _capture_exc(exc)
        raise HTTPException(status_code=500, detail="Error en cálculo de tránsitos")


@app.post("/api/solar-return", response_model=ChartResponse)
@limiter.limit("10/minute")
async def get_solar_return(request: Request, body: SolarReturnRequest):
    """
    Calcula la carta de retorno solar para el año dado.
    Encuentra el momento exacto en que el Sol regresa a su posición natal.
    """
    t0 = time.perf_counter()
    try:
        result = await run_compute(
            calculate_solar_return,
            body.natal_sun_longitude,
            body.year,
            body.latitude,
            body.longitude,
            body.timezone_offset,
            body.name,
        )
        duration_ms = int((time.perf_counter() - t0) * 1000)
        _track("solar_return.compute.success", duration_ms=duration_ms, year=body.year)
        return result
    except HTTPException:
        raise
    except Exception as exc:
        duration_ms = int((time.perf_counter() - t0) * 1000)
        logger.error("Solar return calculation error: %s", exc)
        _track("solar_return.compute.error", duration_ms=duration_ms, year=body.year)
        _capture_exc(exc)
        raise HTTPException(status_code=500, detail="Error en retorno solar")


@app.get("/api/mundane/countries", response_model=list[CountryInfo])
@limiter.limit("10/minute")
def get_mundane_countries(request: Request):
    """
    Lista los países disponibles para el modo "impacto por país" (cartas
    nacionales, tradición de Campion) — fuente única de verdad para el
    frontend, que la usa para poblar los chips de selección de país.
    """
    return [
        {"id": c["id"], "name_es": c["name_es"], "name_en": c["name_en"]}
        for c in NATIONAL_CHARTS.values()
    ]


@app.post("/api/mundane", response_model=MundaneResponse)
@limiter.limit("5/minute")
async def get_mundane(request: Request, body: MundaneRequest):
    """
    Análisis de astrología mundial (geopolítica): configuraciones de cuerpos
    lentos (aspectos e ingresos de signo) en el rango dado, análogos históricos
    por firma astrológica, síntesis temática e impactos sobre una carta natal
    si se proveen natal_planets, o sobre una carta nacional si se provee
    country (mutuamente excluyentes). Interpretación analógica cíclica, no
    predicción de hechos futuros.
    """
    t0 = time.perf_counter()
    mode = "country" if body.country else ("natal" if body.natal_planets else "world")
    try:
        natal_planets = [p.model_dump() for p in body.natal_planets]
        national_planets = None
        national_chart_note = None
        if body.country:
            chart = NATIONAL_CHARTS[body.country]
            national_planets = await run_compute(compute_national_planets, body.country)
            national_chart_note = {"es": chart["chart_note_es"], "en": chart["chart_note_en"]}

        result = await run_compute(
            build_mundane_forecast,
            body.start_date,
            body.end_date,
            natal_planets or None,
            national_planets,
        )
        if national_planets is not None:
            result["national_planets"] = national_planets
            result["national_chart_note"] = national_chart_note
        duration_ms = int((time.perf_counter() - t0) * 1000)
        _track("mundane.compute.success", duration_ms=duration_ms, mode=mode)
        return result
    except HTTPException:
        raise
    except Exception as exc:
        duration_ms = int((time.perf_counter() - t0) * 1000)
        logger.error("Mundane calculation error: %s", exc)
        _track("mundane.compute.error", duration_ms=duration_ms, mode=mode)
        _capture_exc(exc)
        raise HTTPException(status_code=500, detail="Error en análisis mundial")


@app.get("/api/calendar", response_model=CalendarResponse)
@limiter.limit("10/minute")
async def get_calendar(request: Request, year: int, month: int):
    """
    Calendario astrológico diario: mes solicitado + los 2 meses siguientes.
    Resumen día a día (Luna, Sol, eventos) con astronomía computada en vivo.
    """
    if not (2020 <= year <= 2035):
        raise HTTPException(status_code=422, detail="Año fuera del rango soportado (2020-2035)")
    if not (1 <= month <= 12):
        raise HTTPException(status_code=422, detail="Mes inválido (1-12)")
    t0 = time.perf_counter()
    try:
        months = await run_compute(compute_daily_calendar, year, month, 3)
        duration_ms = int((time.perf_counter() - t0) * 1000)
        _track("calendar.compute.duration_ms", duration_ms=duration_ms, year=year, month=month)
        return {"months": months}
    except HTTPException:
        raise
    except Exception as exc:
        duration_ms = int((time.perf_counter() - t0) * 1000)
        logger.error("Calendar calculation error: %s", exc)
        _track("calendar.compute.error", duration_ms=duration_ms, year=year, month=month)
        _capture_exc(exc)
        raise HTTPException(status_code=500, detail="Error en calendario astrológico")


@app.post("/api/history", response_model=HistoryResponse)
@limiter.limit("5/minute")
async def get_history(request: Request, body: HistoryRequest):
    """Carga diaria de años pasados con los dos métodos. No recibe ni guarda hechos."""
    try:
        points = [p.model_dump() for p in body.natal_planets]
        return await run_compute(load_history, points, body.start_date, body.end_date)
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Error en historial de carga: %s", type(exc).__name__)
        _capture_exc(exc)
        raise HTTPException(status_code=500, detail="Error en historial de carga")


@app.post("/api/council", response_model=CouncilResponse)
@limiter.limit("10/minute")
async def get_council(request: Request, body: CouncilRequest):
    """
    Calcula el consejo (BaZi con términos solares reales y numerología Phillips).
    No registra datos de nacimiento en logs.
    """
    t0 = time.perf_counter()
    try:
        payload = body.model_dump()
        bazi = await run_compute(compute_bazi, payload)
        numerology = compute_numerology(body.birth_date)
        duration_ms = int((time.perf_counter() - t0) * 1000)
        _track("council.compute.success", duration_ms=duration_ms)
        return {"bazi": bazi, "numerology": numerology}
    except HTTPException:
        raise
    except Exception as exc:
        duration_ms = int((time.perf_counter() - t0) * 1000)
        logger.error("Error en cálculo de consejo: %s", type(exc).__name__)
        _track("council.compute.error", duration_ms=duration_ms)
        _capture_exc(exc)
        raise HTTPException(status_code=500, detail="Error en cálculo de consejo")
