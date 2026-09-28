"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { StudentMessages } from "@/lib/i18n";

export function StartApplication({ schemeCode, messages }: { schemeCode: string; messages: StudentMessages }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  async function start() {
    setCreating(true); setError(null);
    const response = await fetch("/api/student/applications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ schemeCode }) });
    const payload = await response.json();
    setCreating(false);
    if (!response.ok) return setError(payload.error ?? messages.errors.generic);
    router.replace(`/student/applications/${payload.application.id}/edit`);
  }
  return <section className="max-w-xl px-4 py-8 sm:px-8"><h1 className="text-3xl font-black text-emerald-950">{messages.application.newTitle}</h1><p className="mt-3 text-stone-600">{messages.schemes.finalVerification}</p><button type="button" onClick={start} disabled={creating} className="mt-6 rounded-xl bg-emerald-800 px-5 py-3 font-bold text-white disabled:opacity-60">{creating ? messages.common.loading : messages.schemes.start}</button>{error ? <p role="alert" className="mt-4 text-red-700">{error}</p> : null}</section>;
}
