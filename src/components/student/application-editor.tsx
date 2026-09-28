"use client";

import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { StudentMessages } from "@/lib/i18n";

type RequiredDocument = { id: string; code: string; name: string; description: string | null; isMandatory: boolean };
type UploadedDocument = { id: string; requiredDocumentId: string | null; originalFileName: string; status: string; archivedAt: string | null };
type ApplicationDraft = { id: string; applicationNumber: string; status: string; formData: unknown; requiredDocuments: RequiredDocument[]; uploadedDocuments: UploadedDocument[] };

function draftValues(formData: unknown) {
  const form = typeof formData === "object" && formData && !Array.isArray(formData) ? formData as Record<string, unknown> : {};
  return { programme: typeof form.programme === "string" ? form.programme : "", studyLevel: typeof form.studyLevel === "string" ? form.studyLevel : "", purpose: typeof form.purpose === "string" ? form.purpose : "", institutionName: typeof form.institutionName === "string" ? form.institutionName : "", consent: form.consent === true };
}

export function ApplicationEditor({ application, messages }: { application: ApplicationDraft; messages: StudentMessages }) {
  const router = useRouter();
  const [form, setForm] = useState(draftValues(application.formData));
  const [step, setStep] = useState(1);
  const [isSaving, setIsSaving] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const hasLoadedInitialForm = useRef(false);
  const uploadedByRequirement = useMemo(() => new Map(application.uploadedDocuments.filter((document) => !document.archivedAt).map((document) => [document.requiredDocumentId, document])), [application.uploadedDocuments]);
  const documentLabel = (document: UploadedDocument | undefined) => {
    if (!document) return messages.application.missing;
    if (document.status === "EXPIRED") return messages.application.expired;
    if (document.status === "DEFICIENT" || document.status === "REJECTED") return messages.application.attention;
    return messages.application.uploaded;
  };
  async function saveDraft() {
    setIsSaving(true); setError(null); setMessage(null);
    const response = await fetch(`/api/student/applications/${application.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const payload = await response.json(); setIsSaving(false);
    if (!response.ok) return setError(payload.error ?? messages.errors.generic);
    setMessage(messages.application.saved);
  }
  useEffect(() => {
    if (!hasLoadedInitialForm.current) {
      hasLoadedInitialForm.current = true;
      return;
    }
    const autosave = window.setTimeout(() => { void saveDraft(); }, 700);
    return () => window.clearTimeout(autosave);
  // The form is intentionally the trigger for draft autosave; saveDraft reads the current form state.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form]);
  async function upload(requiredDocumentId: string, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null); setMessage(null);
    const body = new FormData(); body.append("requiredDocumentId", requiredDocumentId); body.append("file", file);
    const response = await fetch(`/api/student/applications/${application.id}/documents`, { method: "POST", body });
    const payload = await response.json();
    if (!response.ok) return setError(payload.error ?? messages.errors.invalidFile);
    setMessage(messages.application.uploaded); router.refresh();
  }
  async function submitApplication() {
    setIsSubmitting(true); setError(null); setMessage(null);
    const response = await fetch(`/api/student/applications/${application.id}/submit`, { method: "POST" });
    const payload = await response.json(); setIsSubmitting(false);
    if (!response.ok) return setError(payload.error ?? messages.errors.generic);
    // A completed submission must leave the editable draft route immediately.
    // A document navigation also prevents an outstanding autosave from keeping
    // the editor mounted after the application has entered verification.
    window.location.assign(`/student/applications/${application.id}`);
  }
  const steps = [{ number: 1, label: messages.application.stepDetails }, { number: 2, label: messages.application.stepDocuments }, { number: 3, label: messages.application.stepReview }];
  return <section className="max-w-4xl px-4 py-8 sm:px-8"><p className="font-bold tracking-widest text-emerald-700">{application.applicationNumber}</p><h1 className="mt-2 text-3xl font-black text-emerald-950">{messages.application.formTitle}</h1><div className="mt-6 flex gap-2 overflow-x-auto" role="tablist" aria-label={messages.application.formTitle}>{steps.map((item) => <button key={item.number} type="button" role="tab" aria-selected={step === item.number} onClick={() => setStep(item.number)} className={`shrink-0 rounded-lg px-3 py-2 text-sm font-bold ${step === item.number ? "bg-emerald-800 text-white" : "bg-stone-100 text-stone-700"}`}>{item.label}</button>)}</div>{step === 1 ? <div className="mt-6 rounded-2xl border border-stone-200 bg-white p-5"><label className="block font-bold text-emerald-950">{messages.application.programme}<input name="programme" value={form.programme} onChange={(event) => setForm({ ...form, programme: event.target.value })} className="mt-2 w-full rounded-xl border border-stone-300 p-3" required /></label><label className="mt-5 block font-bold text-emerald-950">{messages.application.studyLevel}<input name="studyLevel" value={form.studyLevel} onChange={(event) => setForm({ ...form, studyLevel: event.target.value })} className="mt-2 w-full rounded-xl border border-stone-300 p-3" required /></label><label className="mt-5 block font-bold text-emerald-950">{messages.application.institution}<input name="institutionName" value={form.institutionName} onChange={(event) => setForm({ ...form, institutionName: event.target.value })} className="mt-2 w-full rounded-xl border border-stone-300 p-3" required /></label><label className="mt-5 block font-bold text-emerald-950">{messages.application.purpose}<textarea name="purpose" value={form.purpose} onChange={(event) => setForm({ ...form, purpose: event.target.value })} className="mt-2 min-h-28 w-full rounded-xl border border-stone-300 p-3" required /></label><label className="mt-5 flex gap-3 rounded-xl bg-stone-50 p-3 font-semibold text-stone-700"><input checked={form.consent} onChange={(event) => setForm({ ...form, consent: event.target.checked })} type="checkbox" />{messages.application.consent}</label><button onClick={saveDraft} disabled={isSaving} type="button" className="mt-6 rounded-xl bg-emerald-800 px-4 py-3 font-bold text-white disabled:opacity-60">{isSaving ? messages.common.saving : messages.common.save}</button></div> : null}{step === 2 ? <div className="mt-6 rounded-2xl border border-stone-200 bg-white p-5"><h2 className="text-xl font-black text-emerald-950">{messages.application.checklist}</h2><p className="mt-2 text-sm text-stone-600">{messages.application.acceptedFiles}</p><ul className="mt-5 space-y-3">{application.requiredDocuments.map((requiredDocument) => { const uploaded = uploadedByRequirement.get(requiredDocument.id); return <li className="rounded-xl border border-stone-200 p-4" key={requiredDocument.id}><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-bold text-emerald-950">{requiredDocument.name}</p><p className="mt-1 text-sm text-stone-600">{uploaded ? `${documentLabel(uploaded)} · ${uploaded.originalFileName}` : documentLabel(uploaded)}</p></div><label className="cursor-pointer rounded-lg border border-emerald-800 px-3 py-2 text-sm font-bold text-emerald-900 hover:bg-emerald-50">{messages.common.upload}<input aria-label={`${messages.common.upload} ${requiredDocument.name}`} onChange={(event) => upload(requiredDocument.id, event)} accept="application/pdf,image/jpeg,image/png" className="sr-only" type="file" /></label></div></li>; })}</ul></div> : null}{step === 3 ? <div className="mt-6 rounded-2xl border border-stone-200 bg-white p-5"><h2 className="text-xl font-black text-emerald-950">{messages.application.stepReview}</h2><p className="mt-3 text-stone-600">{messages.application.submitNotice}</p><p className="mt-3 text-sm font-semibold text-stone-700">{messages.schemes.finalVerification}</p><button onClick={submitApplication} disabled={isSubmitting} type="button" className="mt-6 rounded-xl bg-emerald-800 px-4 py-3 font-bold text-white disabled:opacity-60">{isSubmitting ? messages.common.loading : messages.common.submit}</button></div> : null}{message ? <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 font-semibold text-emerald-900">{message}</p> : null}{error ? <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 font-semibold text-red-800">{error}</p> : null}</section>;
}
