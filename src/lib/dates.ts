import {
  eachDayOfInterval,
  startOfDay,
  endOfDay,
  isWithinInterval,
  format,
  parseISO,
} from "date-fns";

export function getDaysInRange(start: Date, end: Date): Date[] {
  return eachDayOfInterval({ start: startOfDay(start), end: startOfDay(end) });
}

export function doesEntryOverlapDay(
  entryStart: Date,
  entryEnd: Date,
  day: Date
): boolean {
  const dayStart = startOfDay(day);
  const dayEnd = endOfDay(day);
  return entryStart <= dayEnd && entryEnd >= dayStart;
}

export function formatDateRange(start: Date, end: Date): string {
  const s = format(start, "MMM d, yyyy");
  const e = format(end, "MMM d, yyyy");
  return s === e ? s : `${s} – ${e}`;
}

export function formatDateForDisplay(date: Date | string): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  return format(d, "MMM d, yyyy");
}

export function formatTimeForDisplay(date: Date | string): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  return format(d, "HH:mm");
}

export function isFullDay(start: Date, end: Date): boolean {
  const s = typeof start === "string" ? parseISO(start) : start;
  const e = typeof end === "string" ? parseISO(end) : end;
  return (
    s.getHours() === 0 &&
    s.getMinutes() === 0 &&
    e.getHours() === 23 &&
    e.getMinutes() === 59
  );
}

export { isWithinInterval, startOfDay, endOfDay, format, parseISO };
