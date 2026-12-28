"use client";

import { useMemo, useRef } from "react";
import {
  arrowCopy,
  monthCopy,
  pillarName,
  rulingCopy,
  tally,
  warningCopy,
  type BaziSex,
  type BaziTone,
  type CouncilNote,
  type CouncilResponse,
  type PillarKey,
} from "@/lib/council";
import {
  dueQuestions,
  logCsv,
  logSummary,
  type LogAnswer,
  type LogEntry,
} from "@/lib/hitlog";
import type { Semester } from "@/lib/semester";
import { useT } from "@/lib/i18n";
import {
  formatDayMonth,
  formatPreviewDatePair,
  formatShortDayMonth,
  formatYear,
} from "./format";
import styles from "./council.module.css";

export type CouncilLoadState = "idle" | "loading" | "ready" | "error";

export interface CouncilSectionProps {
  semester: Semester;
  council: CouncilResponse | null;
  councilState: CouncilLoadState;
  notes: CouncilNote[];
  sex: BaziSex | null;
  today: string;
  hitLog: LogEntry[];
  logSaveError: boolean;
  onChangeSex: (sex: BaziSex | null) => void;
  onRetry: () => void;
  onAnswerLog: (entryId: string, answer: LogAnswer) => void;
}

const PILLAR_ORDER: readonly PillarKey[] = ["hour", "day", "month", "year"];
const GRID_ORDER: readonly number[] = [3, 6, 9, 2, 5, 8, 1, 4, 7];
const ANSWERS = [
  ["si", "council.log.yes"],
  ["parte", "council.log.partial"],
  ["no", "council.log.no"],
] as const;
const ANSWER_PAUSE_MS = 600;

function baziToneClass(tone: BaziTone): string {
  if (tone === "roce") return styles.roce;
  if (tone === "apoyo") return styles.apoyo;
  if (tone === "mixto") return styles.mixto;
  return styles.parejo;
}

function ensurePeriod(text: string): string {
  if (!text) return "";
  return text.endsWith(".") ? text : `${text}.`;
}

