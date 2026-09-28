"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { StudentLocale, StudentMessages } from "@/lib/i18n";

export function LanguageSwitcher({ locale, messages }: { locale: StudentLocale; messages: StudentMessages }) {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  async function changeLanguage(preferredLanguage: StudentLocale) {
    if (preferredLanguage === locale) return;
    setIsSaving(true);
    await fetch("/api/student/preferences", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ preferredLanguage }) });
    setIsSaving(false);
    router.refresh();
  }
  return <fieldset aria-label={messages.common.language} className="flex rounded-lg border border-stone-300 p-0.5 text-xs font-bold text-stone-700"><legend className="sr-only">{messages.common.language}</legend><button disabled={isSaving} type="button" onClick={() => changeLanguage("en")} aria-pressed={locale === "en"} className={`rounded-md px-2 py-1 ${locale === "en" ? "bg-emerald-800 text-white" : "hover:bg-stone-100"}`}>{messages.common.english}</button><button disabled={isSaving} type="button" onClick={() => changeLanguage("hi")} aria-pressed={locale === "hi"} className={`rounded-md px-2 py-1 ${locale === "hi" ? "bg-emerald-800 text-white" : "hover:bg-stone-100"}`}>{messages.common.hindi}</button></fieldset>;
}
