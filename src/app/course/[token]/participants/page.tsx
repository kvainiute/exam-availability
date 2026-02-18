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

interface CourseInfo {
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

  const fetchData = useCallback(async () => {
    try {
      const [courseRes, pRes, rRes] = await Promise.all([
        fetch(`/api/course/${token}`),
        fetch(`/api/course/${token}/participants`),
        fetch(`/api/course/${token}/responses`),
      ]);

      if (!courseRes.ok) {
        setError("Course not found or invalid link");
        return;
      }

      const courseData = await courseRes.json();
      setCourseInfo(courseData);

      // Store token so the public heatmap page can link back
      localStorage.setItem(`token:${courseData.course.id}`, token);

      if (courseData.participant.role !== "admin") {
        setError("Only admins can view this page");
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
      setError("Failed to load data");
    } finally {
      setLoading(false);
    }
  }, [token]);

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
      setAddResult("Enter at least one email");
      setAddingParticipants(false);
      return;
    }

    try {
      const res = await fetch(`/api/course/${token}/participants`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emails: emailList }),
      });

      const data = await res.json();
      if (!res.ok) {
        setAddResult(data.error || "Failed to add participants");
        return;
      }

      const invited = data.results.filter(
        (r: { status: string }) => r.status === "invited"
      ).length;
      const existing = data.results.filter(
        (r: { status: string }) => r.status === "already_exists"
      ).length;

      let msg = `${invited} invited`;
      if (existing > 0) msg += `, ${existing} already existed`;
      setAddResult(msg);
      setEmails("");
      fetchData();
    } catch {
      setAddResult("Failed to add participants");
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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Loading…</p>
      </div>
    );
  }

  if (error || !courseInfo) {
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
            <CardTitle>Add Participants</CardTitle>
            <CardDescription>
              Enter emails separated by commas or new lines. Each will receive an
              email with their unique link.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Textarea
              value={emails}
              onChange={(e) => setEmails(e.target.value)}
              placeholder={"student1@uni.edu\nstudent2@uni.edu"}
              rows={4}
            />
            <div className="flex items-center gap-3">
              <Button
                onClick={handleAddParticipants}
                disabled={addingParticipants}
              >
                {addingParticipants ? "Adding…" : "Add & Send Invites"}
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
            <CardTitle>Participants</CardTitle>
            <CardDescription>
              {participants.length} total · {responded} responded · {pending}{" "}
              pending — click a row to see their unavailability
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
                        {p.role}
                      </Badge>
                      {p.respondedAt ? (
                        <Badge variant="outline" className="text-green-600">
                          {entries.length}{" "}
                          {entries.length === 1 ? "entry" : "entries"}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-amber-600">
                          Pending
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
                            {copied === p.token ? "Copied!" : "Copy Heatmap Link"}
                          </Button>
                          {p.role !== "admin" && (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={promotingId === p.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                promoteToAdmin(p.id);
                              }}
                            >
                              {promotingId === p.id ? "…" : "Make Admin"}
                            </Button>
                          )}
                        </div>

                        {/* Entries */}
                        {entries.length === 0 ? (
                          <p className="text-sm text-muted-foreground">
                            {p.respondedAt
                              ? "Available for all dates"
                              : "Has not responded yet"}
                          </p>
                        ) : (
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Start</TableHead>
                                <TableHead>End</TableHead>
                                <TableHead>Type</TableHead>
                                <TableHead>Note</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {entries.map((e) => (
                                <TableRow key={e.id}>
                                  <TableCell>
                                    {format(
                                      new Date(e.startDate),
                                      "MMM d, yyyy HH:mm"
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    {format(
                                      new Date(e.endDate),
                                      "MMM d, yyyy HH:mm"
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
                                      {e.severity}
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