export function CouncilSection({
  semester,
  council,
  councilState,
  notes,
  sex,
  today,
  hitLog,
  logSaveError,
  onChangeSex,
  onRetry,
  onAnswerLog,
}: CouncilSectionProps) {
  const { t, lang } = useT();
  const locale: "es" | "en" = lang === "en" ? "en" : "es";
  const lastAnswerRef = useRef(-ANSWER_PAUSE_MS);

  const leadText = useMemo(() => {
    const disclaimer = t("council.lead.disclaimer");
    const total = semester.dates.length;
    if (total === 0 || notes.length === 0) {
      return disclaimer;
    }
    const { coinciden: agree, difieren: disagree } = tally(notes);
    const noteCount = notes.length;

    let firstSentence: string;
    if (agree > 0 && disagree > 0) {
      firstSentence = t("council.lead.both", {
        agree,
        total: noteCount,
        disagree,
      });
    } else if (agree > 0) {
      firstSentence =
        noteCount === 1
          ? t("council.lead.agree_only_one")
          : t("council.lead.agree_only", { agree, total: noteCount });
    } else if (disagree > 0) {
      firstSentence =
        noteCount === 1
          ? t("council.lead.disagree_only_one")
          : t("council.lead.disagree_only", { disagree, total: noteCount });
    } else {
      firstSentence =
        noteCount === 1 ? t("council.lead.none_one") : t("council.lead.none");
    }

    return `${firstSentence} ${disclaimer}`;
  }, [semester.dates.length, notes, t]);

  const due = useMemo(() => dueQuestions(hitLog, today), [hitLog, today]);
  const currentQuestion = due[0] ?? null;

  const summary = useMemo(() => logSummary(hitLog), [hitLog]);

  const answeredEntries = useMemo(
    () => hitLog.filter((entry) => entry.answer !== null),
    [hitLog],
  );

  const nextPendingEnd = useMemo(() => {
    const upcoming = hitLog
      .filter((entry) => entry.answer === null && entry.end >= today)
      .sort((a, b) => a.end.localeCompare(b.end));
    return upcoming[0]?.end ?? null;
  }, [hitLog, today]);

  const questionText = useMemo(() => {
    if (!currentQuestion) return null;
    if (currentQuestion.start === currentQuestion.end) {
      return t("council.log.question_day", {
        date: formatDayMonth(currentQuestion.start, locale),
      });
    }
    const { a, b } = formatPreviewDatePair(
      currentQuestion.start,
      currentQuestion.end,
      locale,
    );
    return t("council.log.question_range", { start: a, end: b });
  }, [currentQuestion, locale, t]);

  function handleDownloadLog() {
    if (answeredEntries.length === 0) return;
    const csv = logCsv(answeredEntries);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "registro-aciertos.csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  // Bloque del registro de aciertos: nunca expone "control" ni "clave-" en texto ni atributos DOM.
  function renderLogBlock(standalone: boolean) {
    return (
      <div
        className={standalone ? styles.logStandalone : styles.logCol}
        data-testid="hit-log"
        role="group"
        aria-labelledby="hit-log-heading"
      >
        <h3 id="hit-log-heading">{t("council.log.title")}</h3>

        {currentQuestion && questionText ? (
          <>
            <p className={styles.question}>{questionText}</p>
            <div className={styles.ask}>
              {ANSWERS.map(([answer, label]) => (
                <button
                  key={answer}
                  type="button"
                  className={styles.pill}
                  onClick={(event) => {
                    // La respuesta es definitiva: un doble clic no debe contestar la pregunta siguiente.
                    if (event.timeStamp - lastAnswerRef.current < ANSWER_PAUSE_MS) return;
                    lastAnswerRef.current = event.timeStamp;
                    onAnswerLog(currentQuestion.id, answer);
                  }}
                >
                  {t(label)}
                </button>
              ))}
            </div>
          </>
        ) : (
          <p className={styles.note}>
            {nextPendingEnd
              ? t("council.log.empty_next", {
                  date: formatDayMonth(nextPendingEnd, locale),
                })
              : t("council.log.empty_none")}
          </p>
        )}

        {summary.ready ? (
          <p className={styles.note}>
            {t("council.log.result", {
              keyHits: summary.clave.si + summary.clave.parte,
              keyTotal: summary.clave.total,
              ctrlHits: summary.control.si + summary.control.parte,
              ctrlTotal: summary.control.total,
            })}{" "}
            {t("council.log.result_caveat")}
          </p>
        ) : currentQuestion ? (
          <p className={styles.note}>
            {summary.missing === 1
              ? t("council.log.note_missing_one")
              : t("council.log.note_missing_many", { n: summary.missing })}
          </p>
        ) : null}

        {logSaveError && (
          <p className={styles.note} role="alert">
            {t("council.log.save_error")}
          </p>
        )}

        {answeredEntries.length > 0 && (
          <button
            type="button"
            className={styles.link}
            onClick={handleDownloadLog}
          >
            {t("council.log.download")}
          </button>
        )}
      </div>
    );
  }

  // Estado de carga inicial con esqueletos .lab-skeleton (sin spinner)
  if ((councilState === "idle" || councilState === "loading") && !council) {
    return (
      <section
        className={styles.council}
        aria-labelledby="council-heading"
        aria-busy="true"
      >
        <h2 id="council-heading">{t("council.title")}</h2>
        <p className={styles.lead} role="status" aria-live="polite">
          {t("council.state.loading")}
        </p>
        <div className={styles.two}>
          <div className={styles.monthsCol}>
            <div className={`lab-skeleton ${styles.skeletonRow}`} />
            <div className={`lab-skeleton ${styles.skeletonRow}`} />
            <div className={`lab-skeleton ${styles.skeletonRow}`} />
            <div className={`lab-skeleton ${styles.skeletonRow}`} />
          </div>
          <div className={styles.pillarsCol}>
            <div className={`lab-skeleton ${styles.skeletonBlock}`} />
          </div>
          <div className={styles.numCol}>
            <div className={`lab-skeleton ${styles.skeletonBlock}`} />
          </div>
        </div>
      </section>
    );
  }

  // Estado de error: no rompe el resto de la pantalla y mantiene operativo el registro
  if (councilState === "error" || !council) {
    return (
      <section className={styles.council} aria-labelledby="council-heading">
        <h2 id="council-heading">{t("council.title")}</h2>
        <div className={styles.errorRow} role="alert">
          <p className={styles.lead}>{t("council.state.error")}</p>
          <div className={styles.ask}>
            <button type="button" className={styles.pill} onClick={onRetry}>
              {t("council.state.retry")}
            </button>
          </div>
        </div>
        {renderLogBlock(true)}
      </section>
    );
  }

  const warnings = warningCopy(council, locale);
  const luck = council.bazi.luck;
  const currentCycle = luck
    ? luck.cycles.find((c) => c.start <= today && today <= c.end) ?? null
    : null;
  const firstCycle = luck && luck.cycles.length > 0 ? luck.cycles[0] : null;
  const beforeFirstCycle = Boolean(
    !currentCycle && firstCycle && today < firstCycle.start,
  );

  const luckText = (() => {
    if (!luck) return "";
    const parts: string[] = [];
    if (currentCycle) {
      parts.push(
        t("council.luck.current", {
          start: formatYear(currentCycle.start),
          end: formatYear(currentCycle.end),
          pillar: pillarName(currentCycle.pillar, locale),
        }),
      );
    } else if (beforeFirstCycle && firstCycle) {
      parts.push(
        t("council.luck.before_first", {
          year: formatYear(firstCycle.start),
        }),
      );
    }
    if (luck.approximate) {
      parts.push(t("council.luck.approximate"));
    }
    return parts.join(" ");
  })();

  const num = council.numerology;
  const rCopy = rulingCopy(num.ruling_number, locale);
  const arrowTexts = num.arrows
    .map((arrow) => arrowCopy(arrow, locale))
    .filter((text): text is string => Boolean(text));

  return (
    <section className={styles.council} aria-labelledby="council-heading">
      <h2 id="council-heading">{t("council.title")}</h2>
      <p className={styles.lead}>{leadText}</p>

      <div className={styles.two}>
        {/* Meses chinos según BaZi */}
        <div className={styles.monthsCol}>
          <h3>{t("council.months.title")}</h3>
          <ul className={styles.months}>
            {council.bazi.months.map((seg) => {
              const copy = monthCopy(seg, locale);
              const whenLabel =
                seg.start === seg.end
                  ? formatShortDayMonth(seg.start, locale)
                  : t("council.months.range", {
                      start: formatShortDayMonth(seg.start, locale),
                      end: formatShortDayMonth(seg.end, locale),
                    });

              return (
                <li key={`${seg.start}-${seg.end}`}>
                  <span className={styles.when}>{whenLabel}</span>
                  <span className={styles.what}>
                    <strong>{copy.tema}</strong>
                    <em>{ensurePeriod(copy.consejo)}</em>
                  </span>
                  <span className={styles.why}>
                    <b className={baziToneClass(seg.tone)}>
                      {t(`council.tone.${seg.tone}`)}
                    </b>{" "}
                    {copy.motivo}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Cuatro pilares y ciclos de suerte */}
        <div className={styles.pillarsCol}>
          <h3>{t("council.pillars.title")}</h3>
          <ul className={styles.pillars}>
            {PILLAR_ORDER.map((key) => {
              const pillar = council.bazi.pillars[key];
              return (
                <li key={key}>
                  <small>{t(`council.pillar.${key}`)}</small>
                  {pillar ? (
                    <>
                      <span className={styles.han} lang="zh">
                        {pillar.stem}
                        <br />
                        {pillar.branch}
                      </span>
                      <em>{pillarName(pillar, locale)}</em>
                    </>
                  ) : (
                    <em>{t("council.pillar.no_time")}</em>
                  )}
                </li>
              );
            })}
          </ul>

          {council.bazi.true_solar_time && (
            <p className={styles.note}>
              {t("council.pillars.solar_time", {
                time: council.bazi.true_solar_time,
              })}
            </p>
          )}

          {warnings.map((msg) => (
            <p key={msg} className={styles.note}>
              {msg}
            </p>
          ))}

          {sex === null ? (
            <>
              <p className={styles.note}>{t("council.luck.ask")}</p>
              <div className={styles.ask}>
                <button
                  type="button"
                  className={styles.pill}
                  onClick={() => onChangeSex("F")}
                >
                  {t("council.luck.female")}
                </button>
                <button
                  type="button"
                  className={styles.pill}
                  onClick={() => onChangeSex("M")}
                >
                  {t("council.luck.male")}
                </button>
              </div>
            </>
          ) : (
            <div aria-busy={councilState === "loading" || undefined}>
              {councilState === "loading" ? (
                <div className={`lab-skeleton ${styles.skeletonLuck}`} />
              ) : (
                luckText && <p className={styles.note}>{luckText}</p>
              )}
              <button
                type="button"
                className={styles.link}
                onClick={() => onChangeSex(null)}
              >
                {t("council.luck.remove")}
              </button>
            </div>
          )}
        </div>

        {/* Numerología Phillips (sin first_peak_age en esta ronda) */}
        <div className={styles.numCol}>
          <h3>{t("council.num.title")}</h3>
          <div className={styles.num}>
            <b>{num.ruling_number}</b>
            <p>
              <strong>{rCopy.tema}</strong>
              <em>{rCopy.consejo}</em>
            </p>
            <div
              className={styles.grid3}
              role="img"
              aria-label={t("council.num.grid_aria")}
            >
              {GRID_ORDER.map((digit) => {
                const count = num.digit_counts[String(digit)] ?? 0;
                return (
                  <i key={digit}>
                    {count > 0 ? String(digit).repeat(count) : ""}
                  </i>
                );
              })}
            </div>
          </div>

          {arrowTexts.map((text) => (
            <p key={text} className={styles.note}>
              {text}
            </p>
          ))}

          <p className={styles.note}>{t("council.num.note")}</p>
        </div>

        {/* Registro de aciertos */}
        {renderLogBlock(false)}
      </div>
    </section>
  );
}

export default CouncilSection;
