"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

type Officer = { id: string; name: string };

export function SupervisorReassignment({ assignmentId, officers }: { assignmentId: string; officers: Officer[] }) {
  const router = useRouter(); const [newOfficerId, setNewOfficerId] = useState(""); const [reason, setReason] = useState(""); const [message, setMessage] = useState<string | null>(null); const [error, setError] = useState<string | null>(null); const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setSaving(true); setError(null); const response = await fetch(`/api/supervisor/assignments/${assignmentId}/reassign`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ newOfficerId, reason }) }); const payload = await response.json(); setSaving(false); if (!response.ok) return setError(payload.error ?? "Reassignment could not be completed."); setMessage(payload.message); router.refresh(); }
  return <form onSubmit={submit} className="mt-3 rounded-xl bg-stone-50 p-3"><label className="block text-sm font-bold text-stone-700">Reassign to<select required value={newOfficerId} onChange={(event) => setNewOfficerId(event.target.value)} className="mt-1 w-full rounded-lg border border-stone-300 bg-white p-2"><option value="">Choose eligible officer</option>{officers.map((officer) => <option value={officer.id} key={officer.id}>{officer.name}</option>)}</select></label><label className="mt-2 block text-sm font-bold text-stone-700">Mandatory reason<textarea required minLength={10} value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 min-h-16 w-full rounded-lg border border-stone-300 p-2" /></label><button disabled={saving} className="mt-2 rounded-lg bg-emerald-800 px-3 py-2 text-sm font-bold text-white disabled:opacity-60">{saving ? "Reassigning…" : "Reassign case"}</button>{message ? <p role="status" className="mt-2 text-sm font-semibold text-emerald-800">{message}</p> : null}{error ? <p role="alert" className="mt-2 text-sm font-semibold text-red-800">{error}</p> : null}</form>;
}

export function SlaMonitor() {
  const router = useRouter(); const [message, setMessage] = useState<string | null>(null); const [running, setRunning] = useState(false);
  async function run() { setRunning(true); const response = await fetch("/api/supervisor/sla", { method: "POST" }); const payload = await response.json(); setRunning(false); setMessage(payload.message ?? payload.error ?? "SLA monitor could not run."); if (response.ok) router.refresh(); }
  return <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5"><h2 className="text-lg font-black text-amber-950">SLA monitoring</h2><p className="mt-2 text-sm leading-6 text-amber-900">Create supervisor escalation records for overdue active cases. This is safe to run repeatedly; existing open escalations are not duplicated.</p><button onClick={run} disabled={running} className="mt-3 rounded-lg bg-amber-800 px-3 py-2 text-sm font-bold text-white disabled:opacity-60">{running ? "Checking…" : "Run SLA monitor"}</button>{message ? <p role="status" className="mt-3 text-sm font-semibold text-amber-950">{message}</p> : null}</div>;
}
