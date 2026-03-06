import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

async function getAdminParticipant(token: string) {
  const participant = await prisma.participant.findUnique({
    where: { token },
    include: { course: true },
  });
  if (!participant || participant.role !== "admin") return null;
  return participant;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;

    // Any participant can view exam dates
    const participant = await prisma.participant.findUnique({
      where: { token },
    });
    if (!participant) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const examDates = await prisma.examDate.findMany({
      where: { courseId: participant.courseId },
      orderBy: { startDate: "asc" },
      select: {
        id: true,
        title: true,
        startDate: true,
        endDate: true,
      },
    });

    return NextResponse.json({ examDates });
  } catch (error) {
    console.error("Failed to get exam dates:", error);
    return NextResponse.json(
      { error: "Failed to get exam dates" },
      { status: 500 }
    );
  }
}

const createExamDateSchema = z.object({
  title: z.string().min(1, "Title is required"),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
}).refine((data) => new Date(data.startDate) < new Date(data.endDate), {
  message: "Start date must be before end date",
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const admin = await getAdminParticipant(token);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const body = await request.json();
    const parsed = createExamDateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const examDate = await prisma.examDate.create({
      data: {
        courseId: admin.courseId,
        title: parsed.data.title,
        startDate: new Date(parsed.data.startDate),
        endDate: new Date(parsed.data.endDate),
      },
      select: {
        id: true,
        title: true,
        startDate: true,
        endDate: true,
      },
    });

    return NextResponse.json({ examDate });
  } catch (error) {
    console.error("Failed to create exam date:", error);
    return NextResponse.json(
      { error: "Failed to create exam date" },
      { status: 500 }
    );
  }
}

const deleteExamDateSchema = z.object({
  id: z.string(),
});

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const admin = await getAdminParticipant(token);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const body = await request.json();
    const parsed = deleteExamDateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    // Verify exam date belongs to this course
    const examDate = await prisma.examDate.findUnique({
      where: { id: parsed.data.id },
    });
    if (!examDate || examDate.courseId !== admin.courseId) {
      return NextResponse.json(
        { error: "Exam date not found" },
        { status: 404 }
      );
    }

    await prisma.examDate.delete({ where: { id: parsed.data.id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete exam date:", error);
    return NextResponse.json(
      { error: "Failed to delete exam date" },
      { status: 500 }
    );
  }
}
