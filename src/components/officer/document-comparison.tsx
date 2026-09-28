"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Flag = { id: string; code: string; field: string | null; severity: string; message: string; evidence: unknown; status: "PENDING" | "ACCEPTED" | "DISMISSED" | "RESOLVED"; uploadedDocument: { originalFileName: string } | null };

function evidenceEntries(evidence: unknown) {
  return typeof evidence === "object" && evidence && !Array.isArray(evidence) ? Object.entries(evidence as Record<string, unknown>) : [];
}

export function OfficerDocumentComparison({ applicationId, flags, providerLabel }: { applicationId: string; flags: Flag[]; providerLabel: string }) {
  const router = useRouter();
  const [currentFlags, setCurrentFlags] = useState(flags);
  const [isRunning, setIsRunning] = useState(false);
  const [busyFlagId, setBusyFlagId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setCurrentFlags(flags), [flags]);
  async function runAnalysis() {
    setIsRunning(true); setError(null); setMessage(null);
    const response = await fetch(`/api/officer/applications/${applicationId}/document-analysis`, { method: "POST" });
    const payload = await response.json(); setIsRunning(false);
    if (!response.ok) return setError(payload.error ?? "Document analysis could not be completed.");
    setMessage("Local document analysis completed. Review every flag yourself before taking action."); router.refresh();
  }
  async function review(flagId: string, decision: "ACCEPTED" | "DISMISSED") {
    setBusyFlagId(flagId); setError(null); setMessage(null);
    const response = await fetch(`/api/officer/document-flags/${flagId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ decision }) });
    const payload = await response.json(); setBusyFlagId(null);
    if (!response.ok) return setError(payload.error ?? "The review decision could not be saved.");
    setCurrentFlags((current) => current.map((flag) => flag.id === flagId ? { ...flag, status: decision } : flag));
    setMessage(payload.message); router.refresh();
  }
  return <section className="mt-7"><div className="rounded-2xl border border-amber-300 bg-amber-50 p-5"><p className="font-black text-amber-950">{providerLabel}</p><p className="mt-2 text-sm leading-6 text-amber-900">This local demo provider simulates OCR extraction. It does not check any government database, cannot approve or reject an application, and must be reviewed by an assigned officer.</p><button onClick={runAnalysis} disabled={isRunning} type="button" className="mt-4 rounded-xl bg-emerald-800 px-4 py-3 font-bold text-white disabled:opacity-60">{isRunning ? "Running local analysis…" : "Run local document analysis"}</button></div>{message ? <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 font-semibold text-emerald-900">{message}</p> : null}{error ? <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 font-semibold text-red-800">{error}</p> : null}<h2 className="mt-8 text-2xl font-black text-emerald-950">Why attention is needed</h2><p className="mt-2 text-stone-600">Each flag includes the local evidence used for comparison. Accepting it creates a plain-language student action request; dismissing it creates no student action.</p>{currentFlags.length ? <ul className="mt-5 space-y-4">{currentFlags.map((flag) => <li className="rounded-2xl border border-stone-200 bg-white p-5" key={flag.id}><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm font-bold tracking-widest text-emerald-700">{flag.severity} · {flag.code}</p><h3 className="mt-1 text-lg font-black text-emerald-950">{flag.message}</h3><p className="mt-2 text-sm text-stone-600">{flag.uploadedDocument?.originalFileName ?? "Application checklist"}</p></div><span className={`rounded-full px-3 py-1 text-sm font-bold ${flag.status === "PENDING" ? "bg-amber-100 text-amber-900" : flag.status === "ACCEPTED" ? "bg-red-100 text-red-800" : "bg-stone-100 text-stone-700"}`}>{flag.status}</span></div><dl className="mt-4 grid gap-2 rounded-xl bg-stone-50 p-3 text-sm sm:grid-cols-2">{evidenceEntries(flag.evidence).map(([key, value]) => <div key={key}><dt className="font-semibold text-stone-500">{key}</dt><dd className="break-words text-stone-800">{typeof value === "object" ? JSON.stringify(value) : String(value)}</dd></div>)}</dl>{flag.status === "PENDING" ? <div className="mt-4 flex flex-wrap gap-3"><button disabled={busyFlagId === flag.id} type="button" onClick={() => review(flag.id, "ACCEPTED")} className="rounded-lg bg-emerald-800 px-3 py-2 text-sm font-bold text-white disabled:opacity-60">Accept flag and request student action</button><button disabled={busyFlagId === flag.id} type="button" onClick={() => review(flag.id, "DISMISSED")} className="rounded-lg border border-stone-300 px-3 py-2 text-sm font-bold text-stone-800 disabled:opacity-60">Dismiss flag</button></div> : null}</li>)}</ul> : <p className="mt-5 rounded-2xl bg-white p-5 text-stone-600">Run the local demo analysis to create review flags. No flag is an approval or rejection.</p>}</section>;
}
