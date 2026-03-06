"use client";

import { useMemo, useState } from "react";
import {
  eachDayOfInterval,
  startOfMonth,
  endOfMonth,
  format,
  getDay,
  addMonths,
  startOfDay,
} from "date-fns";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import type { DayHeatmap } from "@/lib/heatmap";
import { useLocale } from "@/components/language-provider";
import { getDateFnsLocale } from "@/lib/i18n";
import type { TranslationKey } from "@/lib/i18n";

export interface HeatmapEntry {
  participantName: string;
  startDate: string;
  endDate: string;
  severity: string;
  note: string | null;
}

export interface ExamDateInfo {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
}

interface HeatmapCalendarProps {
  dateRangeStart: string;
  dateRangeEnd: string;
  heatmap: Record<string, DayHeatmap>;
  totalParticipants: number;
  /** Per-participant entries — needed for admin day-detail dialog */
  entries?: HeatmapEntry[];
  examDates?: ExamDateInfo[];
  isAdmin?: boolean;
}

const HOUR_COLORS = [
  "#dcfce7", // green-100  — 0 people
  "#fef9c3", // yellow-100 — ≤20%
  "#fde047", // yellow-300 — ≤40%
  "#fdba74", // orange-300 — ≤60%
  "#f97316", // orange-500 — ≤80%
  "#ef4444", // red-500    — >80%
] as const;

function getHourColorHex(count: number, total: number): string {
  if (total === 0 || count === 0) return HOUR_COLORS[0];
  const ratio = count / total;
  if (ratio <= 0.2) return HOUR_COLORS[1];
  if (ratio <= 0.4) return HOUR_COLORS[2];
  if (ratio <= 0.6) return HOUR_COLORS[3];
  if (ratio <= 0.8) return HOUR_COLORS[4];
  return HOUR_COLORS[5];
}

/** Build a CSS linear-gradient string for a day's 24 hour slots. */
function buildDayGradient(
  hours: DayHeatmap["hours"],
  totalParticipants: number
): string {
  const stops = hours
    .map((h, i) => {
      const color = getHourColorHex(h.total, totalParticipants);
      const startPct = ((i / 24) * 100).toFixed(2);
      const endPct = (((i + 1) / 24) * 100).toFixed(2);
      return `${color} ${startPct}% ${endPct}%`;
    })
    .join(", ");
  return `linear-gradient(to bottom, ${stops})`;
}

const EMPTY_GRADIENT = `linear-gradient(to bottom, ${HOUR_COLORS[0]} 0% 100%)`;

/** Check if an entry overlaps a calendar day (yyyy-MM-dd). */
function entryOverlapsDay(entry: HeatmapEntry, dayKey: string): boolean {
  const dayStartMs = Date.UTC(
    +dayKey.slice(0, 4),
    +dayKey.slice(5, 7) - 1,
    +dayKey.slice(8, 10),
    0, 0, 0, 0
  );
  const dayEndMs = dayStartMs + 24 * 60 * 60 * 1000; // exclusive

  const entryStart = new Date(entry.startDate).getTime();
  const entryEnd = new Date(entry.endDate).getTime();

  return entryStart < dayEndMs && entryEnd > dayStartMs;
}

/** Check if an exam date overlaps a calendar day (yyyy-MM-dd). */
function examOverlapsDay(exam: ExamDateInfo, dayKey: string): boolean {
  const dayStartMs = Date.UTC(
    +dayKey.slice(0, 4),
    +dayKey.slice(5, 7) - 1,
    +dayKey.slice(8, 10),
    0, 0, 0, 0
  );
  const dayEndMs = dayStartMs + 24 * 60 * 60 * 1000;

  const examStart = new Date(exam.startDate).getTime();
  const examEnd = new Date(exam.endDate).getTime();

  return examStart < dayEndMs && examEnd > dayStartMs;
}

