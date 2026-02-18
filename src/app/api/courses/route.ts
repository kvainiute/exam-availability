import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createCourseSchema = z.object({
  name: z.string().min(1, "Course name is required"),
  email: z.string().email("Valid email is required"),
  dateRangeStart: z.string().refine((d) => !isNaN(Date.parse(d)), "Invalid start date"),
  dateRangeEnd: z.string().refine((d) => !isNaN(Date.parse(d)), "Invalid end date"),
  referenceTimezone: z.string().min(1, "Timezone is required"),
  defaultLocale: z.enum(["en", "lt"]).default("en"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createCourseSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const { name, email, dateRangeStart, dateRangeEnd, referenceTimezone, defaultLocale } = parsed.data;

    if (new Date(dateRangeStart) >= new Date(dateRangeEnd)) {
      return NextResponse.json(
        { error: "Start date must be before end date" },
        { status: 400 }
      );
    }

    const course = await prisma.course.create({
      data: {
        name,
        dateRangeStart: new Date(dateRangeStart),
        dateRangeEnd: new Date(dateRangeEnd),
        referenceTimezone,
        defaultLocale,
        participants: {
          create: {
            email,
            role: "admin",
          },
        },
      },
      include: {
        participants: true,
      },
    });

    const adminParticipant = course.participants[0];

    return NextResponse.json({
      courseId: course.id,
      token: adminParticipant.token,
    });
  } catch (error) {
    console.error("Failed to create course:", error);
    return NextResponse.json(
      { error: "Failed to create course" },
      { status: 500 }
    );
  }
}
