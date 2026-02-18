import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import path from "path";

const dbPath = path.join(process.cwd(), "prisma", "dev.db");
const adapter = new PrismaBetterSqlite3({ url: `file:${dbPath}` });
const prisma = new PrismaClient({ adapter });

const STUDENT_EMAILS = [
  "alice@university.edu",
  "bob@university.edu",
  "charlie@university.edu",
  "diana@university.edu",
  "eve@university.edu",
  "frank@university.edu",
  "grace@university.edu",
  "henry@university.edu",
  "iris@university.edu",
  "jack@university.edu",
];

function randomDate(start: Date, end: Date): Date {
  return new Date(
    start.getTime() + Math.random() * (end.getTime() - start.getTime())
  );
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

async function main() {
  // Clear existing data
  await prisma.unavailableEntry.deleteMany();
  await prisma.participant.deleteMany();
  await prisma.course.deleteMany();

  // Create a course
  const semesterStart = new Date("2026-02-16");
  const semesterEnd = new Date("2026-06-15");

  const course = await prisma.course.create({
    data: {
      name: "CS101 — Introduction to Computer Science (Spring 2026)",
      dateRangeStart: semesterStart,
      dateRangeEnd: semesterEnd,
      referenceTimezone: "Europe/Vilnius",
    },
  });

  // Create admin
  const admin = await prisma.participant.create({
    data: {
      courseId: course.id,
      email: "professor@university.edu",
      displayName: "Prof. Smith",
      role: "admin",
      respondedAt: new Date(),
    },
  });

  // Admin unavailability: a conference
  await prisma.unavailableEntry.create({
    data: {
      participantId: admin.id,
      startDate: new Date("2026-03-10T00:00:00Z"),
      endDate: new Date("2026-03-13T23:59:00Z"),
      severity: "hard",
      note: "Academic conference in Berlin",
    },
  });

  // Create students with varied unavailability
  for (let i = 0; i < STUDENT_EMAILS.length; i++) {
    const responded = Math.random() > 0.2; // 80% responded

    const student = await prisma.participant.create({
      data: {
        courseId: course.id,
        email: STUDENT_EMAILS[i],
        role: "member",
        respondedAt: responded ? new Date() : null,
      },
    });

    if (!responded) continue;

    // Generate 1-4 unavailability entries per student
    const numEntries = Math.floor(Math.random() * 4) + 1;

    for (let j = 0; j < numEntries; j++) {
      const start = randomDate(semesterStart, addDays(semesterEnd, -7));
      const durationDays = Math.floor(Math.random() * 5); // 0-4 extra days
      const end = addDays(start, durationDays);

      const isFullDay = Math.random() > 0.3;
      const severity = Math.random() > 0.4 ? "hard" : "soft";

      const notes = [
        "Family event",
        "Medical appointment",
        "Travel",
        "Religious holiday",
        "Work commitment",
        null,
        null,
      ];
      const note = notes[Math.floor(Math.random() * notes.length)];

      let startDate: Date;
      let endDate: Date;

      if (isFullDay) {
        startDate = new Date(
          `${start.toISOString().split("T")[0]}T00:00:00Z`
        );
        endDate = new Date(`${end.toISOString().split("T")[0]}T23:59:00Z`);
      } else {
        const startHour = Math.floor(Math.random() * 12) + 8; // 8-19
        const endHour = Math.min(startHour + Math.floor(Math.random() * 6) + 1, 23);
        startDate = new Date(
          `${start.toISOString().split("T")[0]}T${String(startHour).padStart(2, "0")}:00:00Z`
        );
        endDate = new Date(
          `${start.toISOString().split("T")[0]}T${String(endHour).padStart(2, "0")}:00:00Z`
        );
      }

      await prisma.unavailableEntry.create({
        data: {
          participantId: student.id,
          startDate,
          endDate,
          severity,
          note,
        },
      });
    }
  }

  // Also add some common unavailability (Easter break) for several students
  const studentsForEaster = await prisma.participant.findMany({
    where: {
      courseId: course.id,
      role: "member",
      respondedAt: { not: null },
    },
    take: 6,
  });

  for (const student of studentsForEaster) {
    await prisma.unavailableEntry.create({
      data: {
        participantId: student.id,
        startDate: new Date("2026-04-03T00:00:00Z"),
        endDate: new Date("2026-04-06T23:59:00Z"),
        severity: "hard",
        note: "Easter break",
      },
    });
  }

  console.log("Seed complete!");
  console.log(`Course: ${course.name}`);
  console.log(`Heatmap (public): http://localhost:3000/course/${course.id}`);
  console.log(`Admin availability: http://localhost:3000/course/${admin.token}/availability`);
  console.log(`Admin participants: http://localhost:3000/course/${admin.token}/participants`);

  const students = await prisma.participant.findMany({
    where: { courseId: course.id, role: "member" },
    take: 3,
  });
  for (const s of students) {
    console.log(`Student ${s.email}: http://localhost:3000/course/${s.token}/availability`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
