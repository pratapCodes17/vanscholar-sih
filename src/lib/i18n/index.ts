import { en } from "./en";
import { hi } from "./hi";

export type StudentLocale = "en" | "hi";
export type StudentMessages = typeof en;

export function toStudentLocale(value?: string | null): StudentLocale {
  return value === "hi" ? "hi" : "en";
}

export function getStudentMessages(locale?: string | null): StudentMessages {
  return toStudentLocale(locale) === "hi" ? (hi as unknown as StudentMessages) : en;
}

export function formatStudentDate(value: Date | string | null | undefined, locale: StudentLocale) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
}
