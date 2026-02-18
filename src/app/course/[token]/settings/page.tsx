"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import CourseNavbar from "@/components/course-navbar";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale } from "@/components/language-provider";

const COMMON_TIMEZONES = [
  "Europe/Vilnius",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Europe/Helsinki",
  "Europe/Warsaw",
  "Europe/Riga",
  "Europe/Tallinn",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Asia/Tokyo",
  "Australia/Sydney",
  "UTC",
];

interface CourseInfo {
  course: {
    id: string;
    name: string;
    dateRangeStart: string;
    dateRangeEnd: string;
    referenceTimezone: string;
    defaultLocale: string;
  };
  participant: {
    id: string;
    email: string;
    role: string;
  };
}

export default function SettingsPage() {
  const params = useParams();
  const token = params.token as string;
  const { t, applyCourseLocale } = useLocale();

  const [courseInfo, setCourseInfo] = useState<CourseInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [name, setName] = useState("");
  const [dateRangeStart, setDateRangeStart] = useState("");
  const [dateRangeEnd, setDateRangeEnd] = useState("");
  const [referenceTimezone, setReferenceTimezone] = useState("");
  const [defaultLocale, setDefaultLocale] = useState("en");

  const [saving, setSaving] = useState(false);
  const [saveResult, setSaveResult] = useState<"saved" | "failed" | "">("");

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch(`/api/course/${token}`);
      if (!res.ok) {
        setError("avail.notFound");
        return;
      }

      const data: CourseInfo = await res.json();
      setCourseInfo(data);
      applyCourseLocale(data.course.defaultLocale as "en" | "lt");

      if (data.participant.role !== "admin") {
        setError("settings.adminOnly");
        return;
      }

      // Pre-populate form
      setName(data.course.name);
      setDateRangeStart(data.course.dateRangeStart.slice(0, 10));
      setDateRangeEnd(data.course.dateRangeEnd.slice(0, 10));
      setReferenceTimezone(data.course.referenceTimezone);
      setDefaultLocale(data.course.defaultLocale);
    } catch {
      setError("settings.failed");
    } finally {
      setLoading(false);
    }
  }, [token, applyCourseLocale]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaveResult("");

    try {
      const res = await fetch(`/api/course/${token}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          dateRangeStart: new Date(dateRangeStart).toISOString(),
          dateRangeEnd: new Date(dateRangeEnd).toISOString(),
          referenceTimezone,
          defaultLocale,
        }),
      });

      if (!res.ok) {
        setSaveResult("failed");
        return;
      }

      setSaveResult("saved");
    } catch {
      setSaveResult("failed");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen">
        <div className="border-b bg-background sticky top-0 z-10">
          <div className="max-w-6xl mx-auto px-4 md:px-8 flex items-center gap-6 h-14">
            <Skeleton className="h-5 w-40" />
            <div className="ml-auto flex items-center gap-1">
              <Skeleton className="h-8 w-20 rounded-md" />
              <Skeleton className="h-8 w-20 rounded-md" />
              <Skeleton className="h-8 w-20 rounded-md" />
            </div>
          </div>
        </div>
        <div className="p-4 md:p-8 max-w-2xl mx-auto space-y-6">
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-72 mt-1" />
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-10 w-full rounded-md" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <div className="grid grid-cols-2 gap-4">
                  <Skeleton className="h-10 w-full rounded-md" />
                  <Skeleton className="h-10 w-full rounded-md" />
                </div>
              </div>
              <div className="space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-10 w-full rounded-md" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-10 w-full rounded-md" />
              </div>
              <Skeleton className="h-10 w-full rounded-md" />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (error || !courseInfo) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>{t("common.error")}</CardTitle>
            <CardDescription>
              {error
                ? t(error as "avail.notFound" | "settings.adminOnly" | "settings.failed")
                : t("common.somethingWrong")}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <CourseNavbar
        courseName={courseInfo.course.name}
        courseId={courseInfo.course.id}
        token={token}
        isAdmin={true}
        activePage="settings"
        email={courseInfo.participant.email}
      />
      <div className="p-4 md:p-8 max-w-2xl mx-auto space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>{t("settings.title")}</CardTitle>
            <CardDescription>{t("settings.description")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">{t("settings.name")}</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label>{t("settings.dateRange")}</Label>
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    type="date"
                    value={dateRangeStart}
                    onChange={(e) => setDateRangeStart(e.target.value)}
                    required
                  />
                  <Input
                    type="date"
                    value={dateRangeEnd}
                    onChange={(e) => setDateRangeEnd(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="tz">{t("settings.timezone")}</Label>
                <Select
                  value={referenceTimezone}
                  onValueChange={setReferenceTimezone}
                >
                  <SelectTrigger id="tz">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COMMON_TIMEZONES.map((tz) => (
                      <SelectItem key={tz} value={tz}>
                        {tz}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="locale">{t("settings.locale")}</Label>
                <Select value={defaultLocale} onValueChange={setDefaultLocale}>
                  <SelectTrigger id="locale">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">English</SelectItem>
                    <SelectItem value="lt">Lietuvių</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {saveResult && (
                <p
                  className={`text-sm ${
                    saveResult === "saved"
                      ? "text-green-600"
                      : "text-destructive"
                  }`}
                >
                  {saveResult === "saved"
                    ? t("settings.saved")
                    : t("settings.failed")}
                </p>
              )}

              <Button type="submit" className="w-full" disabled={saving}>
                {saving ? t("settings.saving") : t("settings.save")}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
