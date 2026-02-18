import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildHeatmap } from "@/lib/heatmap";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;

    const participant = await prisma.participant.findUnique({
      where: { token },
      include: {
        course: {
          include: {
            participants: {
              include: {
                unavailableEntries: true,
              },
            },
          },
        },
        unavailableEntries: true,
      },
    });

    if (!participant) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const course = participant.course;
    const totalParticipants = course.participants.length;
    const heatmap = buildHeatmap(course.participants);

    return NextResponse.json({
      course: {
        id: course.id,
        name: course.name,
        dateRangeStart: course.dateRangeStart,
        dateRangeEnd: course.dateRangeEnd,
        referenceTimezone: course.referenceTimezone,
      },
      participant: {
        id: participant.id,
        email: participant.email,
        displayName: participant.displayName,
        role: participant.role,
        respondedAt: participant.respondedAt,
      },
      myEntries: participant.unavailableEntries.map((e) => ({
        id: e.id,
        startDate: e.startDate,
        endDate: e.endDate,
        severity: e.severity,
        note: e.note,
      })),
      heatmap,
      totalParticipants,
    });
  } catch (error) {
    console.error("Failed to get course:", error);
    return NextResponse.json(
      { error: "Failed to get course data" },
      { status: 500 }
    );
  }
}
