"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";

export default function ResetPasswordPage() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [message, setMessage] = useState<string | null>(null);
  const [developmentUrl, setDevelopmentUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setMessage(null);
    const formData = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/password-reset/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: formData.get("email") }),
    });
    const result = await response.json();
    setSubmitting(false);
    if (!response.ok) return setError(result.error ?? "We could not process this request.");
    setMessage(result.message);
    setDevelopmentUrl(result.developmentResetUrl ?? null);
  }

  async function submitReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setMessage(null);
    const formData = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/password-reset/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password: formData.get("password") }),
    });
    const result = await response.json();
    setSubmitting(false);
    if (!response.ok) return setError(result.error ?? "We could not update your password.");
    setMessage(result.message);
  }

  const resetForm = token ? (
    <form className="mt-7 space-y-4" onSubmit={submitReset}>
      <label className="block text-sm font-semibold">New password<input name="password" type="password" minLength={12} autoComplete="new-password" required className="mt-2 w-full rounded-xl border border-stone-300 px-3 py-3" /></label>
      <Button className="w-full" disabled={submitting}>{submitting ? "Updating…" : "Set new password"}</Button>
    </form>
  ) : (
    <form className="mt-7 space-y-4" onSubmit={submitRequest}>
      <label className="block text-sm font-semibold">Account email<input name="email" type="email" autoComplete="email" required className="mt-2 w-full rounded-xl border border-stone-300 px-3 py-3" placeholder="you@example.com" /></label>
      <Button className="w-full" disabled={submitting}>{submitting ? "Preparing…" : "Request reset link"}</Button>
    </form>
  );

  return (
    <section className="mx-auto max-w-md px-5 py-16 sm:py-20">
      <div className="rounded-2xl border border-stone-200 bg-white p-7 shadow-sm">
        <p className="text-sm font-bold tracking-widest text-emerald-700">ACCOUNT RECOVERY</p>
        <h1 className="mt-2 text-3xl font-black text-emerald-950">{token ? "Choose a new password" : "Reset your password"}</h1>
        <p className="mt-3 text-stone-600">{token ? "Choose a password with at least 12 characters." : "We will prepare reset instructions if this address belongs to an active account."}</p>
        {resetForm}
        {error ? <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p> : null}
        {message ? <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{message}</p> : null}
        {developmentUrl ? <a href={developmentUrl} className="mt-4 block break-all rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-semibold text-amber-900">Development-only reset link</a> : null}
        <Link href="/login" className="mt-6 inline-block text-sm font-semibold text-emerald-800 hover:text-emerald-950">Back to sign in</Link>
      </div>
    </section>
  );
}
