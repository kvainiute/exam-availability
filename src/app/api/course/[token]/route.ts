import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { buildHeatmap } from "@/lib/heatmap";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const { searchParams } = new URL(request.url);
    const includeHeatmap = searchParams.get("include") === "heatmap";

    // Only fetch the heavy nested data when the caller actually needs it
    const participant = await prisma.participant.findUnique({
      where: { token },
      include: {
        course: includeHeatmap
          ? {
              include: {
                participants: {
                  include: {
                    unavailableEntries: true,
                  },
                },
              },
            }
          : true,
        unavailableEntries: true,
      },
    });

    if (!participant) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const course = participant.course;

    const response: Record<string, unknown> = {
      course: {
        id: course.id,
        name: course.name,
        dateRangeStart: course.dateRangeStart,
        dateRangeEnd: course.dateRangeEnd,
        referenceTimezone: course.referenceTimezone,
        defaultLocale: course.defaultLocale,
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
    };

    if (includeHeatmap && "participants" in course) {
      const courseWithParticipants = course as typeof course & {
        participants: {
          id: string;
          unavailableEntries: {
            startDate: Date;
            endDate: Date;
            severity: string;
          }[];
        }[];
      };
      response.heatmap = buildHeatmap(courseWithParticipants.participants);
      response.totalParticipants = courseWithParticipants.participants.length;
    }

    return NextResponse.json(response);
  } catch (error) {
    console.error("Failed to get course:", error);
    return NextResponse.json(
      { error: "Failed to get course data" },
      { status: 500 }
    );
  }
}

const patchSchema = z.object({
  name: z.string().min(1).optional(),
  dateRangeStart: z.string().optional(),
  dateRangeEnd: z.string().optional(),
  referenceTimezone: z.string().min(1).optional(),
  defaultLocale: z.enum(["en", "lt"]).optional(),
}).refine(
  (d) => {
    if (d.dateRangeStart && d.dateRangeEnd) {
      return new Date(d.dateRangeStart) < new Date(d.dateRangeEnd);
    }
    return true;
  },
  { message: "Start date must be before end date" }
);

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;

    const participant = await prisma.participant.findUnique({
      where: { token },
      include: { course: true },
    });

    if (!participant) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    if (participant.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const parsed = patchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const data: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) data.name = parsed.data.name;
    if (parsed.data.dateRangeStart !== undefined) data.dateRangeStart = new Date(parsed.data.dateRangeStart);
    if (parsed.data.dateRangeEnd !== undefined) data.dateRangeEnd = new Date(parsed.data.dateRangeEnd);
    if (parsed.data.referenceTimezone !== undefined) data.referenceTimezone = parsed.data.referenceTimezone;
    if (parsed.data.defaultLocale !== undefined) data.defaultLocale = parsed.data.defaultLocale;

    const updated = await prisma.course.update({
      where: { id: participant.courseId },
      data,
    });

    return NextResponse.json({
      course: {
        id: updated.id,
        name: updated.name,
        dateRangeStart: updated.dateRangeStart,
        dateRangeEnd: updated.dateRangeEnd,
        referenceTimezone: updated.referenceTimezone,
        defaultLocale: updated.defaultLocale,
      },
    });
  } catch (error) {
    console.error("Failed to update course:", error);
    return NextResponse.json(
      { error: "Failed to update course" },
      { status: 500 }
    );
  }
}
