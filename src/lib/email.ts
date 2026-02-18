import { Resend } from "resend";
import InviteEmail from "@/emails/invite";

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendInviteEmail(
  email: string,
  courseName: string,
  courseId: string,
  token: string
) {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const link = `${baseUrl}/course/${courseId}?token=${token}`;

  try {
    await resend.emails.send({
      from: "Exam Availability <onboarding@resend.dev>",
      to: email,
      subject: `You've been added to "${courseName}" — mark your availability`,
      react: InviteEmail({ courseName, link }),
    });
    return { success: true };
  } catch (error) {
    console.error("Failed to send email:", error);
    return { success: false, error };
  }
}
