import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;

    const admin = await prisma.participant.findUnique({
      where: { token },
    });

    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const participants = await prisma.participant.findMany({
      where: { courseId: admin.courseId },
      include: {
        unavailableEntries: {
          orderBy: { startDate: "asc" },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    const responses = participants.map((p) => ({
      id: p.id,
      email: p.email,
      displayName: p.displayName,
      role: p.role,
      respondedAt: p.respondedAt,
      entries: p.unavailableEntries.map((e) => ({
        id: e.id,
        startDate: e.startDate,
        endDate: e.endDate,
        severity: e.severity,
        note: e.note,
      })),
    }));

    return NextResponse.json({ responses });
  } catch (error) {
    console.error("Failed to get responses:", error);
    return NextResponse.json(
      { error: "Failed to get responses" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;

    const admin = await prisma.participant.findUnique({
      where: { token },
    });

    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const body = await request.json();
    const { participantId, role } = body;

    if (!participantId || !["admin", "member"].includes(role)) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    // Verify participant is in the same course
    const participant = await prisma.participant.findUnique({
      where: { id: participantId },
    });

    if (!participant || participant.courseId !== admin.courseId) {
      return NextResponse.json({ error: "Participant not found" }, { status: 404 });
    }

    await prisma.participant.update({
      where: { id: participantId },
      data: { role },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to update participant:", error);
    return NextResponse.json(
      { error: "Failed to update participant" },
      { status: 500 }
    );
  }
}
