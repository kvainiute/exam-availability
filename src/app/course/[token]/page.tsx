"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import Link from "next/link";
import HeatmapCalendar from "@/components/heatmap-calendar";
import CourseNavbar from "@/components/course-navbar";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLocale } from "@/components/language-provider";

interface HeatmapEntry {
  participantName: string;
  startDate: string;
  endDate: string;
  severity: string;
  note: string | null;
}

interface ExamDate {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
}

interface HeatmapData {
  course: {
    id: string;
    name: string;
    dateRangeStart: string;
    dateRangeEnd: string;
    referenceTimezone: string;
    defaultLocale: string;
  };
  heatmap: Record<string, { total: number; hard: number; soft: number; people: number; hardPeople: number; softPeople: number; hours: { total: number; hard: number; soft: number }[] }>;
  entries: HeatmapEntry[];
  examDates: ExamDate[];
  totalParticipants: number;
}

interface ParticipantInfo {
  role: string;
  respondedAt: string | null;
  email: string;
}

export default function CourseOrHeatmapPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = params.token as string;
  const queryToken = searchParams.get("token");
  const { t, applyCourseLocale } = useLocale();

  const [heatmapData, setHeatmapData] = useState<HeatmapData | null>(null);
  const [participantInfo, setParticipantInfo] = useState<ParticipantInfo | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Exam dates state
  const [examDates, setExamDates] = useState<ExamDate[]>([]);
  const [showAddExam, setShowAddExam] = useState(false);
  const [examForm, setExamForm] = useState({ title: "", date: "", startTime: "", endTime: "" });
  const [addingExam, setAddingExam] = useState(false);
  const [examError, setExamError] = useState("");

  const resolve = useCallback(async () => {
    try {
      // Try as courseId first (public heatmap)
      const heatmapRes = await fetch(`/api/heatmap/${id}`);
      if (heatmapRes.ok) {
        const data: HeatmapData = await heatmapRes.json();
        setHeatmapData(data);
        applyCourseLocale(data.course.defaultLocale as "en" | "lt");
        setLoading(false);
        return;
      }

      // Not a courseId — try as participant token
      const courseRes = await fetch(`/api/course/${id}`);
      if (courseRes.ok) {
        // This is a participant token — redirect to availability
        router.replace(`/course/${id}/availability`);
        return;
      }

      setError("heatmap.notFound");
    } catch {
      setError("heatmap.failedLoad");
    } finally {
      setLoading(false);
    }
  }, [id, router, applyCourseLocale]);

  // Once we know it's a heatmap page, check if user has a stored token
  // by reading it from localStorage
  useEffect(() => {
    resolve();
  }, [resolve]);

  useEffect(() => {
    if (!heatmapData) return;
    // Prefer token from URL query param, fall back to localStorage
    const effectiveToken =
      queryToken || localStorage.getItem(`token:${heatmapData.course.id}`);
    if (effectiveToken) {
      // Persist so future visits without query param still work
      localStorage.setItem(`token:${heatmapData.course.id}`, effectiveToken);
      setToken(effectiveToken);
      fetch(`/api/course/${effectiveToken}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data) {
            setParticipantInfo({
              role: data.participant.role,
              respondedAt: data.participant.respondedAt,
              email: data.participant.email,
            });
          }
        })
        .catch(() => {});
    }
  }, [heatmapData, queryToken]);

  // Sync exam dates from heatmap data
  useEffect(() => {
    if (heatmapData?.examDates) {
      setExamDates(heatmapData.examDates);
    }
  }, [heatmapData]);

  const isAdmin = participantInfo?.role === "admin";

  const handleAddExam = async () => {
    if (!token || !examForm.title || !examForm.date) return;
    setAddingExam(true);
    setExamError("");
    try {
      const startDate = examForm.startTime
        ? new Date(`${examForm.date}T${examForm.startTime}:00Z`).toISOString()
        : new Date(`${examForm.date}T00:00:00Z`).toISOString();
      const endDate = examForm.endTime
        ? new Date(`${examForm.date}T${examForm.endTime}:00Z`).toISOString()
        : new Date(`${examForm.date}T23:59:00Z`).toISOString();

      const res = await fetch(`/api/course/${token}/exam-dates`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: examForm.title, startDate, endDate }),
      });
      if (!res.ok) throw new Error();
      const { examDate } = await res.json();
      setExamDates((prev) => [...prev, examDate].sort((a, b) =>
        new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
      ));
      setShowAddExam(false);
      setExamForm({ title: "", date: "", startTime: "", endTime: "" });
    } catch {
      setExamError(t("exam.failedAdd"));
    } finally {
      setAddingExam(false);
    }
  };

  const handleDeleteExam = async (examId: string) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/course/${token}/exam-dates`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: examId }),
      });
      if (!res.ok) throw new Error();
      setExamDates((prev) => prev.filter((e) => e.id !== examId));
    } catch {
      setExamError(t("exam.failedDelete"));
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen">
        <div className="border-b bg-background sticky top-0 z-10">
          <div className="max-w-6xl mx-auto px-4 md:px-8 flex items-center gap-6 h-14">
            <Skeleton className="h-5 w-40" />
            <div className="ml-auto flex items-center gap-1">
              <Skeleton className="h-8 w-20 rounded-md" />
              <Skeleton className="h-8 w-20 rounded-md" />
            </div>
          </div>
        </div>
        <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-6">
          <Skeleton className="h-5 w-64" />
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-56" />
              <Skeleton className="h-4 w-80 mt-1" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-64 w-full rounded-md" />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (error || !heatmapData) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>{t("common.error")}</CardTitle>
            <CardDescription>{error ? t(error as "heatmap.notFound" | "heatmap.failedLoad") : t("common.somethingWrong")}</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <CourseNavbar
        courseName={heatmapData.course.name}
        courseId={heatmapData.course.id}
        token={token || undefined}
        isAdmin={participantInfo?.role === "admin"}
        activePage="heatmap"
        email={participantInfo?.email}
      />
      <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-6">
        <div>
          <p className="text-muted-foreground">
            {new Date(heatmapData.course.dateRangeStart).toLocaleDateString()}{" "}
            – {new Date(heatmapData.course.dateRangeEnd).toLocaleDateString()}{" "}
            · {heatmapData.course.referenceTimezone}
          </p>
        </div>

        {token && participantInfo && !participantInfo.respondedAt && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
            {t("heatmap.notSubmitted")}
            <Link
              href={`/course/${token}/availability`}
              className="font-medium underline underline-offset-4"
            >
              {t("heatmap.fillNow")}
            </Link>
          </div>
        )}

        {/* Exam dates card */}
        {(examDates.length > 0 || (isAdmin && token)) && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-base">{t("exam.title")}</CardTitle>
              {isAdmin && token && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAddExam(true)}
                >
                  {t("exam.addExam")}
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {examError && (
                <p className="text-sm text-destructive mb-2">{examError}</p>
              )}
              {examDates.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("exam.noExams")}</p>
              ) : (
                <div className="space-y-2">
                  {examDates.map((exam) => {
                    const start = new Date(exam.startDate);
                    const end = new Date(exam.endDate);
                    const isAllDay =
                      start.getUTCHours() === 0 &&
                      start.getUTCMinutes() === 0 &&
                      end.getUTCHours() === 23 &&
                      end.getUTCMinutes() === 59;
                    const dateStr = start.toLocaleDateString();
                    const timeStr = isAllDay
                      ? t("exam.allDay")
                      : `${String(start.getUTCHours()).padStart(2, "0")}:${String(start.getUTCMinutes()).padStart(2, "0")} – ${String(end.getUTCHours()).padStart(2, "0")}:${String(end.getUTCMinutes()).padStart(2, "0")}`;

                    return (
                      <div
                        key={exam.id}
                        className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-medium truncate">{exam.title}</span>
                          <span className="text-muted-foreground shrink-0">
                            {dateStr} · {timeStr}
                          </span>
                        </div>
                        {isAdmin && token && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive shrink-0 ml-2"
                            onClick={() => handleDeleteExam(exam.id)}
                          >
                            {t("exam.delete")}
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>{t("heatmap.title")}</CardTitle>
            <CardDescription>
              {t("heatmap.description", { count: heatmapData.totalParticipants })}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <HeatmapCalendar
              dateRangeStart={heatmapData.course.dateRangeStart}
              dateRangeEnd={heatmapData.course.dateRangeEnd}
              heatmap={heatmapData.heatmap}
              totalParticipants={heatmapData.totalParticipants}
              entries={heatmapData.entries}
              examDates={examDates}
              isAdmin={isAdmin}
            />
          </CardContent>
        </Card>
      </div>

      {/* Add exam date dialog */}
      <Dialog open={showAddExam} onOpenChange={setShowAddExam}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>{t("exam.addExam")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t("exam.examTitle")}</Label>
              <Input
                value={examForm.title}
                onChange={(e) => setExamForm((f) => ({ ...f, title: e.target.value }))}
                placeholder={t("exam.examTitle")}
              />
            </div>
            <div className="space-y-2">
              <Label>{t("exam.date")}</Label>
              <Input
                type="date"
                value={examForm.date}
                onChange={(e) => setExamForm((f) => ({ ...f, date: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>{t("avail.starts")}</Label>
                <Input
                  type="time"
                  value={examForm.startTime}
                  onChange={(e) => setExamForm((f) => ({ ...f, startTime: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>{t("avail.ends")}</Label>
                <Input
                  type="time"
                  value={examForm.endTime}
                  onChange={(e) => setExamForm((f) => ({ ...f, endTime: e.target.value }))}
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("exam.allDay")}
            </p>
            {examError && (
              <p className="text-sm text-destructive">{examError}</p>
            )}
            <Button
              className="w-full"
              disabled={addingExam || !examForm.title || !examForm.date}
              onClick={handleAddExam}
            >
              {addingExam ? t("exam.adding") : t("exam.add")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
