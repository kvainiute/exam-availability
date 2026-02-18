import { Resend } from "resend";
import InviteEmail from "@/emails/invite";
import type { Locale } from "@/lib/i18n";
import { getEmailT } from "@/emails/translations";

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendInviteEmail(
  email: string,
  courseName: string,
  courseId: string,
  token: string,
  locale: Locale = "en"
) {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const link = `${baseUrl}/course/${courseId}?token=${token}`;
  const t = getEmailT(locale);

  try {
    await resend.emails.send({
      from: "Exam Availability <onboarding@resend.dev>",
      to: email,
      subject: t("subject", { courseName }),
      react: InviteEmail({ courseName, link, locale }),
    });
    return { success: true };
  } catch (error) {
    console.error("Failed to send email:", error);
    return { success: false, error };
  }
}
