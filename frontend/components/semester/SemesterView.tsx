"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { DailyLoad } from "@/lib/types";
import {
  adviceFor,
  backgroundCopy,
  contactSentence,
  type Contact,
  type KeyDate,
  type SavedResidence,
  type Semester,
  type SemesterRow,
  type Tone,
} from "@/lib/semester";
import {
  agreementCopy,
  monthCopy,
  type BaziSex,
  type CouncilNote,
  type CouncilResponse,
} from "@/lib/council";
import type { LogAnswer, LogEntry } from "@/lib/hitlog";
import { parseLocalDate } from "@/lib/date-utils";
import { useT } from "@/lib/i18n";
import { ResidencePicker } from "@/components/ResidencePicker";
import { CouncilSection, type CouncilLoadState } from "./CouncilSection";
import {
  calendarDayDiff,
  formatDateList,
  formatDayMonth,
  formatDayNumber,
  formatMonthName,
  formatPlanetPair,
  formatPreviewDatePair,
  formatShortDayMonth,
  formatShortMonth,
  formatWindowRange,
} from "./format";
import styles from "./semester.module.css";

type ToneFilter = "all" | "roce" | "apoyo";

export interface SemesterViewProps {
  chartId: string;
  isPro: boolean;
  birthTimeKnown: boolean;
  semester: Semester;
  allRows: SemesterRow[];
  hiddenDates: number;
  dailyLoad: DailyLoad[];
  maxLoad: number;
  residence: SavedResidence | null;
  residenceAssumed: boolean;
  onChangeResidence: (residence: SavedResidence) => void;
  council: CouncilResponse | null;
  councilState: CouncilLoadState;
  councilNotes: CouncilNote[];
  sex: BaziSex | null;
  today: string;
  hitLog: LogEntry[];
  logSaveError: boolean;
  onChangeSex: (sex: BaziSex | null) => void;
  onRetryCouncil: () => void;
  onAnswerLog: (entryId: string, answer: LogAnswer) => void;
}

function toneClassName(tone: Tone): string {
  if (tone === "roce") return styles.roce;
  if (tone === "apoyo") return styles.apoyo;
  return styles.foco;
}

function selectVisibleContacts(kd: KeyDate): { items: Contact[]; extra: number } {
  if (kd.contacts.length <= 4) {
    return { items: kd.contacts, extra: 0 };
  }
  const weighted = kd.contacts.map((c) => {
    const dist = c.date ? Math.abs(calendarDayDiff(c.date, kd.date)) : 0;
    const weight = c.score * (1 - dist / 10);
    return { c, weight };
  });
  const top4 = weighted
    .sort((a, b) => b.weight - a.weight || b.c.score - a.c.score)
    .slice(0, 4)
    .map((w) => w.c)
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  return { items: top4, extra: kd.contacts.length - 4 };
}

