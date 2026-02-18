"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { format } from "date-fns";
import CourseNavbar from "@/components/course-navbar";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale } from "@/components/language-provider";
import { getDateFnsLocale } from "@/lib/i18n";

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

interface Participant {
  id: string;
  email: string;
  displayName: string | null;
  role: string;
  respondedAt: string | null;
  token: string;
  createdAt: string;
}

interface ResponseEntry {
  id: string;
  startDate: string;
  endDate: string;
  severity: string;
  note: string | null;
}

interface ParticipantResponse {
  id: string;
  email: string;
  displayName: string | null;
  role: string;
  respondedAt: string | null;
  entries: ResponseEntry[];
}

export default function ParticipantsPage() {
  const params = useParams();
  const token = params.token as string;
  const { t, locale, applyCourseLocale } = useLocale();
  const dateFnsLocale = getDateFnsLocale(locale);

  const [courseInfo, setCourseInfo] = useState<CourseInfo | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [responses, setResponses] = useState<ParticipantResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [emails, setEmails] = useState("");
  const [addingParticipants, setAddingParticipants] = useState(false);
  const [addResult, setAddResult] = useState("");

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [promotingId, setPromotingId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const [courseRes, pRes, rRes] = await Promise.all([
        fetch(`/api/course/${token}`),
        fetch(`/api/course/${token}/participants`),
        fetch(`/api/course/${token}/responses`),
      ]);

      if (!courseRes.ok) {
        setError("avail.notFound");
        return;
      }

      const courseData = await courseRes.json();
      setCourseInfo(courseData);
      applyCourseLocale(courseData.course.defaultLocale as "en" | "lt");

      // Store token so the public heatmap page can link back
      localStorage.setItem(`token:${courseData.course.id}`, token);

      if (courseData.participant.role !== "admin") {
        setError("participants.adminOnly");
        return;
      }

      if (pRes.ok) {
        const pData = await pRes.json();
        setParticipants(pData.participants);
      }
      if (rRes.ok) {
        const rData = await rRes.json();
        setResponses(rData.responses);
      }
    } catch {
      setError("participants.failedLoad");
    } finally {
      setLoading(false);
    }
  }, [token, applyCourseLocale]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  async function handleAddParticipants() {
    setAddingParticipants(true);
    setAddResult("");

    const emailList = emails
      .split(/[,\n]/)
      .map((e) => e.trim())
      .filter((e) => e.length > 0);

    if (emailList.length === 0) {
      setAddResult(t("participants.enterEmail"));
      setAddingParticipants(false);
      return;
    }

    try {
      const res = await fetch(`/api/course/${token}/participants`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emails: emailList, locale }),
      });

      const data = await res.json();
      if (!res.ok) {
        setAddResult(data.error || t("participants.failedAdd"));
        return;
      }

      const invited = data.results.filter(
        (r: { status: string }) => r.status === "invited"
      ).length;
      const existing = data.results.filter(
        (r: { status: string }) => r.status === "already_exists"
      ).length;

      let msg = t("participants.invited", { count: invited });
      if (existing > 0) msg += `, ${t("participants.alreadyExisted", { count: existing })}`;
      setAddResult(msg);
      setEmails("");
      fetchData();
    } catch {
      setAddResult(t("participants.failedAdd"));
    } finally {
      setAddingParticipants(false);
    }
  }

  function copyLink(participantToken: string) {
    if (!courseInfo) return;
    const url = `${window.location.origin}/course/${courseInfo.course.id}?token=${participantToken}`;
    navigator.clipboard.writeText(url);
    setCopied(participantToken);
    setTimeout(() => setCopied(null), 2000);
  }

  async function promoteToAdmin(participantId: string) {
    setPromotingId(participantId);
    try {
      const res = await fetch(`/api/course/${token}/responses`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ participantId, role: "admin" }),
      });
      if (res.ok) {
        fetchData();
      }
    } finally {
      setPromotingId(null);
    }
  }

  function handleRemoveClick(participantId: string) {
    if (confirmRemoveId === participantId) {
      removeParticipant(participantId);
    } else {
      setConfirmRemoveId(participantId);
      setTimeout(() => setConfirmRemoveId((prev) => prev === participantId ? null : prev), 3000);
    }
  }

  async function removeParticipant(participantId: string) {
    setRemovingId(participantId);
    try {
      const res = await fetch(`/api/course/${token}/participants`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ participantId }),
      });
      if (res.ok) {
        setConfirmRemoveId(null);
        fetchData();
      }
    } finally {
      setRemovingId(null);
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
        <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-6">
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-4 w-72 mt-1" />
            </CardHeader>
            <CardContent className="space-y-3">
              <Skeleton className="h-24 w-full rounded-md" />
              <Skeleton className="h-10 w-40 rounded-md" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-4 w-80 mt-1" />
            </CardHeader>
            <CardContent className="space-y-1">
              {[...Array(4)].map((_, i) => (
                <Skeleton key={i} className="h-14 w-full rounded-lg" />
              ))}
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
            <CardDescription>{error ? t(error as "avail.notFound" | "participants.adminOnly" | "participants.failedLoad") : t("common.somethingWrong")}</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const responded = participants.filter((p) => p.respondedAt).length;
  const pending = participants.filter((p) => !p.respondedAt).length;

  return (
    <div className="min-h-screen">
      <CourseNavbar
        courseName={courseInfo.course.name}
        courseId={courseInfo.course.id}
        token={token}
        isAdmin={true}
        activePage="participants"
        email={courseInfo.participant.email}
      />
      <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-6">
        {/* Add Participants */}
        <Card>
          <CardHeader>
            <CardTitle>{t("participants.addTitle")}</CardTitle>
            <CardDescription>
              {t("participants.addDescription")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Textarea
              value={emails}
              onChange={(e) => setEmails(e.target.value)}
              placeholder={t("participants.placeholder")}
              rows={4}
            />
            <div className="flex items-center gap-3">
              <Button
                onClick={handleAddParticipants}
                disabled={addingParticipants}
              >
                {addingParticipants ? t("participants.adding") : t("participants.addAndSend")}
              </Button>
              {addResult && (
                <p className="text-sm text-muted-foreground">{addResult}</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Participants & Responses */}
        <Card>
          <CardHeader>
            <CardTitle>{t("participants.title")}</CardTitle>
            <CardDescription>
              {t("participants.summary", { total: participants.length, responded, pending })}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-1">
              {participants.map((p) => {
                const resp = responses.find((r) => r.id === p.id);
                const entries = resp?.entries ?? [];
                const isExpanded = expandedId === p.id;

                return (
                  <div key={p.id} className="border rounded-lg">
                    <button
                      className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-muted/50 transition-colors"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : p.id)
                      }
                    >
                      <span className="font-medium min-w-0 truncate">
                        {p.email}
                      </span>
                      <Badge
                        variant={p.role === "admin" ? "default" : "secondary"}
                      >
                        {p.role === "admin" ? t("avail.admin") : t("avail.member")}
                      </Badge>
                      {p.respondedAt ? (
                        <Badge variant="outline" className="text-green-600">
                          {entries.length === 1
                            ? t("participants.entry", { count: entries.length })
                            : t("participants.entries", { count: entries.length })}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-amber-600">
                          {t("participants.pending")}
                        </Badge>
                      )}
                      <span className="ml-auto text-muted-foreground">
                        {isExpanded ? "▲" : "▼"}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="px-4 pb-3 border-t space-y-3">
                        {/* Actions */}
                        <div className="flex gap-2 pt-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              copyLink(p.token);
                            }}
                          >
                            {copied === p.token ? t("participants.copied") : t("participants.copyLink")}
                          </Button>
                          {p.role !== "admin" && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={promotingId === p.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  promoteToAdmin(p.id);
                                }}
                              >
                                {promotingId === p.id ? "…" : t("participants.makeAdmin")}
                              </Button>
                              <Button
                                variant="destructive"
                                size="sm"
                                disabled={removingId === p.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveClick(p.id);
                                }}
                              >
                                {removingId === p.id
                                  ? t("participants.removing")
                                  : confirmRemoveId === p.id
                                    ? t("participants.confirmRemove")
                                    : t("participants.remove")}
                              </Button>
                            </>
                          )}
                        </div>

                        {/* Entries */}
                        {entries.length === 0 ? (
                          <p className="text-sm text-muted-foreground">
                            {p.respondedAt
                              ? t("participants.availableAll")
                              : t("participants.notResponded")}
                          </p>
                        ) : (
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>{t("participants.start")}</TableHead>
                                <TableHead>{t("participants.end")}</TableHead>
                                <TableHead>{t("avail.type")}</TableHead>
                                <TableHead>{t("avail.note")}</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {entries.map((e) => (
                                <TableRow key={e.id}>
                                  <TableCell>
                                    {format(
                                      new Date(e.startDate),
                                      "PPP HH:mm",
                                      { locale: dateFnsLocale }
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    {format(
                                      new Date(e.endDate),
                                      "PPP HH:mm",
                                      { locale: dateFnsLocale }
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    <Badge
                                      variant={
                                        e.severity === "hard"
                                          ? "destructive"
                                          : "secondary"
                                      }
                                    >
                                      {e.severity === "hard" ? t("avail.severityHard") : t("avail.severitySoft")}
                                    </Badge>
                                  </TableCell>
                                  <TableCell>{e.note || "—"}</TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
