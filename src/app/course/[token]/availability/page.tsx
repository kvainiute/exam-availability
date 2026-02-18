"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { format, parse, addDays, addWeeks, addMonths } from "date-fns";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import CourseNavbar from "@/components/course-navbar";
import { CalendarIcon } from "lucide-react";

// --- Types ---

interface CourseData {
  course: {
    id: string;
    name: string;
    dateRangeStart: string;
    dateRangeEnd: string;
    referenceTimezone: string;
  };
  participant: {
    id: string;
    email: string;
    displayName: string | null;
    role: string;
    respondedAt: string | null;
  };
  myEntries: Entry[];
  heatmap: Record<string, { total: number; hard: number; soft: number; people: number; hardPeople: number; softPeople: number; hours: { total: number; hard: number; soft: number }[] }>;
  totalParticipants: number;
}

interface Entry {
  id?: string;
  startDate: string;
  endDate: string;
  severity: string;
  note: string | null;
}

type RepeatOption = "none" | "every-day" | "every-week" | "every-month" | "custom";

interface CustomRepeat {
  frequency: number;
  unit: "day" | "week" | "month";
  weekdays: number[]; // 0=Sun..6=Sat
}

interface DraftEntry {
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  severity: "hard" | "soft";
  note: string;
  isFullDay: boolean;
  repeat: RepeatOption;
  customRepeat: CustomRepeat;
}

function newDraftEntry(): DraftEntry {
  return {
    startDate: "",
    endDate: "",
    startTime: "09:00",
    endTime: "10:00",
    severity: "hard",
    note: "",
    isFullDay: true,
    repeat: "none",
    customRepeat: { frequency: 1, unit: "week", weekdays: [] },
  };
}

// --- Helpers ---

