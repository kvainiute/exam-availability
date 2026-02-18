"use client";

import { useLocale } from "@/components/language-provider";
import { Button } from "@/components/ui/button";

export default function LanguageToggle() {
  const { locale, setLocale, t } = useLocale();

  return (
    <Button
      variant="ghost"
      size="sm"
      className="text-xs font-medium px-2"
      onClick={() => setLocale(locale === "en" ? "lt" : "en")}
    >
      {locale === "en" ? t("lang.lt") : t("lang.en")}
    </Button>
  );
}
