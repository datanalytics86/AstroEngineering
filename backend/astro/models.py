from pydantic import BaseModel, Field, StringConstraints, field_validator, model_validator
from typing import Annotated, Literal, Optional
from datetime import date
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from .national import NATIONAL_CHART_IDS

NameStr = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
ShortStr = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)]
TzNameStr = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]


# ── Input Models ──────────────────────────────────────────────────────────────

class BirthData(BaseModel):
    name: NameStr
    birth_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$", description="YYYY-MM-DD")
    birth_time: str = Field(..., pattern=r"^\d{2}:\d{2}$", description="HH:MM (hora local)")
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    timezone_offset: float = Field(..., ge=-14, le=14, description="UTC offset en horas, ej: -4 para Chile")
    tz_name: Optional[TzNameStr] = Field(
        default=None,
        description="IANA tz (America/Santiago). Si se omite, timezone_offset es el ajuste manual.",
    )

    @field_validator("birth_date")
    @classmethod
    def validate_birth_date(cls, v: str) -> str:
        try:
            d = date.fromisoformat(v)
            if not (1800 <= d.year <= 2200):
                raise ValueError("Año fuera del rango soportado (1800-2200)")
        except ValueError as e:
            raise ValueError(f"Fecha inválida: {e}")
        return v


class NatalPlanetIn(BaseModel):
    """Validación mínima de un planeta natal recibido del frontend.
    El frontend envía objetos `PlanetPosition` completos (symbol, sign, casa,
    etc.); pydantic v2 ignora por defecto los campos extra no declarados aquí
    (solo se usan `name`/`longitude` en el resto del backend), así que esos
    objetos siguen pasando sin cambios en el consumidor."""
    name: ShortStr
    longitude: float = Field(ge=0, lt=360)


class Residence(BaseModel):
    """Ubicación y zona horaria de residencia para visibilidad local y fechas locales."""
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    tz_name: TzNameStr = Field(..., description="Zona horaria IANA de residencia, ej: America/Santiago")

    @field_validator("tz_name")
    @classmethod
    def validate_tz_name(cls, v: str) -> str:
        try:
            ZoneInfo(v)
        except (ZoneInfoNotFoundError, KeyError, ValueError) as exc:
            raise ValueError(f"Zona horaria IANA inválida: {v}") from exc
        return v


class TransitRequest(BaseModel):
    natal_planets: list[NatalPlanetIn] = Field(..., min_length=1, max_length=20)
    start_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    end_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    residence: Optional[Residence] = None

    @model_validator(mode="after")
    def validate_date_range(self) -> "TransitRequest":
        try:
            start = date.fromisoformat(self.start_date)
            end   = date.fromisoformat(self.end_date)
        except ValueError as e:
            raise ValueError(f"Formato de fecha inválido: {e}")
        if end <= start:
            raise ValueError("end_date debe ser posterior a start_date")
        if (end - start).days > 366:
            raise ValueError("Rango máximo de tránsitos: 366 días (12 meses)")
        return self


class HistoryRequest(BaseModel):
    """Años completos hacia atrás para contrastar hechos con el pronóstico."""
    natal_planets: list[NatalPlanetIn] = Field(..., min_length=1, max_length=20)
    start_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    end_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")

    @model_validator(mode="after")
    def validate_date_range(self) -> "HistoryRequest":
        start = date.fromisoformat(self.start_date)
        end = date.fromisoformat(self.end_date)
        if end <= start:
            raise ValueError("end_date debe ser posterior a start_date")
        if start.year < 1900 or end.year > 2100 or end.year - start.year > 60:
            raise ValueError("Rango máximo: 60 años, entre 1900 y 2100")
        return self


class HistoryMethod(BaseModel):
    load: list[float]
    percentile: list[float]


class HistoryResponse(BaseModel):
    start_date: str
    methods: dict[str, HistoryMethod]


