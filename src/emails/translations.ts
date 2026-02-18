import type { Locale } from "@/lib/i18n";

const emailDictionaries = {
  en: {
    subject: "You've been added to \"{courseName}\" — mark your availability",
    preview: "You've been added to \"{courseName}\" — mark your exam availability",
    logo: "Exam Availability",
    heading: "You've been added to \"{courseName}\"",
    body: "Please take a moment to mark the dates and times that you will be unavailable this semester. This information will be used to help schedule exams.",
    button: "Mark Your Availability",
    linkHint: "Or copy and paste this link into your browser:",
    uniqueWarning: "This link is unique to you — do not share it with others.",
    ignoreHint: "If you didn't expect this email, you can safely ignore it.",
  },
  lt: {
    subject: "Buvote pridėtas prie \"{courseName}\" — pažymėkite savo užimtumą",
    preview: "Buvote pridėtas prie \"{courseName}\" — pažymėkite savo užimtumą semestro metu",
    logo: "Užimtumas semestro metu",
    heading: "Buvote pridėtas prie \"{courseName}\"",
    body: "Prašome pažymėti datas ir laikus, kada būsite užimti semestro metu. Ši informacija bus naudojama egzaminų tvarkaraščiui sudaryti.",
    button: "Pažymėti užimtumą",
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
