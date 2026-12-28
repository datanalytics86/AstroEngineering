"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import type { BirthData, ChartResponse, TransitResponse } from "@/lib/types";
import {
  loadChart,
  loadCouncil,
  loadLog,
  loadResidence,
  loadSemester,
  loadSex,
  saveCouncil,
  saveLog,
  saveResidence,
  saveSemester,
  saveSex,
} from "@/lib/storage";
import {
  buildSemester,
  PREVIEW_DAYS,
  previewSemester,
  resolveResidence,
  semesterRequest,
  todayIn,
  type SavedResidence,
} from "@/lib/semester";
import {
  councilNotes,
  councilRequest,
  type BaziSex,
  type CouncilResponse,
} from "@/lib/council";
import {
  answerLog,
  syncLog,
  type LogAnswer,
  type LogEntry,
} from "@/lib/hitlog";
import { postWithWakingRetry } from "@/lib/api-fetch";
import { useT } from "@/lib/i18n";
import { SemesterView } from "@/components/semester/SemesterView";
import type { CouncilLoadState } from "@/components/semester/CouncilSection";
import styles from "@/components/semester/semester.module.css";

type LoadState = "loading" | "waking" | "ready" | "rate_limit" | "error";

interface DateWindow {
  start_date: string;
  end_date: string;
}

const ANGLE_POINTS = new Set(["Ascendente", "MC"]);

function filterUnknownTimeAngles(
  data: TransitResponse,
  birthTimeKnown: boolean,
): TransitResponse {
  if (birthTimeKnown) return data;
  return {
    ...data,
    current_transits: (data.current_transits ?? []).filter(
      (ev) => !ANGLE_POINTS.has(ev.natal_planet),
    ),
  };
}

