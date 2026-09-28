"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

type WorkflowAction = "VERIFY" | "RAISE_DEFICIENCY" | "RECOMMEND_APPROVAL" | "RECOMMEND_REJECTION" | "ESCALATE" | "MANUAL_OVERRIDE";

const deficiencyTemplates = [
  { title: "Current document required", message: "Please upload a current, readable version of the required document. An authorised officer will review it after you respond." },
  { title: "Please clarify an application detail", message: "Please clarify the information in your application and upload a corrected supporting document if needed. An authorised officer will review your response." },
];

export function OfficerWorkflowActions({ applicationId }: { applicationId: string }) {
  const router = useRouter();
  const [action, setAction] = useState<WorkflowAction>("VERIFY");
  const [reason, setReason] = useState("");
  const [deficiencyTitle, setDeficiencyTitle] = useState("");
  const [deficiencyMessage, setDeficiencyMessage] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [conflictReason, setConflictReason] = useState("");
  const [declaringConflict, setDeclaringConflict] = useState(false);
  const needsReason = ["RECOMMEND_REJECTION", "ESCALATE", "MANUAL_OVERRIDE"].includes(action);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSending(true); setError(null); setMessage(null);
    const response = await fetch(`/api/officer/applications/${applicationId}/workflow`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, reason, deficiencyTitle, deficiencyMessage }) });
    const payload = await response.json(); setSending(false);
    if (!response.ok) return setError(payload.error ?? "The workflow action could not be saved.");
    setMessage(payload.message);
  }
  async function declareConflict() {
    setDeclaringConflict(true); setError(null); setMessage(null);
    const response = await fetch(`/api/officer/applications/${applicationId}/conflict`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason: conflictReason }) });
    const payload = await response.json(); setDeclaringConflict(false);
    if (!response.ok) return setError(payload.error ?? "The conflict declaration could not be saved.");
    setMessage(payload.message); router.push("/dashboard/officer"); router.refresh();
  }
  return <section className="rounded-2xl border border-stone-200 bg-white p-5"><h2 className="text-xl font-black text-emerald-950">Officer action</h2><p className="mt-2 text-sm leading-6 text-stone-600">Recommendations go to senior review. They never create a final approval or rejection.</p><form onSubmit={submit} className="mt-4 space-y-3"><label className="block text-sm font-bold text-emerald-950">Action<select value={action} onChange={(event) => setAction(event.target.value as WorkflowAction)} className="mt-1 w-full rounded-lg border border-stone-300 bg-white p-2"><option value="VERIFY">Start / continue verification</option><option value="RAISE_DEFICIENCY">Raise deficiency</option><option value="RECOMMEND_APPROVAL">Recommend approval</option><option value="RECOMMEND_REJECTION">Recommend rejection</option><option value="ESCALATE">Escalate to supervisor</option><option value="MANUAL_OVERRIDE">Record manual override</option></select></label>{action === "RAISE_DEFICIENCY" ? <><label className="block text-sm font-bold text-emerald-950">Deficiency template<select onChange={(event) => { const template = deficiencyTemplates[Number(event.target.value)]; if (template) { setDeficiencyTitle(template.title); setDeficiencyMessage(template.message); } }} defaultValue="" className="mt-1 w-full rounded-lg border border-stone-300 bg-white p-2"><option value="" disabled>Select a template (optional)</option>{deficiencyTemplates.map((template, index) => <option key={template.title} value={index}>{template.title}</option>)}</select></label><label className="block text-sm font-bold text-emerald-950">Student-facing title<input value={deficiencyTitle} onChange={(event) => setDeficiencyTitle(event.target.value)} className="mt-1 w-full rounded-lg border border-stone-300 p-2" required /></label><label className="block text-sm font-bold text-emerald-950">Student-facing message<textarea value={deficiencyMessage} onChange={(event) => setDeficiencyMessage(event.target.value)} className="mt-1 min-h-24 w-full rounded-lg border border-stone-300 p-2" required /></label></> : null}{needsReason || action === "RECOMMEND_APPROVAL" ? <label className="block text-sm font-bold text-emerald-950">{needsReason ? "Required reason" : "Recommendation note (optional)"}<textarea value={reason} onChange={(event) => setReason(event.target.value)} required={needsReason} className="mt-1 min-h-20 w-full rounded-lg border border-stone-300 p-2" /></label> : null}<button disabled={sending} className="rounded-lg bg-emerald-800 px-4 py-2 font-bold text-white disabled:opacity-60">{sending ? "Saving…" : "Save officer action"}</button></form><div className="mt-6 border-t border-stone-200 pt-5"><h3 className="font-black text-emerald-950">Conflict of interest</h3><p className="mt-1 text-sm text-stone-600">Declare a conflict immediately. The case is removed from your queue and routed only to another eligible officer.</p><textarea value={conflictReason} onChange={(event) => setConflictReason(event.target.value)} placeholder="Required conflict reason" className="mt-3 min-h-20 w-full rounded-lg border border-stone-300 p-2" /><button type="button" disabled={declaringConflict || conflictReason.trim().length < 10} onClick={declareConflict} className="mt-2 rounded-lg border border-red-300 px-3 py-2 text-sm font-bold text-red-800 disabled:opacity-60">{declaringConflict ? "Declaring…" : "Declare conflict and reassign"}</button></div>{message ? <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">{message}</p> : null}{error ? <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-800">{error}</p> : null}</section>;
}
