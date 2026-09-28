"use client";

import { FormEvent, useState } from "react";
import type { StudentMessages } from "@/lib/i18n";

export function DeficiencyResponse({ id, messages }: { id: string; messages: StudentMessages }) {
  const [responseText, setResponseText] = useState(""); const [sending, setSending] = useState(false); const [message, setMessage] = useState<string | null>(null); const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setSending(true); setError(null); const response = await fetch(`/api/student/deficiencies/${id}/respond`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ responseText }) }); const payload = await response.json(); setSending(false); if (!response.ok) return setError(payload.error ?? messages.errors.generic); setMessage(messages.deficiency.sent); }
  return <form onSubmit={submit} className="mt-4"><label className="block font-bold text-emerald-950">{messages.deficiency.response}<textarea value={responseText} onChange={(event) => setResponseText(event.target.value)} required minLength={10} className="mt-2 min-h-24 w-full rounded-xl border border-stone-300 p-3" /></label><button disabled={sending} type="submit" className="mt-3 rounded-xl bg-emerald-800 px-4 py-2 font-bold text-white disabled:opacity-60">{sending ? messages.common.loading : messages.deficiency.respond}</button>{message ? <p role="status" className="mt-3 text-emerald-800">{message}</p> : null}{error ? <p role="alert" className="mt-3 text-red-700">{error}</p> : null}</form>;
}
