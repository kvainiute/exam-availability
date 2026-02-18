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
import { useLocale } from "@/components/language-provider";

interface HeatmapEntry {
  participantName: string;
  startDate: string;
  endDate: string;
  severity: string;
  note: string | null;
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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">{t("common.loading")}</p>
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
              isAdmin={participantInfo?.role === "admin"}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
