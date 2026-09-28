"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import type { StudentMessages } from "@/lib/i18n";

type Profile = { state: string; district: string | null; tribalCommunity: string | null; stCertificateNumber: string | null; annualFamilyIncome: string | number | null; city: string | null; addressLine1: string | null; postalCode: string | null; preferredLanguage: string; user: { firstName: string; lastName: string; phone: string | null } };

export function ProfileForm({ profile, messages }: { profile: Profile; messages: StudentMessages }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false); const [message, setMessage] = useState<string | null>(null); const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(null); setMessage(null);
    const values = new FormData(event.currentTarget);
    const body = Object.fromEntries(values.entries());
    const response = await fetch("/api/student/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, annualFamilyIncome: body.annualFamilyIncome ? Number(body.annualFamilyIncome) : null }) });
    const payload = await response.json(); setSaving(false);
    if (!response.ok) return setError(payload.error ?? messages.errors.generic);
    setMessage(messages.profile.saved); router.refresh();
  }
  const field = (name: string, label: string, value: string | number | null | undefined, required = false, type = "text") => <label className="block font-bold text-emerald-950">{label}<input name={name} defaultValue={value ?? ""} required={required} type={type} className="mt-2 w-full rounded-xl border border-stone-300 p-3" /></label>;
  return <form onSubmit={submit} className="grid gap-5 rounded-2xl border border-stone-200 bg-white p-5 sm:grid-cols-2">{field("firstName", messages.profile.firstName, profile.user.firstName, true)}{field("lastName", messages.profile.lastName, profile.user.lastName, true)}{field("phone", messages.profile.phone, profile.user.phone)}{field("state", messages.profile.state, profile.state, true)}{field("district", messages.profile.district, profile.district)}{field("city", messages.profile.city, profile.city)}{field("tribalCommunity", messages.profile.community, profile.tribalCommunity)}{field("stCertificateNumber", messages.profile.certificateNumber, profile.stCertificateNumber)}{field("annualFamilyIncome", messages.profile.annualIncome, profile.annualFamilyIncome, false, "number")}<label className="block font-bold text-emerald-950">{messages.profile.address}<input name="addressLine1" defaultValue={profile.addressLine1 ?? ""} className="mt-2 w-full rounded-xl border border-stone-300 p-3" /></label>{field("postalCode", messages.profile.postalCode, profile.postalCode)}<div className="sm:col-span-2"><button disabled={saving} className="rounded-xl bg-emerald-800 px-4 py-3 font-bold text-white disabled:opacity-60" type="submit">{saving ? messages.common.saving : messages.common.save}</button></div>{message ? <p role="status" className="sm:col-span-2 text-emerald-800">{message}</p> : null}{error ? <p role="alert" className="sm:col-span-2 text-red-700">{error}</p> : null}</form>;
}
