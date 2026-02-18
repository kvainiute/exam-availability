"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
import { useLocale } from "@/components/language-provider";
import LanguageToggle from "@/components/language-toggle";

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

export default function HomePage() {
  const router = useRouter();
  const { t, locale } = useLocale();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [dateRangeStart, setDateRangeStart] = useState("");
  const [dateRangeEnd, setDateRangeEnd] = useState("");
  const [referenceTimezone, setReferenceTimezone] = useState(
    Intl.DateTimeFormat().resolvedOptions().timeZone
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          dateRangeStart: new Date(dateRangeStart).toISOString(),
          dateRangeEnd: new Date(dateRangeEnd).toISOString(),
          referenceTimezone,
          defaultLocale: locale,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t("common.somethingWrong"));
        return;
      }

      router.push(`/course/${data.token}/availability`);
    } catch {
      setError(t("common.somethingWrong"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-2xl">{t("home.title")}</CardTitle>
            <LanguageToggle />
          </div>
          <CardDescription>
            {t("home.description.part1")}
            <strong>{t("home.description.bold")}</strong>
            {t("home.description.part2")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">{t("home.courseName")}</Label>
              <Input
                id="name"
                placeholder={t("home.courseNamePlaceholder")}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">{t("home.email")}</Label>
              <Input
                id="email"
                type="email"
                placeholder={t("home.emailPlaceholder")}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="start">{t("home.semesterStart")}</Label>
                <Input
                  id="start"
                  type="date"
                  value={dateRangeStart}
                  onChange={(e) => setDateRangeStart(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="end">{t("home.semesterEnd")}</Label>
                <Input
                  id="end"
                  type="date"
                  value={dateRangeEnd}
                  onChange={(e) => setDateRangeEnd(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="tz">{t("home.timezone")}</Label>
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

            {error && (
              <p className="text-sm text-destructive">{error}</p>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? t("home.creating") : t("home.createCourse")}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
