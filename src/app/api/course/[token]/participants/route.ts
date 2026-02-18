import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendInviteEmail } from "@/lib/email";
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
    const admin = await getAdminParticipant(token);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const participants = await prisma.participant.findMany({
      where: { courseId: admin.courseId },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        respondedAt: true,
        token: true,
        createdAt: true,
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({ participants });
  } catch (error) {
    console.error("Failed to get participants:", error);
    return NextResponse.json(
      { error: "Failed to get participants" },
      { status: 500 }
    );
  }
}

const deleteParticipantSchema = z.object({
  participantId: z.string(),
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
    const parsed = deleteParticipantSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const { participantId } = parsed.data;

    // Prevent self-deletion
    if (participantId === admin.id) {
      return NextResponse.json(
        { error: "Cannot remove yourself" },
        { status: 400 }
      );
    }

    // Verify participant belongs to this course
    const target = await prisma.participant.findUnique({
      where: { id: participantId },
    });
    if (!target || target.courseId !== admin.courseId) {
      return NextResponse.json(
        { error: "Participant not found" },
        { status: 404 }
      );
    }

    await prisma.participant.delete({ where: { id: participantId } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete participant:", error);
    return NextResponse.json(
      { error: "Failed to delete participant" },
      { status: 500 }
    );
  }
}

const addParticipantsSchema = z.object({
  emails: z.array(z.string().email()).min(1, "At least one email is required"),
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
    const parsed = addParticipantsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const { emails } = parsed.data;
    const results: { email: string; status: string; token?: string }[] = [];

    for (const email of emails) {
      // Check if already exists
      const existing = await prisma.participant.findUnique({
        where: { courseId_email: { courseId: admin.courseId, email } },
      });

      if (existing) {
        results.push({ email, status: "already_exists" });
        continue;
      }

      const participant = await prisma.participant.create({
        data: {
          courseId: admin.courseId,
          email,
          role: "member",
        },
      });

      // Send invite email in the course's configured language
      const emailLocale = (admin.course.defaultLocale as "en" | "lt") || "en";
      await sendInviteEmail(email, admin.course.name, admin.courseId, participant.token, emailLocale);

      results.push({
        email,
        status: "invited",
        token: participant.token,
      });
    }

    return NextResponse.json({ results });
  } catch (error) {
    console.error("Failed to add participants:", error);
    return NextResponse.json(
      { error: "Failed to add participants" },
      { status: 500 }
    );
  }
}