export default function SemestrePage() {
  const router = useRouter();
  const params = useParams();
  const id = typeof params?.id === "string" ? params.id : "";
  const { t } = useT();

  const [chart, setChart] = useState<ChartResponse | null>(null);
  const [birthData, setBirthData] = useState<BirthData | null>(null);
  const [savedResidence, setSavedResidence] = useState<SavedResidence | null>(null);
  const [chartChecked, setChartChecked] = useState(false);

  const [isPro, setIsPro] = useState(false);
  const [entitlementsReady, setEntitlementsReady] = useState(false);

  const [transitData, setTransitData] = useState<TransitResponse | null>(null);
  const [activeWindow, setActiveWindow] = useState<DateWindow | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");

  const [sex, setSex] = useState<BaziSex | null>(null);
  const [councilData, setCouncilData] = useState<CouncilResponse | null>(null);
  const [councilState, setCouncilState] = useState<CouncilLoadState>("idle");
  const [councilRetryNonce, setCouncilRetryNonce] = useState(0);

  const [hitLog, setHitLog] = useState<LogEntry[]>([]);
  const [logSaveError, setLogSaveError] = useState(false);

  const reqSeqRef = useRef(0);
  const councilSeqRef = useRef(0);
  const forceCouncilRefreshRef = useRef(false);
  const initialLoadedRef = useRef(false);
  const hitLogRef = useRef<LogEntry[]>([]);

  // 1. Cargar carta, residencia, sexo y registro guardados; redirigir a /nueva si no existe
  useEffect(() => {
    if (!id) {
      router.replace("/nueva");
      return;
    }
    const stored = loadChart(id);
    if (!stored) {
      router.replace("/nueva");
      return;
    }
    reqSeqRef.current += 1;
    councilSeqRef.current += 1;
    initialLoadedRef.current = false;
    setChart(stored.chart);
    setBirthData(stored.birthData);
    setSavedResidence(loadResidence(id));
    setSex(loadSex(id));
    const storedLog = loadLog(id);
    hitLogRef.current = storedLog;
    setHitLog(storedLog);
    setLogSaveError(false);
    setTransitData(null);
    setActiveWindow(null);
    setCouncilData(null);
    setCouncilState("idle");
    setChartChecked(true);
  }, [id, router]);

  // 2. Consultar derechos Pro desde el servidor
  useEffect(() => {
    let cancelled = false;
    fetch("/api/pro/entitlements")
      .then((res) => (res.ok ? res.json() : { entitlements: [] }))
      .then((data: { entitlements?: unknown[] }) => {
        if (!cancelled) {
          setIsPro((data.entitlements ?? []).length > 0);
          setEntitlementsReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsPro(false);
          setEntitlementsReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const resolved = useMemo(() => {
    if (!birthData) return { residence: null, assumed: true };
    return resolveResidence(birthData, savedResidence);
  }, [birthData, savedResidence]);

  // 3. Obtener cálculo de 182 días (con caché por ventana + zona horaria)
  const fetchSemesterData = useCallback(
    async (
      c: ChartResponse,
      b: BirthData,
      resObj: SavedResidence | null,
      forceRefresh: boolean,
    ) => {
      const seq = ++reqSeqRef.current;
      // Invalidar cualquier consulta de consejo en curso antes de recalcular tránsitos
      councilSeqRef.current += 1;
      setCouncilData(null);
      setCouncilState("idle");

      const reqBody = semesterRequest(c, b, resObj);
      const win: DateWindow = {
        start_date: reqBody.start_date,
        end_date: reqBody.end_date,
      };
      const cacheKey = {
        start_date: win.start_date,
        end_date: win.end_date,
        tz_name: resObj?.tz_name ?? null,
      };

      if (!forceRefresh) {
        const cached = loadSemester(id, cacheKey);
        if (cached) {
          setActiveWindow(win);
          setTransitData(cached);
          setLoadState("ready");
          return;
        }
      }

      setLoadState("loading");
      try {
        const res = await postWithWakingRetry("/api/transits", reqBody, () => {
          if (reqSeqRef.current === seq) {
            setLoadState("waking");
          }
        });
        if (reqSeqRef.current !== seq) return;

        if (res.status === 429) {
          setLoadState("rate_limit");
          return;
        }
        if (!res.ok) {
          setLoadState("error");
          return;
        }

        const data = (await res.json()) as TransitResponse;
        if (reqSeqRef.current !== seq) return;

        saveSemester(id, cacheKey, data);
        setActiveWindow(win);
        setTransitData(data);
        setLoadState("ready");
      } catch {
        if (reqSeqRef.current === seq) {
          setLoadState("error");
        }
      }
    },
    [id],
  );

  // 4. Obtener consejo (BaZi + numerología) solo con Pro y después de tener transitData
  const fetchCouncilData = useCallback(
    async (
      b: BirthData,
      resObj: SavedResidence | null,
      currentSex: BaziSex | null,
      win: DateWindow,
      forceRefresh: boolean,
    ) => {
      const seq = ++councilSeqRef.current;
      const cacheKey = {
        start_date: win.start_date,
        end_date: win.end_date,
        tz_name: resObj?.tz_name ?? null,
        sex: currentSex,
      };

      if (!forceRefresh) {
        const cached = loadCouncil(id, cacheKey);
        if (cached) {
          setCouncilData(cached);
          setCouncilState("ready");
          return;
        }
      }

      setCouncilState("loading");
      const reqBody = councilRequest(b, resObj, currentSex, win);
      try {
        const res = await postWithWakingRetry("/api/council", reqBody);
        if (councilSeqRef.current !== seq) return;

        if (!res.ok) {
          setCouncilData(null);
          setCouncilState("error");
          return;
        }

        const data = (await res.json()) as CouncilResponse;
        if (councilSeqRef.current !== seq) return;

        saveCouncil(id, cacheKey, data);
        setCouncilData(data);
        setCouncilState("ready");
      } catch {
        if (councilSeqRef.current === seq) {
          setCouncilData(null);
          setCouncilState("error");
        }
      }
    },
    [id],
  );

  // Carga inicial una vez que tenemos carta y residencia resuelta
  useEffect(() => {
    if (!chartChecked || !chart || !birthData) return;
    if (initialLoadedRef.current) return;
    initialLoadedRef.current = true;
    void fetchSemesterData(chart, birthData, resolved.residence, false);
  }, [chartChecked, chart, birthData, resolved.residence, fetchSemesterData]);

  // Solicitar el consejo después de tener tránsitos listos (solo con Pro)
  useEffect(() => {
    if (
      !id ||
      !entitlementsReady ||
      !isPro ||
      loadState !== "ready" ||
      !transitData ||
      !birthData ||
      !activeWindow
    ) {
      return;
    }
    const force = forceCouncilRefreshRef.current;
    forceCouncilRefreshRef.current = false;
    void fetchCouncilData(birthData, resolved.residence, sex, activeWindow, force);
  }, [
    id,
    entitlementsReady,
    isPro,
    loadState,
    transitData,
    birthData,
    resolved.residence,
    sex,
    activeWindow,
    councilRetryNonce,
    fetchCouncilData,
  ]);

  function handleChangeResidence(next: SavedResidence) {
    if (!id || !chart || !birthData) return;
    saveResidence(id, next);
    setSavedResidence(next);
    void fetchSemesterData(chart, birthData, next, true);
  }

  function handleRetry() {
    if (!chart || !birthData) return;
    void fetchSemesterData(chart, birthData, resolved.residence, true);
  }

  function handleChangeSex(nextSex: BaziSex | null) {
    if (!id) return;
    saveSex(id, nextSex);
    setSex(nextSex);
  }

  function handleRetryCouncil() {
    forceCouncilRefreshRef.current = true;
    setCouncilRetryNonce((n) => n + 1);
  }

  const birthTimeKnown = birthData?.birth_time_known !== false;

  const computed = useMemo(() => {
    if (!transitData) return null;
    const cleanData = filterUnknownTimeAngles(transitData, birthTimeKnown);
    // Máximo de los 6 meses, también sin Pro: un mes tranquilo debe verse bajo.
    const maxLoad = Math.max(0, ...(cleanData.daily_load ?? []).map((d) => d.load));
    if (isPro) {
      const semester = buildSemester(cleanData, 14);
      const all = buildSemester(cleanData, Infinity);
      return {
        semester,
        allRows: all.rows,
        hiddenDates: 0,
        maxLoad,
        dailyLoad: cleanData.daily_load ?? [],
      };
    }
    const preview = previewSemester(cleanData, PREVIEW_DAYS, 14);
    const previewAll = previewSemester(cleanData, PREVIEW_DAYS, Infinity);
    return {
      semester: preview,
      allRows: previewAll.rows,
      hiddenDates: preview.hiddenDates,
      maxLoad,
      dailyLoad: (cleanData.daily_load ?? []).slice(0, PREVIEW_DAYS),
    };
  }, [transitData, isPro, birthTimeKnown]);

  const today = useMemo(
    () => todayIn(resolved.residence?.tz_name ?? birthData?.tz_name ?? "UTC"),
    [resolved.residence?.tz_name, birthData?.tz_name],
  );

  const notes = useMemo(() => {
    if (!isPro || !computed || !councilData) return [];
    return councilNotes(computed.semester, councilData);
  }, [isPro, computed, councilData]);

  // 5. Sincronizar registro de aciertos con Pro cuando el consejo terminó (éxito o error)
  useEffect(() => {
    if (
      !id ||
      !isPro ||
      !entitlementsReady ||
      loadState !== "ready" ||
      !computed
    ) {
      return;
    }
    if (councilState !== "ready" && councilState !== "error") {
      return;
    }
    const current = hitLogRef.current;
    const effectiveNotes = councilState === "ready" ? notes : [];
    const next = syncLog(
      current,
      computed.semester,
      effectiveNotes,
      computed.dailyLoad,
      today,
    );
    if (next !== current) {
      hitLogRef.current = next;
      const saved = saveLog(id, next);
      setLogSaveError(!saved);
      setHitLog(next);
    }
  }, [id, isPro, entitlementsReady, loadState, computed, councilState, notes, today]);

  const handleAnswerLog = useCallback(
    (entryId: string, answer: LogAnswer) => {
      if (!id) return;
      const current = hitLogRef.current;
      const target = current.find((entry) => entry.id === entryId);
      if (!target || target.answer !== null || target.end >= today) return;
      const next = answerLog(current, entryId, answer, today);
      if (next === current) return;
      hitLogRef.current = next;
      const saved = saveLog(id, next);
      setLogSaveError(!saved);
      setHitLog(next);
    },
    [id, today],
  );

  // Estado de error / 429
  if (loadState === "error" || loadState === "rate_limit") {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>{t("semester.title.short")}</h1>
        <div className={styles.errorBox} role="alert">
          <p>
            {loadState === "rate_limit"
              ? t("semester.state.rate_limit")
              : t("semester.state.error")}
          </p>
          <button type="button" className={styles.pill} onClick={handleRetry}>
            {t("semester.state.retry")}
          </button>
        </div>
      </div>
    );
  }

  // Estado de carga o despertando servidor (esqueleto con .lab-skeleton, sin spinner)
  if (!chartChecked || !entitlementsReady || loadState !== "ready" || !computed) {
    return (
      <div className={styles.page} aria-busy="true">
        <div className={`lab-skeleton ${styles.skeletonTitle}`} />
        <div className={`lab-skeleton ${styles.skeletonSub}`} />
        <p className={styles.statusText} role="status" aria-live="polite">
          {loadState === "waking"
            ? t("semester.state.waking")
            : t("semester.state.loading")}
        </p>
        <div className={styles.grid}>
          <div>
            <div className={`lab-skeleton ${styles.skeletonCard}`} />
            <div className={`lab-skeleton ${styles.skeletonCard}`} />
            <div className={`lab-skeleton ${styles.skeletonCard}`} />
          </div>
          <div className={`lab-skeleton ${styles.skeletonChart}`} />
        </div>
      </div>
    );
  }

  return (
    <SemesterView
      chartId={id}
      isPro={isPro}
      birthTimeKnown={birthTimeKnown}
      semester={computed.semester}
      allRows={computed.allRows}
      hiddenDates={computed.hiddenDates}
      dailyLoad={computed.dailyLoad}
      maxLoad={computed.maxLoad}
      residence={resolved.residence}
      residenceAssumed={resolved.assumed}
      onChangeResidence={handleChangeResidence}
      council={councilData}
      councilState={councilState}
      councilNotes={notes}
      sex={sex}
      today={today}
      hitLog={hitLog}
      logSaveError={logSaveError}
      onChangeSex={handleChangeSex}
      onRetryCouncil={handleRetryCouncil}
      onAnswerLog={handleAnswerLog}
    />
  );
}
