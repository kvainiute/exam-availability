import type { Locale } from "@/lib/i18n";

const emailDictionaries = {
  en: {
    subject: "You've been added to \"{courseName}\" — mark your availability",
    preview: "You've been added to \"{courseName}\" — mark your exam availability",
    logo: "Exam Availability",
    heading: "You've been added to \"{courseName}\"",
    body: "Your instructor needs to know when you're <strong>unavailable</strong> for exams. Please take a moment to mark the dates and times that don't work for you.",
    button: "Mark Your Availability",
    linkHint: "Or copy and paste this link into your browser:",
    uniqueWarning: "This link is unique to you — do not share it with others.",
    ignoreHint: "If you didn't expect this email, you can safely ignore it.",
  },
  lt: {
    subject: "Buvote pridėtas prie \"{courseName}\" — pažymėkite savo prieinamumą",
    preview: "Buvote pridėtas prie \"{courseName}\" — pažymėkite savo egzaminų prieinamumą",
    logo: "Egzaminų prieinamumas",
    heading: "Buvote pridėtas prie \"{courseName}\"",
    body: "Jūsų dėstytojas turi žinoti, kada <strong>negalite</strong> laikyti egzaminų. Prašome pažymėti datas ir laikus, kurie jums netinka.",
    button: "Pažymėti prieinamumą",
    linkHint: "Arba nukopijuokite šią nuorodą į savo naršyklę:",
    uniqueWarning: "Ši nuoroda yra unikali jums — nesidalinkite ja su kitais.",
    ignoreHint: "Jei nesitikėjote šio laiško, galite jį drąsiai ignoruoti.",
  },
} as const;

type EmailKey = keyof (typeof emailDictionaries)["en"];

export function getEmailT(locale: Locale) {
  const dict = emailDictionaries[locale] ?? emailDictionaries.en;
  return (key: EmailKey, params?: Record<string, string>) => {
    let value: string = dict[key];
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        value = value.replace(`{${k}}`, v);
      }
    }
    return value;
  };
}