export function SemesterView({
  chartId,
  isPro,
  birthTimeKnown,
  semester,
  allRows,
  hiddenDates,
  dailyLoad,
  maxLoad,
  residence,
  residenceAssumed,
  onChangeResidence,
  council,
  councilState,
  councilNotes,
  sex,
  today,
  hitLog,
  logSaveError,
  onChangeSex,
  onRetryCouncil,
  onAnswerLog,
}: SemesterViewProps) {
  const { t, lang } = useT();
  const locale: "es" | "en" = lang === "en" ? "en" : "es";

  const notesByDate = useMemo(() => {
    const map = new Map<string, CouncilNote>();
    for (const note of councilNotes) {
      map.set(note.date, note);
    }
    return map;
  }, [councilNotes]);

  const defaultOpenDate = useMemo(() => {
    const firstRoce = semester.dates.find((d) => d.tone === "roce");
    return firstRoce?.date ?? semester.dates[0]?.date ?? null;
  }, [semester.dates]);

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [filter, setFilter] = useState<ToneFilter>("all");
  const [showAllRows, setShowAllRows] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const activeDate = useMemo(() => {
    if (selectedDate && semester.dates.some((d) => d.date === selectedDate)) {
      return selectedDate;
    }
    return defaultOpenDate;
  }, [selectedDate, semester.dates, defaultOpenDate]);

  const activeKeyDate = useMemo(
    () => semester.dates.find((d) => d.date === activeDate) ?? null,
    [semester.dates, activeDate],
  );

  // Titular según Pro / sin Pro y cantidad de topDates
  const headline = useMemo(() => {
    const top = semester.topDates;
    if (isPro) {
      if (top.length >= 2) {
        return t("semester.title.two", {
          a: formatDayMonth(top[0], locale),
          b: formatDayMonth(top[1], locale),
        });
      }
      if (top.length === 1) {
        return t("semester.title.one", { a: formatDayMonth(top[0], locale) });
      }
      return t("semester.title.none");
    }

    if (top.length >= 2) {
      const { a, b } = formatPreviewDatePair(top[0], top[1], locale);
      return t("semester.preview.title.two", { a, b });
    }
    if (top.length === 1) {
      return t("semester.preview.title.one", { a: formatDayMonth(top[0], locale) });
    }
    return t("semester.preview.title.none");
  }, [isPro, semester.topDates, locale, t]);

  const visibleStart = dailyLoad[0]?.date ?? null;
  const visibleEnd = dailyLoad[dailyLoad.length - 1]?.date ?? null;
  const totalDays = dailyLoad.length;

  // Bajada
  const subtitle = useMemo(() => {
    if (semester.calmUntil) {
      return t("semester.sub.calm", {
        date: formatDayMonth(semester.calmUntil, locale),
      });
    }
    if (semester.dates.length === 0 && isPro) {
      return t("semester.sub.none");
    }
    if (visibleStart && visibleEnd) {
      return t("semester.sub.range", {
        start: formatDayMonth(visibleStart, locale),
        end: formatDayMonth(visibleEnd, locale),
      });
    }
    return "";
  }, [semester.calmUntil, semester.dates.length, isPro, visibleStart, visibleEnd, locale, t]);

  // Eje de meses (182 días) o hitos semanales (30 días)
  const axisTicks = useMemo(() => {
    if (totalDays === 0) return [];
    const ticks: { key: string; label: string; pct: number }[] = [];
    if (totalDays > 45) {
      for (let i = 1; i < totalDays; i++) {
        const d = parseLocalDate(dailyLoad[i].date);
        if (d.getDate() === 1) {
          const pct = (100 * i) / totalDays;
          if (pct <= 96) {
            ticks.push({
              key: dailyLoad[i].date,
              label: formatShortMonth(dailyLoad[i].date, locale),
              pct,
            });
          }
        }
      }
    } else {
      for (let i = 0; i < totalDays; i += 7) {
        const pct = (100 * i) / totalDays;
        if (pct <= 85) {
          ticks.push({
            key: dailyLoad[i].date,
            label: formatShortDayMonth(dailyLoad[i].date, locale),
            pct,
          });
        }
      }
    }
    return ticks;
  }, [dailyLoad, totalDays, locale]);

  // Caminos SVG del histograma diario (barras normales y barras dentro de ventanas clave)
  const { normalPath, peakPath } = useMemo(() => {
    if (totalDays === 0) return { normalPath: "", peakPath: "" };
    const barWidth = totalDays > 60 ? "0.72" : "0.68";
    const normalParts: string[] = [];
    const peakParts: string[] = [];

    for (let i = 0; i < totalDays; i++) {
      const day = dailyLoad[i];
      // Por carga y no por percentil: el percentil se satura cerca de 100 y aplana las cumbres.
      const y = (100 - (maxLoad > 0 ? (96 * day.load) / maxLoad : 0)).toFixed(1);
      const seg = `M${i} 100V${y}h${barWidth}V100z`;
      const inKeyWindow = semester.dates.some(
        (kd) => day.date >= kd.start && day.date <= kd.end,
      );
      if (inKeyWindow) {
        peakParts.push(seg);
      } else {
        normalParts.push(seg);
      }
    }
    return {
      normalPath: normalParts.join(""),
      peakPath: peakParts.join(""),
    };
  }, [dailyLoad, totalDays, semester.dates, maxLoad]);

  // Banda resaltada en el cronograma para la fecha clave abierta
  const bandGeometry = useMemo(() => {
    if (!activeKeyDate || !visibleStart || totalDays === 0) return null;
    const rawStart = calendarDayDiff(activeKeyDate.start, visibleStart);
    const rawEnd = calendarDayDiff(activeKeyDate.end, visibleStart);
    const startIdx = Math.max(0, Math.min(totalDays - 1, rawStart));
    const endIdx = Math.max(startIdx, Math.min(totalDays - 1, rawEnd));
    return {
      left: `${((100 * startIdx) / totalDays).toFixed(2)}%`,
      width: `${((100 * (endIdx - startIdx + 1)) / totalDays).toFixed(2)}%`,
    };
  }, [activeKeyDate, visibleStart, totalDays]);

  const chartAriaLabel = useMemo(() => {
    if (semester.topDates.length > 0) {
      return t("semester.chart.aria_peaks", {
        dates: formatDateList(semester.topDates, locale),
      });
    }
    return t("semester.chart.aria");
  }, [semester.topDates, locale, t]);

  const displayedRows = showAllRows ? allRows : semester.rows;
  const hasMoreDesktop = semester.hiddenRows > 0;
  const hasMoreMobile = semester.rows.length > 6 || semester.hiddenRows > 0;

  const bg = semester.background;
  const bgCopy = bg ? backgroundCopy(bg.transit, bg.tone, locale) : null;

  const paywallText = useMemo(() => {
    if (hiddenDates === 1) return t("semester.preview.hidden.one");
    if (hiddenDates > 1) return t("semester.preview.hidden.many", { n: hiddenDates });
    return t("semester.paywall.text");
  }, [hiddenDates, t]);

  function handleSelectResidence(next: SavedResidence) {
    setPickerOpen(false);
    onChangeResidence(next);
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{headline}</h1>
      {subtitle && <p className={styles.sub}>{subtitle}</p>}

      {/* Residencia */}
      <div className={styles.home}>
        {pickerOpen ? (
          <div className={styles.pickerWrap}>
            <ResidencePicker
              value={residence}
              onSelect={handleSelectResidence}
              onCancel={() => setPickerOpen(false)}
            />
          </div>
        ) : (
          <>
            {!residenceAssumed && residence && (
              <>
                <span>
                  <em>{t("residence.live_in")}</em> {residence.label}
                </span>
                <button
                  type="button"
                  className={styles.pill}
                  onClick={() => setPickerOpen(true)}
                >
                  {t("residence.change")}
                </button>
              </>
            )}
            {residenceAssumed && residence && (
              <>
                <span>
                  <em>{t("residence.assumed")}</em> {residence.label}
                </span>
                <button
                  type="button"
                  className={styles.pill}
                  onClick={() => setPickerOpen(true)}
                >
                  {t("residence.live_elsewhere")}
                </button>
              </>
            )}
            {!residence && (
              <button
                type="button"
                className={styles.pill}
                onClick={() => setPickerOpen(true)}
              >
                {t("residence.ask")}
              </button>
            )}
          </>
        )}
      </div>

      {/* Cuadrícula principal: Fechas clave + Tema de fondo | Carga y cronograma */}
      <div
        className={`${styles.grid} ${semester.dates.length === 0 && !bg ? styles.gridSingle : ""}`}
      >
        <div className={styles.leftCol}>
          {semester.dates.length > 0 && (
            <ul className={styles.cards}>
              {semester.dates.map((kd) => {
                const isOpen = kd.date === activeDate;
                const leadAdvice = kd.lead ? adviceFor(kd.lead.natal, kd.tone, locale) : null;
                const toneLabel = t(`semester.tone.${kd.tone}`);
                const { items: visibleContacts, extra } = selectVisibleContacts(kd);
                const note =
                  isPro && council !== null && councilState !== "error"
                    ? notesByDate.get(kd.date) ?? null
                    : null;
                const mc = note ? monthCopy(note.month, locale) : null;

                return (
                  <li key={kd.date} className={isOpen ? styles.cardItemOpen : undefined}>
                    <button
                      type="button"
                      className={styles.card}
                      aria-expanded={isOpen}
                      onClick={() => setSelectedDate(kd.date)}
                    >
                      <span className={`${styles.num} ${toneClassName(kd.tone)}`}>
                        <strong>{formatDayNumber(kd.date)}</strong>
                        <small>{formatMonthName(kd.date, locale)}</small>
                      </span>
                      <span className={styles.txt}>
                        <strong>{leadAdvice?.consejo ?? toneLabel}</strong>
                        <small>
                          {formatWindowRange(kd.start, kd.end, locale)}
                          <span className="sr-only"> ({toneLabel})</span>
                        </small>
                      </span>
                    </button>

                    <ul
                      className={`${styles.contacts} ${isOpen ? styles.contactsOpen : ""}`}
                    >
                      {visibleContacts.length > 0 ? (
                        <>
                          {visibleContacts.map((c, idx) => {
                            const adv = adviceFor(c.natal, c.tone, locale);
                            const cTone = t(`semester.tone.${c.tone}`);
                            return (
                              <li key={`${c.date ?? "active"}-${c.transit}-${c.aspect}-${c.natal}-${idx}`}>
                                <b className={toneClassName(c.tone)}>
                                  {c.date ? formatShortDayMonth(c.date, locale) : ""}
                                </b>
                                <span>
                                  {contactSentence(c, locale)}
                                  {adv?.efecto ? <em>: {adv.efecto}</em> : null}
                                  <span className="sr-only"> ({cTone})</span>
                                </span>
                              </li>
                            );
                          })}
                          {extra > 0 && (
                            <li>
                              <span />
                              <span>
                                <em>{t("semester.contacts.more", { n: extra })}</em>
                              </span>
                            </li>
                          )}
                        </>
                      ) : kd.lead ? (
                        <li>
                          <b className={toneClassName(kd.lead.tone)}>
                            {t(`semester.tone.${kd.lead.tone}`)}
                          </b>
                          <span>
                            {contactSentence(kd.lead, locale)}
                            <em>: {t("semester.contacts.active")}</em>
                          </span>
                        </li>
                      ) : null}
                      {note && mc && (
                        <li className={styles.baziContact}>
                          <b>{t("council.card.label")}</b>
                          <span>
                            {agreementCopy(note.agreement, locale)}.
                            {note.agreement !== "sin_senal" ? (
                              <em> {mc.motivo}</em>
                            ) : null}
                          </span>
                        </li>
                      )}
                    </ul>
                  </li>
                );
              })}
            </ul>
          )}

          {bg && (
            <div className={styles.bg}>
              <span className={toneClassName(bg.tone)}>
                {t("semester.background.label", {
                  start: formatMonthName(bg.start, locale),
                  end: formatMonthName(bg.end, locale),
                })}
                <span className="sr-only"> ({t(`semester.tone.${bg.tone}`)})</span>
              </span>
              <strong>{bgCopy?.titulo ?? contactSentence(bg, locale)}</strong>
              <em>
                {bgCopy?.consejo ? `${bgCopy.consejo}. ` : ""}
                {contactSentence(bg, locale)}
                {bg.exact.length > 0
                  ? `, ${t("semester.background.exact", {
                      dates: formatDateList(bg.exact, locale),
                    })}`
                  : "."}
              </em>
            </div>
          )}
        </div>

        {/* Columna derecha: histograma y cronograma */}
        <div className={styles.rightCol}>
          {semester.weeks.length > 0 && (
            <section className={styles.weeks} aria-label={t("semester.chart.weekly")}>
              <h2>{t("semester.chart.weekly")}</h2>
              <div
                className={styles.weeksBars}
                style={{
                  gridTemplateColumns: `repeat(${semester.weeks.length}, minmax(0, 1fr))`,
                }}
              >
                {semester.weeks.map((w) => (
                  <i
                    key={w.start}
                    style={{
                      height: `${Math.max(4, Math.min(100, Math.round(w.percentile)))}%`,
                    }}
                    className={w.keyDate ? styles.weekOn : undefined}
                  />
                ))}
              </div>
              <div className={styles.months}>
                {axisTicks.map((tick) => (
                  <span key={tick.key} style={{ left: `${tick.pct.toFixed(2)}%` }}>
                    {tick.label}
                  </span>
                ))}
              </div>
            </section>
          )}

          <div className={styles.barTop}>
            <div className={styles.filters}>
              <button
                type="button"
                className={styles.pill}
                aria-pressed={filter === "all"}
                onClick={() => setFilter("all")}
              >
                {t("semester.filter.all")}
              </button>
              <button
                type="button"
                className={styles.pill}
                aria-pressed={filter === "roce"}
                onClick={() => setFilter("roce")}
              >
                {t("semester.filter.roce")}
              </button>
              <button
                type="button"
                className={styles.pill}
                aria-pressed={filter === "apoyo"}
                onClick={() => setFilter("apoyo")}
              >
                {t("semester.filter.apoyo")}
              </button>
            </div>
            <span className={styles.hint}>{t("semester.chart.hint")}</span>
          </div>

          {totalDays > 0 && visibleStart && (
            <div className={styles.chart}>
              <div className={styles.under} aria-hidden="true">
                {bandGeometry && (
                  <i
                    className={styles.band}
                    style={{ left: bandGeometry.left, width: bandGeometry.width }}
                  />
                )}
                {axisTicks.map((tick) => (
                  <i key={tick.key} style={{ left: `${tick.pct.toFixed(2)}%` }} />
                ))}
              </div>

              <div className={styles.load}>
                <h2>{t("semester.chart.daily_load")}</h2>
                <svg
                  viewBox={`0 0 ${totalDays} 100`}
                  preserveAspectRatio="none"
                  role="img"
                  aria-label={chartAriaLabel}
                >
                  {normalPath && <path d={normalPath} fill="var(--line-strong)" />}
                  {peakPath && <path d={peakPath} fill="var(--ink)" />}
                </svg>
              </div>

              <div className={styles.months}>
                {axisTicks.map((tick) => (
                  <span key={tick.key} style={{ left: `${tick.pct.toFixed(2)}%` }}>
                    {tick.label}
                  </span>
                ))}
              </div>

              <div
                className={`${styles.rows} ${showAllRows ? styles.rowsExpanded : ""}`}
              >
                {displayedRows.map((row, idx) => {
                  const isFirst = idx === 0 || displayedRows[idx - 1].area !== row.area;
                  return (
                    <div
                      key={`${row.transit}-${row.natal}`}
                      className={`${styles.row} ${isFirst ? styles.rowFirst : ""}`}
                    >
                      <strong>{isFirst ? t(`semester.area.${row.area}`) : ""}</strong>
                      <span>{formatPlanetPair(row.transit, row.natal, locale)}</span>
                      <div className={styles.track}>
                        {row.bars.map((bar, bIdx) => {
                          const isOff = filter !== "all" && bar.tone !== filter;
                          const sIdx = Math.max(
                            0,
                            Math.min(totalDays - 1, calendarDayDiff(bar.start, visibleStart)),
                          );
                          const eIdx = Math.max(
                            sIdx,
                            Math.min(totalDays - 1, calendarDayDiff(bar.end, visibleStart)),
                          );
                          const leftPct = (100 * sIdx) / totalDays;
                          const widthPct = Math.max(
                            1.1,
                            (100 * (eIdx - sIdx + 1)) / totalDays,
                          );
                          return (
                            <i
                              key={`b-${bIdx}`}
                              className={`${styles.bar} ${toneClassName(bar.tone)} ${
                                isOff ? styles.off : ""
                              }`}
                              style={{
                                left: `${leftPct.toFixed(2)}%`,
                                width: `${Math.min(100 - leftPct, widthPct).toFixed(2)}%`,
                              }}
                              aria-label={t(`semester.tone.${bar.tone}`)}
                            />
                          );
                        })}
                        {row.bars.map((bar, bIdx) => {
                          const isOff = filter !== "all" && bar.tone !== filter;
                          return bar.exact.map((exDate, eIdx) => {
                            const dayIdx = calendarDayDiff(exDate, visibleStart);
                            if (dayIdx < 0 || dayIdx >= totalDays) return null;
                            const leftPct = (100 * (dayIdx + 0.5)) / totalDays;
                            return (
                              <i
                                key={`m-${bIdx}-${eIdx}`}
                                className={`${styles.mark} ${toneClassName(bar.tone)} ${
                                  isOff ? styles.off : ""
                                }`}
                                style={{ left: `${leftPct.toFixed(2)}%` }}
                              />
                            );
                          });
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {(hasMoreDesktop || hasMoreMobile) && (
            <button
              type="button"
              className={`${styles.more} ${
                !hasMoreDesktop && !showAllRows ? styles.moreMobileOnly : ""
              }`}
              onClick={() => setShowAllRows((prev) => !prev)}
            >
              {showAllRows
                ? t("semester.chart.show_less")
                : t("semester.chart.show_all")}
            </button>
          )}
        </div>
      </div>

      {/* Sección El consejo (solo con Pro) */}
      {isPro && (
        <CouncilSection
          semester={semester}
          council={council}
          councilState={councilState}
          notes={councilNotes}
          sex={sex}
          today={today}
          hitLog={hitLog}
          logSaveError={logSaveError}
          onChangeSex={onChangeSex}
          onRetry={onRetryCouncil}
          onAnswerLog={onAnswerLog}
        />
      )}

      {/* Bloque sin Pro: conteo de fechas ocultas (sin revelarlas) + enlace a /pro */}
      {!isPro && (
        <section className={styles.paywall} aria-label={t("semester.paywall.cta")}>
          <p>{paywallText}</p>
          <Link href="/pro" className={styles.paywallLink}>
            {t("semester.paywall.cta")}
          </Link>
        </section>
      )}

      {/* Pie */}
      <footer className={styles.footer}>
        {isPro && <p>{t("council.footer")}</p>}
        <p>{t("semester.footer")}</p>
        {!birthTimeKnown && <p>{t("semester.no_time_note")}</p>}
        <Link href={`/carta/${chartId}`} className={styles.backLink}>
          {t("semester.back_to_chart")}
        </Link>
      </footer>
    </div>
  );
}

export default SemesterView;
