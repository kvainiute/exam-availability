import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildHeatmap } from "@/lib/heatmap";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ courseId: string }> }
) {
  try {
    const { courseId } = await params;

    const course = await prisma.course.findUnique({
      where: { id: courseId },
      include: {
        participants: {
          include: {
            unavailableEntries: true,
          },
        },
        examDates: {
          orderBy: { startDate: "asc" },
          select: {
            id: true,
            title: true,
            startDate: true,
            endDate: true,
          },
        },
      },
    });

    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }

    const heatmap = buildHeatmap(course.participants);

    const entries = course.participants.flatMap((p) =>
      p.unavailableEntries.map((e) => ({
        participantName: p.displayName || p.email,
        startDate: e.startDate,
        endDate: e.endDate,
        severity: e.severity,
        note: e.note,
      }))
    );

    return NextResponse.json(
      {
        course: {
          id: course.id,
          name: course.name,
          dateRangeStart: course.dateRangeStart,
          dateRangeEnd: course.dateRangeEnd,
          referenceTimezone: course.referenceTimezone,
          defaultLocale: course.defaultLocale,
        },
        heatmap,
        entries,
        examDates: course.examDates,
        totalParticipants: course.participants.length,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      }
    );
  } catch (error) {
    console.error("Failed to get heatmap:", error);
    return NextResponse.json(
      { error: "Failed to get heatmap data" },
      { status: 500 }
    );
  }
}