/** Format an entry's time range for display relative to a specific day. */
function formatEntryTime(
  entry: HeatmapEntry,
  dayKey: string,
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
): string {
  const entryStart = new Date(entry.startDate);
  const entryEnd = new Date(entry.endDate);

  const isFullDay =
    entryStart.getUTCHours() === 0 &&
    entryStart.getUTCMinutes() === 0 &&
    entryEnd.getUTCHours() === 23 &&
    entryEnd.getUTCMinutes() === 59;

  if (isFullDay) {
    const startKey = entryStart.toISOString().split("T")[0];
    const endKey = entryEnd.toISOString().split("T")[0];
    if (startKey === endKey) return t("heatmap.allDay");
    return t("heatmap.allDayRange", { start: startKey, end: endKey });
  }

  // Show the time portion relevant to this day
  const dayStartMs = Date.UTC(
    +dayKey.slice(0, 4),
    +dayKey.slice(5, 7) - 1,
    +dayKey.slice(8, 10),
    0, 0, 0, 0
  );
  const dayEndMs = dayStartMs + 24 * 60 * 60 * 1000;

  const visibleStart = new Date(Math.max(entryStart.getTime(), dayStartMs));
  const visibleEnd = new Date(Math.min(entryEnd.getTime(), dayEndMs));

  const fmtTime = (d: Date) =>
    `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;

  return `${fmtTime(visibleStart)} – ${fmtTime(visibleEnd)}`;
}

export default function HeatmapCalendar({
  dateRangeStart,
  dateRangeEnd,
  heatmap,
  totalParticipants,
  entries,
  examDates,
  isAdmin,
}: HeatmapCalendarProps) {
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const { t, locale } = useLocale();
  const dateFnsLocale = getDateFnsLocale(locale);

  const months = useMemo(() => {
    const start = startOfDay(new Date(dateRangeStart));
    const end = startOfDay(new Date(dateRangeEnd));
    const result: Date[] = [];

    let current = startOfMonth(start);
    while (current <= end) {
      result.push(current);
      current = addMonths(current, 1);
    }
    return result;
  }, [dateRangeStart, dateRangeEnd]);

  const todayKey = format(new Date(), "yyyy-MM-dd");
  const rangeStart = startOfDay(new Date(dateRangeStart));
  const rangeEnd = startOfDay(new Date(dateRangeEnd));

  const dayNameKeys: TranslationKey[] = [
    "heatmap.dayMon",
    "heatmap.dayTue",
    "heatmap.dayWed",
    "heatmap.dayThu",
    "heatmap.dayFri",
    "heatmap.daySat",
    "heatmap.daySun",
  ];

  const canClick = isAdmin && entries;

  // Build a set of day keys that have exams for fast lookup
  const examDayKeys = useMemo(() => {
    if (!examDates || examDates.length === 0) return new Set<string>();
    const keys = new Set<string>();
    const start = startOfDay(new Date(dateRangeStart));
    const end = startOfDay(new Date(dateRangeEnd));
    const allDays = eachDayOfInterval({ start, end });
    for (const day of allDays) {
      const key = format(day, "yyyy-MM-dd");
      if (examDates.some((exam) => examOverlapsDay(exam, key))) {
        keys.add(key);
      }
    }
    return keys;
  }, [examDates, dateRangeStart, dateRangeEnd]);

  // Entries for the selected day, sorted by start time
  const dayEntries = useMemo(() => {
    if (!selectedDay || !entries) return [];
    return entries
      .filter((e) => entryOverlapsDay(e, selectedDay))
      .sort(
        (a, b) =>
          new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
      );
  }, [selectedDay, entries]);

  // Exam dates for the selected day
  const dayExams = useMemo(() => {
    if (!selectedDay || !examDates) return [];
    return examDates.filter((exam) => examOverlapsDay(exam, selectedDay));
  }, [selectedDay, examDates]);

  return (
    <>
      <div className="space-y-6">
        {/* Legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
          <div className="flex items-center gap-1.5">
            <span>{t("heatmap.less")}</span>
            <div className="w-4 h-4 rounded border" style={{ background: HOUR_COLORS[0] }} />
            <div className="w-4 h-4 rounded border" style={{ background: HOUR_COLORS[1] }} />
            <div className="w-4 h-4 rounded border" style={{ background: HOUR_COLORS[2] }} />
            <div className="w-4 h-4 rounded border" style={{ background: HOUR_COLORS[3] }} />
            <div className="w-4 h-4 rounded border" style={{ background: HOUR_COLORS[4] }} />
            <div className="w-4 h-4 rounded border" style={{ background: HOUR_COLORS[5] }} />
            <span>{t("heatmap.more")}</span>
          </div>
          <span className="text-muted-foreground">{t("heatmap.cellHint")}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {months.map((month) => {
            const monthStart = startOfMonth(month);
            const monthEnd = endOfMonth(month);
            const days = eachDayOfInterval({
              start: monthStart,
              end: monthEnd,
            });

            // Monday = 0, Sunday = 6 (ISO weekday offset)
            const firstDayOfWeek = (getDay(monthStart) + 6) % 7;

            return (
              <div key={month.toISOString()} className="space-y-2">
                <h3 className="font-semibold text-sm">
                  {format(month, "LLLL yyyy", { locale: dateFnsLocale })}
                </h3>
                <div className="grid grid-cols-7 gap-1">
                  {dayNameKeys.map((key) => (
                    <div
                      key={key}
                      className="text-center text-[10px] text-muted-foreground font-medium"
                    >
                      {t(key)}
                    </div>
                  ))}
                  {/* Empty cells for offset */}
                  {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                    <div key={`empty-${i}`} />
                  ))}
                  {days.map((day) => {
                    const key = format(day, "yyyy-MM-dd");
                    const inRange = day >= rangeStart && day <= rangeEnd;
                    const d = heatmap[key];

                    if (!inRange) {
                      return (
                        <div
                          key={key}
                          className="aspect-square rounded text-[10px] flex items-center justify-center bg-muted/30 text-muted-foreground/30"
                        >
                          {format(day, "d")}
                        </div>
                      );
                    }

                    const gradient = d?.hours
                      ? buildDayGradient(d.hours, totalParticipants)
                      : EMPTY_GRADIENT;

                    const hasExam = examDayKeys.has(key);
                    const isToday = key === todayKey;

                    const cell = (
                      <div
                        className={`aspect-square rounded relative overflow-hidden ${
                          hasExam ? "border-2 border-red-500" : "border"
                        } ${
                          isToday ? "ring-2 ring-blue-500" : ""
                        } ${
                          canClick ? "cursor-pointer hover:ring-2 hover:ring-ring" : "cursor-default"
                        }`}
                        style={{ background: gradient }}
                        onClick={canClick ? () => setSelectedDay(key) : undefined}
                      >
                        <span
                          className="absolute inset-0 flex items-center justify-center text-[10px] font-medium"
                          style={{
                            textShadow:
                              "0 0 3px white, 0 0 3px white, 0 0 3px white",
                          }}
                        >
                          {format(day, "d")}
                        </span>
                      </div>
                    );

                    if (canClick) {
                      // Admin: clickable cell, no tooltip (dialog instead)
                      return <div key={key}>{cell}</div>;
                    }

                    return (
                      <Tooltip key={key}>
                        <TooltipTrigger asChild>{cell}</TooltipTrigger>
                        <TooltipContent>
                          <p className="font-medium">
                            {format(day, "PPP", { locale: dateFnsLocale })}
                          </p>
                          {(() => {
                            const tooltipExams = examDates?.filter((exam) => examOverlapsDay(exam, key)) ?? [];
                            return tooltipExams.length > 0 && (
                              <div className="mb-1">
                                {tooltipExams.map((exam) => (
                                  <p key={exam.id} className="text-xs text-blue-400 font-medium">
                                    {exam.title}
                                  </p>
                                ))}
                              </div>
                            );
                          })()}
                          {d && d.people > 0 ? (
                            <>
                              <p>
                                {t("heatmap.unavailable", { people: d.people, total: totalParticipants })}
                                {d.total < d.people && (
                                  <span className="text-muted-foreground">
                                    {" "}
                                    ({t("heatmap.partial", { count: d.people - Math.floor(d.total) })})
                                  </span>
                                )}
                              </p>
                              {(d.hardPeople > 0 || d.softPeople > 0) && (
                                <p className="text-xs text-muted-foreground">
                                  {d.hardPeople > 0 && t("heatmap.hard", { count: d.hardPeople })}
                                  {d.hardPeople > 0 && d.softPeople > 0 && ", "}
                                  {d.softPeople > 0 && t("heatmap.soft", { count: d.softPeople })}
                                </p>
                              )}
                            </>
                          ) : (
                            <p>
                              {t("heatmap.noneUnavailable", { total: totalParticipants })}
                            </p>
                          )}
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Day detail dialog (admin only) */}
      <Dialog
        open={selectedDay !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedDay(null);
        }}
      >
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>
              {selectedDay &&
                format(
                  new Date(selectedDay + "T00:00:00Z"),
                  "EEEE, PPP",
                  { locale: dateFnsLocale }
                )}
            </DialogTitle>
          </DialogHeader>

          {selectedDay && (() => {
            const d = heatmap[selectedDay];
            return (
              <div className="space-y-4">
                {/* Exam dates for this day */}
                {dayExams.length > 0 && (
                  <div className="space-y-1">
                    {dayExams.map((exam) => {
                      const es = new Date(exam.startDate);
                      const ee = new Date(exam.endDate);
                      const isAllDay =
                        es.getUTCHours() === 0 && es.getUTCMinutes() === 0 &&
                        ee.getUTCHours() === 23 && ee.getUTCMinutes() === 59;
                      const timeStr = isAllDay
                        ? t("exam.allDay")
                        : `${String(es.getUTCHours()).padStart(2, "0")}:${String(es.getUTCMinutes()).padStart(2, "0")} – ${String(ee.getUTCHours()).padStart(2, "0")}:${String(ee.getUTCMinutes()).padStart(2, "0")}`;
                      return (
                        <div key={exam.id} className="flex items-center gap-2 text-sm">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
                          <span className="font-medium">{exam.title}</span>
                          <span className="text-muted-foreground text-xs">{timeStr}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Summary */}
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span>
                    {t("heatmap.unavailable", { people: d ? d.people : 0, total: totalParticipants })}
                  </span>
                  {d && d.hardPeople > 0 && (
                    <Badge variant="destructive" className="text-xs">
                      {t("heatmap.hard", { count: d.hardPeople })}
                    </Badge>
                  )}
                  {d && d.softPeople > 0 && (
                    <Badge variant="secondary" className="text-xs">
                      {t("heatmap.soft", { count: d.softPeople })}
                    </Badge>
                  )}
                </div>

                <Separator />

                {dayEntries.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-2">
                    {t("heatmap.noUnavailabilities")}
                  </p>
                ) : (
                  <div className="space-y-3 max-h-[400px] overflow-y-auto">
                    {dayEntries.map((entry, i) => (
                      <div key={i} className="flex items-start gap-3 text-sm">
                        <Badge
                          variant={
                            entry.severity === "hard"
                              ? "destructive"
                              : "secondary"
                          }
                          className="mt-0.5 shrink-0 text-xs"
                        >
                          {entry.severity}
                        </Badge>
                        <div className="min-w-0 flex-1">
                          <p className="font-medium truncate">
                            {entry.participantName}
                          </p>
                          <p className="text-muted-foreground text-xs">
                            {formatEntryTime(entry, selectedDay, t)}
                          </p>
                          {entry.note && (
                            <p className="text-muted-foreground text-xs mt-0.5 truncate">
                              {entry.note}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
    </>
  );
}
