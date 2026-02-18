import { en, type TranslationKey } from "./en";
import { lt } from "./lt";
import { enUS, lt as ltLocale } from "date-fns/locale";

export type Locale = "en" | "lt";

export type { TranslationKey };

export const dictionaries: Record<Locale, Record<TranslationKey, string>> = {
  en,
  lt,
};

export function getDateFnsLocale(locale: Locale) {
  return locale === "lt" ? ltLocale : enUS;
}
