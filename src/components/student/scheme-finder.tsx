"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import type { StudentMessages } from "@/lib/i18n";

type Scheme = { code: string; title: string; shortTitle: string | null; description: string; applicationCloseAt: string | null };

export function SchemeFinder({ schemes, messages }: { schemes: Scheme[]; messages: StudentMessages }) {
  const [schemeCode, setSchemeCode] = useState(schemes[0]?.code ?? "");
  const [hasStCertificate, setHasStCertificate] = useState(true);
  const [hasAdmissionOrOffer, setHasAdmissionOrOffer] = useState(true);
  const [annualFamilyIncome, setAnnualFamilyIncome] = useState(0);
  const [result, setResult] = useState<{ mayProceed: boolean; checks: Array<{ label: string; passed: boolean }> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(null); setResult(null);
    const response = await fetch(`/api/student/schemes/${schemeCode}/eligibility`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hasStCertificate, hasAdmissionOrOffer, annualFamilyIncome }) });
    const payload = await response.json();
    if (!response.ok) return setError(payload.error ?? messages.errors.generic);
    setResult(payload);
  }
  return <div className="space-y-7"><form onSubmit={check} className="rounded-2xl border border-stone-200 bg-white p-5"><label className="block font-bold text-emerald-950">{messages.schemes.select}<select value={schemeCode} onChange={(event) => setSchemeCode(event.target.value)} className="mt-2 w-full rounded-xl border border-stone-300 bg-white p-3">{schemes.map((scheme) => <option key={scheme.code} value={scheme.code}>{scheme.shortTitle ?? scheme.title}</option>)}</select></label><fieldset className="mt-5 space-y-4"><legend className="font-bold text-emerald-950">{messages.schemes.certificate}</legend><div className="flex gap-3"><label><input checked={hasStCertificate} onChange={() => setHasStCertificate(true)} type="radio" name="certificate" /> {messages.schemes.yes}</label><label><input checked={!hasStCertificate} onChange={() => setHasStCertificate(false)} type="radio" name="certificate" /> {messages.schemes.no}</label></div></fieldset><label className="mt-5 block font-bold text-emerald-950">{messages.schemes.income}<input min="0" value={annualFamilyIncome || ""} onChange={(event) => setAnnualFamilyIncome(Number(event.target.value))} className="mt-2 w-full rounded-xl border border-stone-300 p-3" type="number" required /></label><fieldset className="mt-5 space-y-4"><legend className="font-bold text-emerald-950">{messages.schemes.admission}</legend><div className="flex gap-3"><label><input checked={hasAdmissionOrOffer} onChange={() => setHasAdmissionOrOffer(true)} type="radio" name="admission" /> {messages.schemes.yes}</label><label><input checked={!hasAdmissionOrOffer} onChange={() => setHasAdmissionOrOffer(false)} type="radio" name="admission" /> {messages.schemes.no}</label></div></fieldset><button className="mt-6 rounded-xl bg-emerald-800 px-4 py-3 font-bold text-white hover:bg-emerald-900" type="submit">{messages.schemes.check}</button>{error ? <p role="alert" className="mt-4 text-red-700">{error}</p> : null}</form>{result ? <section aria-live="polite" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5"><p className="font-black text-emerald-950">{messages.schemes.preliminary}</p><p className="mt-2 text-emerald-900">{result.mayProceed ? messages.schemes.mayProceed : messages.schemes.needsReview}</p><ul className="mt-3 list-disc pl-5 text-sm text-emerald-900">{result.checks.map((check) => <li key={check.label}>{check.label}: {check.passed ? messages.schemes.yes : messages.schemes.no}</li>)}</ul><p className="mt-4 text-sm font-semibold text-emerald-950">{messages.schemes.finalVerification}</p>{schemeCode ? <Link href={`/student/schemes/${schemeCode}`} className="mt-4 inline-block font-bold text-emerald-900 underline">{messages.common.details}</Link> : null}</section> : null}</div>;
}