class MundaneRequest(BaseModel):
    start_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    end_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    natal_planets: list[NatalPlanetIn] = Field(default_factory=list, max_length=20)
    # Modo "impacto por país": id de una carta nacional (ver astro/national.py).
    # Mutuamente excluyente con natal_planets (ver validate_date_range abajo).
    country: Optional[str] = None

    @field_validator("country")
    @classmethod
    def validate_country(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v not in NATIONAL_CHART_IDS:
            raise ValueError(f"País desconocido: {v}")
        return v

    @model_validator(mode="after")
    def validate_date_range(self) -> "MundaneRequest":
        try:
            start = date.fromisoformat(self.start_date)
            end   = date.fromisoformat(self.end_date)
        except ValueError as e:
            raise ValueError(f"Formato de fecha inválido: {e}")
        if end <= start:
            raise ValueError("end_date debe ser posterior a start_date")
        if (end - start).days > 1100:
            raise ValueError("Rango máximo de análisis mundial: ~3 años (1100 días)")
        if self.country and self.natal_planets:
            raise ValueError("country y natal_planets son mutuamente excluyentes")
        return self


# ── Output Models ─────────────────────────────────────────────────────────────

class PlanetPosition(BaseModel):
    name: str
    symbol: str
    longitude: float
    sign: str
    sign_symbol: str
    degree_in_sign: float
    degree_display: str
    house: int
    retrograde: bool
    speed: float


class HouseCusp(BaseModel):
    number: int
    cusp_longitude: float
    sign: str
    degree_display: str


class AnglePoint(BaseModel):
    longitude: float
    sign: str
    degree_display: str


class Aspect(BaseModel):
    planet1: str
    planet2: str
    aspect_name: str
    aspect_symbol: str
    exact_angle: float
    actual_angle: float
    orb: float
    applying: bool
    nature: str


class ChartResponse(BaseModel):
    name: str
    birth_date: str
    birth_time: str
    latitude: float
    longitude: float
    timezone_offset: float
    tz_name: Optional[str] = None
    utc_offset_used: Optional[float] = None
    tz_warning: Optional[str] = None
    chart_warning: Optional[str] = None
    planets: list[PlanetPosition]
    houses: list[HouseCusp]
    ascendant: AnglePoint
    midheaven: AnglePoint
    aspects: list[Aspect]


class ExactPass(BaseModel):
    utc: str
    local_date: Optional[str] = None
    retrograde: bool = False


class TransitEvent(BaseModel):
    transit_planet: str
    transit_longitude: float
    transit_sign: str
    transit_retrograde: bool = False
    natal_planet: str
    natal_longitude: float
    aspect_name: str
    orb: float
    applying: bool
    exact_date: Optional[str] = None
    exact_passes: list[ExactPass] = []
    enters_orb: str
    leaves_orb: str
    nature: str
    importance: str
    score: float


class SkyPlanet(BaseModel):
    name: str
    symbol: str
    longitude: float
    sign: str
    sign_symbol: str
    degree_in_sign: float
    degree_display: str
    retrograde: bool
    speed: float


class MonthlyForecast(BaseModel):
    month: str
    transits_active: list[TransitEvent]
    intensity_score: float
    dominant_theme: str
    theme_summary: str = ""
    life_areas_affected: list[str] = []
    sky: list[SkyPlanet] = []


class ExactAspectEvent(BaseModel):
    date: str
    transit_planet: str
    aspect: str
    natal_planet: str
    interpretation_key: str


class RetroPeriod(BaseModel):
    planet: str
    symbol: str
    start_date: str  # estación retrógrada, YYYY-MM-DD
    end_date: str    # estación directa, YYYY-MM-DD
    start_sign: str
    end_sign: str
    days: int


class DailyLoad(BaseModel):
    date: str
    load: float
    percentile: float


class KeyEvent(BaseModel):
    date: str
    kind: Literal["eclipse_solar", "eclipse_lunar", "lunation"]
    natal: str
    orb: float
    visible: Optional[bool] = None
    magnitude: Optional[float] = None


class TransitResponse(BaseModel):
    current_transits: list[TransitEvent]
    timeline: list[MonthlyForecast]
    exact_aspects_calendar: list[ExactAspectEvent]
    retro_periods: list[RetroPeriod] = []
    raw_intensity: list[float] = []
    daily_load: list[DailyLoad] = []
    key_events: list[KeyEvent] = []


class PlaceHit(BaseModel):
    id: str
    name: str
    admin1: str
    country_code: str
    country_name: str
    lat: float
    lon: float
    tz: str
    population: int


# ── Solar Return ───────────────────────────────────────────────────────────────

class SolarReturnRequest(BaseModel):
    natal_sun_longitude: float = Field(..., ge=0, lt=360)
    year: int = Field(..., ge=1900, le=2100)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    timezone_offset: float = Field(..., ge=-14, le=14)
    name: str = Field(default="", max_length=100)


# ── Mundane (astrología mundial / geopolítica) ─────────────────────────────────

class MundaneSkyBody(BaseModel):
    name: str
    symbol: str
    longitude: float
    sign: str
    sign_symbol: str
    degree_in_sign: float
    degree_display: str
    retrograde: bool
    speed: float


class MundaneAnalog(BaseModel):
    id: str
    date: str
    region: str
    tags: list[str]
    sky: list[MundaneSkyBody]
    match_type: str = "exact"  # "exact" | "phase" (misma pareja, otra fase del ciclo)
    event_aspect: Optional[str] = None  # aspecto real del evento histórico (firmas de aspecto)


class NatalImpact(BaseModel):
    config_id: str
    natal_planet: str
    body: str
    aspect: str
    orb: float
    importance: str


class AlignmentComponent(BaseModel):
    """Uno de los aspectos de par que compone un alineamiento multi-planeta."""
    bodies: list[str]
    aspect: str
    exact_date: str
    orb: float


class MundaneConfiguration(BaseModel):
    id: str
    exact_date: str
    kind: str  # "aspect" | "ingress" | "trigger" | "eclipse" | "alignment"
    bodies: list[str]
    aspect: Optional[str] = None
    sign: Optional[str] = None
    longitudes: dict[str, float]
    signature: dict
    sky: list[MundaneSkyBody]
    analogs: list[MundaneAnalog] = []
    themes: list[str] = []  # temas agregados de los análogos de ESTA configuración
    window_start: Optional[str] = None  # disparadores/alineamientos: primer día/fecha exacta relevante
    window_end: Optional[str] = None    # disparadores/alineamientos: último día/fecha exacta relevante
    eclipse_type: Optional[str] = None      # eclipses: "solar" | "lunar"
    eclipse_subtype: Optional[str] = None   # eclipses: "total" | "anular" | "parcial" | "penumbral"
    components: Optional[list[AlignmentComponent]] = None  # alineamientos: aspectos de par que lo componen
    alignment_degree: Optional[float] = None  # alineamientos: grado-en-signo común, si todos coinciden (±2.5°)


class CyclicIndexPoint(BaseModel):
    month: str   # "YYYY-MM"
    value: float  # suma de separaciones angulares (0-180°) de los 10 pares lentos


# ── Impacto por país (cartas nacionales, tradición de Campion) ────────────────

class CountryInfo(BaseModel):
    id: str
    name_es: str
    name_en: str


class NationalChartNote(BaseModel):
    es: str
    en: str


class MundaneResponse(BaseModel):
    start_date: str
    end_date: str
    configurations: list[MundaneConfiguration]
    probable_themes: list[str]
    natal_impacts: list[NatalImpact] = []
    cyclic_index: list[CyclicIndexPoint] = []
    # Modo "impacto por país": impactos de las configuraciones sobre la carta
    # nacional, sus posiciones planetarias (para el anillo de la rueda) y una
    # nota bilingüe sobre la carta usada. Vacíos/None si no se pidió `country`.
    national_impacts: list[NatalImpact] = []
    national_planets: list[PlanetPosition] = []
    national_chart_note: Optional[NationalChartNote] = None


# ── Calendario astrológico diario ────────────────────────────────────────────

class CalendarEvent(BaseModel):
    type: str  # "ingress" | "moon_phase" | "station" | "aspect" | "eclipse"
    body: Optional[str] = None
    bodies: Optional[list[str]] = None
    sign: Optional[str] = None
    phase: Optional[str] = None
    station: Optional[str] = None  # "retrograde" | "direct"
    aspect: Optional[str] = None
    orb: Optional[float] = None
    eclipse_type: Optional[str] = None
    eclipse_subtype: Optional[str] = None


class CalendarBodyPos(BaseModel):
    sign: str
    degree_in_sign: float
    longitude: Optional[float] = None


class CalendarFastPos(BaseModel):
    name: str
    sign: str
    degree_in_sign: float
    retrograde: bool = False


class CalendarSlowSegment(BaseModel):
    name: str
    sign: str
    from_date: str
    to_date: str
    retrograde_mid: bool = False


class CalendarDay(BaseModel):
    date: str
    moon: CalendarBodyPos
    sun: CalendarBodyPos
    events: list[CalendarEvent] = []
    fast: list[CalendarFastPos] = []


class CalendarMonth(BaseModel):
    year: int
    month: int
    days: list[CalendarDay]
    slow: list[CalendarSlowSegment] = []


class CalendarResponse(BaseModel):
    months: list[CalendarMonth]


# ── El consejo (BaZi y numerología Phillips, SPEC-005) ───────────────────────

def _validate_iso_date_in_range(v: str, label: str) -> date:
    """Valida que la fecha ISO exista y su año esté entre 1800 y 2200."""
    try:
        parsed = date.fromisoformat(v)
    except ValueError as exc:
        raise ValueError(f"{label} inválida: {exc}") from exc
    if not (1800 <= parsed.year <= 2200):
        raise ValueError(f"{label} fuera del rango soportado (1800-2200)")
    return parsed


def _validate_iana_tz(v: Optional[str]) -> Optional[str]:
    """Valida una zona horaria IANA opcional."""
    if v is None:
        return None
    try:
        ZoneInfo(v)
    except (ZoneInfoNotFoundError, KeyError, ValueError) as exc:
        raise ValueError(f"Zona horaria IANA inválida: {v}") from exc
    return v


class CouncilRequest(BaseModel):
    """Solicitud del consejo (sin nombre, ciudad ni latitud)."""
    birth_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    birth_time: str = Field(..., pattern=r"^\d{2}:\d{2}$")
    birth_time_known: bool = True
    longitude: float = Field(..., ge=-180, le=180)
    timezone_offset: float = Field(..., ge=-14, le=14)
    tz_name: Optional[TzNameStr] = None
    sex: Optional[Literal["F", "M"]] = None
    residence_tz: Optional[TzNameStr] = None
    start_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    end_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")

    @field_validator("birth_date")
    @classmethod
    def validate_council_birth_date(cls, v: str) -> str:
        _validate_iso_date_in_range(v, "birth_date")
        return v

    @field_validator("birth_time")
    @classmethod
    def validate_council_birth_time(cls, v: str) -> str:
        hh, mm = map(int, v.split(":"))
        if not (0 <= hh <= 23 and 0 <= mm <= 59):
            raise ValueError(f"birth_time inválida: {v}")
        return v

    @field_validator("tz_name", "residence_tz")
    @classmethod
    def validate_council_tz(cls, v: Optional[str]) -> Optional[str]:
        return _validate_iana_tz(v)

    @model_validator(mode="after")
    def validate_council_window(self) -> "CouncilRequest":
        start = _validate_iso_date_in_range(self.start_date, "start_date")
        end = _validate_iso_date_in_range(self.end_date, "end_date")
        days = (end - start).days
        if not (1 <= days <= 366):
            raise ValueError("El rango entre start_date y end_date debe ser de 1 a 366 días")
        return self


class BaziPillar(BaseModel):
    stem: str
    branch: str
    element: str
    polarity: Literal["yang", "yin"]
    animal: str
    hidden: list[str]
    ten_god: Optional[str] = None


class BaziPillars(BaseModel):
    year: BaziPillar
    month: BaziPillar
    day: BaziPillar
    hour: Optional[BaziPillar] = None


class BaziAlternative(BaseModel):
    reason: str
    day: BaziPillar


class BaziLuckCycle(BaseModel):
    start: str
    end: str
    pillar: BaziPillar


class BaziLuck(BaseModel):
    direction: Literal["forward", "backward"]
    start_years: int
    start_months: int
    approximate: bool
    cycles: list[BaziLuckCycle]


class BaziRelation(BaseModel):
    kind: Literal["choque", "armonia", "castigo", "dano"]
    pillar: Literal["year", "month", "day", "hour"]


class BaziSegment(BaseModel):
    start: str
    end: str
    pillar: BaziPillar
    relations: list[BaziRelation]
    tone: Literal["roce", "apoyo", "mixto", "parejo"]


class BaziResult(BaseModel):
    day_master: str
    pillars: BaziPillars
    alternatives: list[BaziAlternative]
    warnings: list[str]
    true_solar_time: Optional[str] = None
    luck: Optional[BaziLuck] = None
    months: list[BaziSegment]
    years: list[BaziSegment]


class NumerologyArrow(BaseModel):
    digits: list[int]
    state: Literal["complete", "empty"]


class NumerologyResult(BaseModel):
    school: Literal["phillips"]
    ruling_number: int
    digit_counts: dict[str, int]
    arrows: list[NumerologyArrow]
    first_peak_age: int


class CouncilResponse(BaseModel):
    bazi: BaziResult
    numerology: NumerologyResult
