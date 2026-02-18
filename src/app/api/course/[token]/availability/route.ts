import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const entrySchema = z.object({
  startDate: z.string().refine((d) => !isNaN(Date.parse(d)), "Invalid start date"),
  endDate: z.string().refine((d) => !isNaN(Date.parse(d)), "Invalid end date"),
  severity: z.enum(["hard", "soft"]).default("hard"),
  note: z.string().optional(),
});

const availabilitySchema = z.object({
  entries: z.array(entrySchema),
});

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;

    const participant = await prisma.participant.findUnique({
      where: { token },
    });

    if (!participant) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const body = await request.json();
    const parsed = availabilitySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const { entries } = parsed.data;

    // Validate each entry
    for (const entry of entries) {
      if (new Date(entry.startDate) > new Date(entry.endDate)) {
        return NextResponse.json(
          { error: "Start date must be before or equal to end date" },
          { status: 400 }
        );
      }
    }

    // Full replace: delete all existing entries, then create new ones
    await prisma.$transaction([
      prisma.unavailableEntry.deleteMany({
        where: { participantId: participant.id },
      }),
      ...entries.map((entry) =>
        prisma.unavailableEntry.create({
          data: {
            participantId: participant.id,
            startDate: new Date(entry.startDate),
            endDate: new Date(entry.endDate),
            severity: entry.severity,
            note: entry.note || null,
          },
        })
      ),
      prisma.participant.update({
        where: { id: participant.id },
        data: { respondedAt: new Date() },
      }),
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to save availability:", error);
    return NextResponse.json(
      { error: "Failed to save availability" },
      { status: 500 }
    );
  }
}