function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function minutesToTime(minutes: number): string {
  const clamped = Math.max(0, Math.min(minutes, 23 * 60 + 59));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function formatDateStr(dateStr: string): string {
  if (!dateStr) return "";
  const d = parse(dateStr, "yyyy-MM-dd", new Date());
  return format(d, "MMM d, yyyy");
}

// --- DatePickerButton ---

function DatePickerButton({
  value,
  onChange,
  minDate,
  maxDate,
}: {
  value: string;
  onChange: (dateStr: string) => void;
  minDate?: string;
  maxDate?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = value ? parse(value, "yyyy-MM-dd", new Date()) : undefined;

  const disabled = (date: Date) => {
    if (minDate) {
      const min = parse(minDate, "yyyy-MM-dd", new Date());
      if (date < min) return true;
    }
    if (maxDate) {
      const max = parse(maxDate, "yyyy-MM-dd", new Date());
      if (date > max) return true;
    }
    return false;
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn(
            "w-[140px] justify-start text-left font-normal",
            !value && "text-muted-foreground"
          )}
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {value ? formatDateStr(value) : "Pick a date"}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          weekStartsOn={1}
          selected={selected}
          onSelect={(date) => {
            if (date) {
              onChange(format(date, "yyyy-MM-dd"));
              setOpen(false);
            }
          }}
          disabled={disabled}
          defaultMonth={selected}
        />
      </PopoverContent>
    </Popover>
  );
}

// --- Main Component ---

export default function CoursePage() {
  const params = useParams();
  const token = params.token as string;

  const [data, setData] = useState<CourseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  const [entries, setEntries] = useState<DraftEntry[]>([]);
  const [draft, setDraft] = useState<DraftEntry>(newDraftEntry());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [noUnavailabilities, setNoUnavailabilities] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch(`/api/course/${token}`);
      if (!res.ok) {
        setError("Course not found or invalid link");
        return;
      }
      const courseData: CourseData = await res.json();
      setData(courseData);

      localStorage.setItem(`token:${courseData.course.id}`, token);

      const existing = courseData.myEntries.map((e) => {
        const start = new Date(e.startDate);
        const end = new Date(e.endDate);
        const isFullDay =
          start.getUTCHours() === 0 &&
          start.getUTCMinutes() === 0 &&
          end.getUTCHours() === 23 &&
          end.getUTCMinutes() === 59;

        return {
          startDate: start.toISOString().split("T")[0],
          endDate: end.toISOString().split("T")[0],
          startTime: isFullDay
            ? "09:00"
            : `${String(start.getUTCHours()).padStart(2, "0")}:${String(start.getUTCMinutes()).padStart(2, "0")}`,
          endTime: isFullDay
            ? "10:00"
            : `${String(end.getUTCHours()).padStart(2, "0")}:${String(end.getUTCMinutes()).padStart(2, "0")}`,
          severity: e.severity as "hard" | "soft",
          note: e.note || "",
          isFullDay,
          repeat: "none" as RepeatOption,
          customRepeat: { frequency: 1, unit: "week" as const, weekdays: [] as number[] },
        };
      });
      setEntries(existing);
    } catch {
      setError("Failed to load course data");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // --- Smart event handlers ---

  function handleStartDateChange(dateStr: string) {
    setDraft((d) => {
      const newDraft = { ...d, startDate: dateStr };
      // Auto-follow: if endDate is empty, same as old startDate, or before new startDate
      if (!d.endDate || d.endDate === d.startDate || d.endDate < dateStr) {
        newDraft.endDate = dateStr;
      }
      return newDraft;
    });
  }

  function handleEndDateChange(dateStr: string) {
    setDraft((d) => {
      // Clamp: don't allow before startDate
      if (d.startDate && dateStr < d.startDate) {
        return { ...d, endDate: d.startDate };
      }
      return { ...d, endDate: dateStr };
    });
  }

  function handleStartTimeChange(time: string) {
    setDraft((d) => {
      const oldStartMin = timeToMinutes(d.startTime);
      const oldEndMin = timeToMinutes(d.endTime);
      const gap = oldEndMin - oldStartMin;
      const newStartMin = timeToMinutes(time);
      // Maintain the same duration gap, clamped to 23:59
      const newEndMin = Math.min(newStartMin + (gap > 0 ? gap : 60), 23 * 60 + 59);
      return {
        ...d,
        startTime: time,
        endTime: minutesToTime(newEndMin),
      };
    });
  }

  function handleEndTimeChange(time: string) {
    setDraft((d) => {
      // Clamp: don't allow before startTime when on same day
      if (d.startDate === d.endDate && time < d.startTime) {
        return { ...d, endTime: d.startTime };
      }
      return { ...d, endTime: time };
    });
  }

  function handleAllDayToggle(checked: boolean) {
    setDraft((d) => ({
      ...d,
      isFullDay: checked,
      startTime: checked ? "00:00" : "09:00",
      endTime: checked ? "23:59" : "10:00",
    }));
  }

  // --- Repeat expansion ---

  function expandRepeats(base: DraftEntry, courseEndDate: string): DraftEntry[] {
    if (base.repeat === "none") {
      return [{ ...base, repeat: "none" }];
    }

    const results: DraftEntry[] = [];
    const start = parse(base.startDate, "yyyy-MM-dd", new Date());
    const end = parse(base.endDate || base.startDate, "yyyy-MM-dd", new Date());
    const durationDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    const limit = parse(courseEndDate, "yyyy-MM-dd", new Date());

    function stepFn(date: Date, steps: number): Date {
      if (base.repeat === "every-day") return addDays(date, steps);
      if (base.repeat === "every-week") return addWeeks(date, steps);
      if (base.repeat === "every-month") return addMonths(date, steps);
      // custom
      const { frequency, unit } = base.customRepeat;
      const total = frequency * steps;
      if (unit === "day") return addDays(date, total);
      if (unit === "week") return addWeeks(date, total);
      return addMonths(date, total);
    }

    // For custom weekly with specific weekdays
    if (base.repeat === "custom" && base.customRepeat.unit === "week" && base.customRepeat.weekdays.length > 0) {
      let weekStart = start;
      // Iterate week by week
      while (weekStart <= limit) {
        for (const dayOfWeek of base.customRepeat.weekdays) {
          // Find the date for this weekday in the current week
          const currentDow = weekStart.getDay();
          const diff = dayOfWeek - currentDow;
          const candidate = addDays(weekStart, diff);
          if (candidate < start) continue;
          if (candidate > limit) continue;
          results.push({
            ...base,
            startDate: format(candidate, "yyyy-MM-dd"),
            endDate: format(addDays(candidate, durationDays), "yyyy-MM-dd"),
            repeat: "none",
          });
        }
        weekStart = addWeeks(weekStart, base.customRepeat.frequency);
      }
    } else {
      // Standard stepping
      let current = start;
      let step = 0;
      while (current <= limit) {
        results.push({
          ...base,
          startDate: format(current, "yyyy-MM-dd"),
          endDate: format(addDays(current, durationDays), "yyyy-MM-dd"),
          repeat: "none",
        });
        step++;
        current = stepFn(start, step);
      }
    }

    return results;
  }

  async function saveEntriesList(list: DraftEntry[]) {
    setSaving(true);
    setSaveMessage("");

    const apiEntries = list.map((e) => {
      let startDate: string;
      let endDate: string;

      if (e.isFullDay) {
        startDate = new Date(`${e.startDate}T00:00:00Z`).toISOString();
        endDate = new Date(`${e.endDate || e.startDate}T23:59:00Z`).toISOString();
      } else {
        startDate = new Date(`${e.startDate}T${e.startTime}:00Z`).toISOString();
        endDate = new Date(`${e.endDate || e.startDate}T${e.endTime}:00Z`).toISOString();
      }

      return {
        startDate,
        endDate,
        severity: e.severity,
        note: e.note || undefined,
      };
    });

    try {
      const res = await fetch(`/api/course/${token}/availability`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entries: apiEntries }),
      });

      if (!res.ok) {
        const d = await res.json();
        setSaveMessage(d.error || "Failed to save");
        return;
      }

      setSaveMessage("Saved successfully!");
      fetchData();
    } catch {
      setSaveMessage("Failed to save");
    } finally {
      setSaving(false);
    }
  }

  function addEntry() {
    if (!draft.startDate) return;
    const entry = { ...draft };
    if (!entry.endDate) entry.endDate = entry.startDate;

    const expanded = data
      ? expandRepeats(entry, data.course.dateRangeEnd.split("T")[0])
      : [{ ...entry, repeat: "none" as RepeatOption }];

    const newEntries = [...entries, ...expanded];
    setEntries(newEntries);
    setDraft(newDraftEntry());
    setDialogOpen(false);
    setNoUnavailabilities(false);
    saveEntriesList(newEntries);
  }

  function removeEntry(index: number) {
    const newEntries = entries.filter((_, i) => i !== index);
    setEntries(newEntries);
    saveEntriesList(newEntries);
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Loading…</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Error</CardTitle>
            <CardDescription>{error || "Something went wrong"}</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const isAdmin = data.participant.role === "admin";
  const courseEndFormatted = formatDateStr(data.course.dateRangeEnd.split("T")[0]);
  const courseStartDate = data.course.dateRangeStart.split("T")[0];
  const courseEndDate = data.course.dateRangeEnd.split("T")[0];

  const WEEKDAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

  return (
    <div className="min-h-screen">
      <CourseNavbar
        courseName={data.course.name}
        courseId={data.course.id}
        token={token}
        isAdmin={isAdmin}
        activePage="availability"
        email={data.participant.email}
      />
      <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-6">
        <div className="flex items-center gap-2">
          <Badge variant={isAdmin ? "default" : "secondary"}>
            {isAdmin ? "Admin" : "Member"}
          </Badge>
          <Badge variant="outline">{data.participant.email}</Badge>
          {data.participant.respondedAt && (
            <Badge variant="outline" className="text-green-600">
              Responded
            </Badge>
          )}
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-4">
              <div className="space-y-1.5">
                <CardTitle>Your Unavailability</CardTitle>
                <CardDescription>
                  Mark dates when you <strong>cannot</strong> take exams.
                </CardDescription>
              </div>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                  Add Unavailable Period
                </Button>
              </DialogTrigger>
            </CardHeader>
            <CardContent className="space-y-4">
              {entries.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Dates</TableHead>
                      <TableHead>Time</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Note</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {entries.map((entry, i) => (
                      <TableRow key={i}>
                        <TableCell>
                          {entry.startDate === entry.endDate || !entry.endDate
                            ? entry.startDate
                            : `${entry.startDate} – ${entry.endDate}`}
                        </TableCell>
                        <TableCell>
                          {entry.isFullDay
                            ? "Full day"
                            : `${entry.startTime} – ${entry.endTime}`}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              entry.severity === "hard"
                                ? "destructive"
                                : "secondary"
                            }
                          >
                            {entry.severity}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-[200px] truncate">
                          {entry.note || "—"}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeEntry(i)}
                            disabled={saving}
                          >
                            Remove
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <>
                  <label className="flex items-center gap-2 text-sm text-muted-foreground border rounded-lg p-4">
                    <input
                      type="checkbox"
                      checked={noUnavailabilities}
                      onChange={(e) => setNoUnavailabilities(e.target.checked)}
                    />
                    I have no unavailabilities to declare — I am available for all dates
                  </label>
                  <Button
                    onClick={() => saveEntriesList([])}
                    disabled={saving || !noUnavailabilities}
                  >
                    {saving ? "Saving…" : "Confirm Availability"}
                  </Button>
                </>
              )}

              {saveMessage && (
                <p
                  className={`text-sm ${saveMessage.includes("success") ? "text-green-600" : "text-destructive"}`}
                >
                  {saveMessage}
                </p>
              )}
            </CardContent>
          </Card>

          {/* --- macOS Calendar-style Dialog --- */}
          <DialogContent className="sm:max-w-[420px] p-0">
            <DialogHeader className="px-6 pt-6 pb-0">
              <DialogTitle>Add Unavailable Period</DialogTitle>
            </DialogHeader>

            <div className="px-6 pb-6">
              {/* All-day row */}
              <div className="flex items-center justify-between py-3">
                <span className="text-sm font-medium">All-day</span>
                <Switch
                  checked={draft.isFullDay}
                  onCheckedChange={handleAllDayToggle}
                />
              </div>
              <Separator />

              {/* Starts row */}
              <div className="flex items-center justify-between py-3">
                <span className="text-sm text-muted-foreground w-16">Starts<span className="text-destructive"> *</span></span>
                <div className="flex items-center gap-2">
                  <DatePickerButton
                    value={draft.startDate}
                    onChange={handleStartDateChange}
                    minDate={courseStartDate}
                    maxDate={courseEndDate}
                  />
                  {!draft.isFullDay && (
                    <Input
                      type="time"
                      className="w-[110px]"
                      value={draft.startTime}
                      onChange={(e) => handleStartTimeChange(e.target.value)}
                    />
                  )}
                </div>
              </div>
              <Separator />

              {/* Ends row */}
              <div className="flex items-center justify-between py-3">
                <span className="text-sm text-muted-foreground w-16">Ends<span className="text-destructive"> *</span></span>
                <div className="flex items-center gap-2">
                  <DatePickerButton
                    value={draft.endDate}
                    onChange={handleEndDateChange}
                    minDate={draft.startDate || courseStartDate}
                    maxDate={courseEndDate}
                  />
                  {!draft.isFullDay && (
                    <Input
                      type="time"
                      className="w-[110px]"
                      value={draft.endTime}
                      onChange={(e) => handleEndTimeChange(e.target.value)}
                    />
                  )}
                </div>
              </div>
              <Separator />

              {/* Repeat row */}
              <div className="flex items-center justify-between py-3">
                <span className="text-sm text-muted-foreground w-16">Repeat</span>
                <Select
                  value={draft.repeat}
                  onValueChange={(v) =>
                    setDraft((d) => ({ ...d, repeat: v as RepeatOption }))
                  }
                >
                  <SelectTrigger className="w-[200px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    <SelectItem value="every-day">Every Day</SelectItem>
                    <SelectItem value="every-week">Every Week</SelectItem>
                    <SelectItem value="every-month">Every Month</SelectItem>
                    <SelectItem value="custom">Custom…</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Custom repeat options */}
              {draft.repeat === "custom" && (
                <div className="pb-3 space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">Every</span>
                    <Input
                      type="number"
                      min={1}
                      max={99}
                      className="w-[60px]"
                      value={draft.customRepeat.frequency}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          customRepeat: {
                            ...d.customRepeat,
                            frequency: Math.max(1, parseInt(e.target.value) || 1),
                          },
                        }))
                      }
                    />
                    <Select
                      value={draft.customRepeat.unit}
                      onValueChange={(v) =>
                        setDraft((d) => ({
                          ...d,
                          customRepeat: {
                            ...d.customRepeat,
                            unit: v as "day" | "week" | "month",
                          },
                        }))
                      }
                    >
                      <SelectTrigger className="w-[110px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="day">
                          {draft.customRepeat.frequency === 1 ? "day" : "days"}
                        </SelectItem>
                        <SelectItem value="week">
                          {draft.customRepeat.frequency === 1 ? "week" : "weeks"}
                        </SelectItem>
                        <SelectItem value="month">
                          {draft.customRepeat.frequency === 1 ? "month" : "months"}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {draft.customRepeat.unit === "week" && (
                    <div className="space-y-1.5">
                      <span className="text-sm text-muted-foreground">On</span>
                      <div className="flex gap-1">
                        {WEEKDAY_LABELS.map((label, idx) => {
                          const active = draft.customRepeat.weekdays.includes(idx);
                          return (
                            <Button
                              key={idx}
                              type="button"
                              variant={active ? "default" : "outline"}
                              size="sm"
                              className="w-9 h-9 p-0 text-xs"
                              onClick={() =>
                                setDraft((d) => {
                                  const weekdays = active
                                    ? d.customRepeat.weekdays.filter((w) => w !== idx)
                                    : [...d.customRepeat.weekdays, idx].sort();
                                  return {
                                    ...d,
                                    customRepeat: { ...d.customRepeat, weekdays },
                                  };
                                })
                              }
                            >
                              {label}
                            </Button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Repeat "until" info */}
              {draft.repeat !== "none" && (
                <p className="text-xs text-muted-foreground pb-1">
                  Until {courseEndFormatted}
                </p>
              )}

              {draft.repeat !== "none" && <Separator />}

              {/* Type row */}
              <div className="py-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground w-16">Type<span className="text-destructive"> *</span></span>
                  <Select
                    value={draft.severity}
                    onValueChange={(v) =>
                      setDraft((d) => ({
                        ...d,
                        severity: v as "hard" | "soft",
                      }))
                    }
                  >
                    <SelectTrigger className="w-[200px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hard">Hard</SelectItem>
                      <SelectItem value="soft">Soft</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <p className="text-xs text-muted-foreground">
                  {draft.severity === "hard"
                    ? "Hard — absolutely cannot attend, exam must not be scheduled here"
                    : "Soft — prefer not to, but could attend if no other option"}
                </p>
              </div>
              <Separator />

              {/* Note row */}
              <div className="flex items-center justify-between py-3">
                <span className="text-sm text-muted-foreground w-16">Note</span>
                <Input
                  className="flex-1 ml-2"
                  value={draft.note}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, note: e.target.value }))
                  }
                  placeholder="e.g. Family vacation"
                />
              </div>

              {/* Add button */}
              <Button
                onClick={addEntry}
                disabled={!draft.startDate}
                className="w-full mt-3"
              >
                Add Entry
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
