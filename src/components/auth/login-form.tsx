"use client";

import { FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: formData.get("email"), password: formData.get("password") }) });
    const result = await response.json();
    setIsSubmitting(false);
    if (!response.ok) return setError(result.error ?? "We could not sign you in.");
    const returnTo = searchParams.get("returnTo");
    const safeReturnTo = returnTo?.startsWith("/") && !returnTo.startsWith("//") ? returnTo : null;
    router.push(safeReturnTo ?? result.redirectTo);
    router.refresh();
  }

  return (
    <form className="mt-7 space-y-4" onSubmit={submit}>
      <label className="block text-sm font-semibold">Email<input name="email" type="email" autoComplete="email" required className="mt-2 w-full rounded-xl border border-stone-300 px-3 py-3" placeholder="you@example.com" /></label>
      <label className="block text-sm font-semibold">Password<input name="password" type="password" autoComplete="current-password" required className="mt-2 w-full rounded-xl border border-stone-300 px-3 py-3" placeholder="Enter your password" /></label>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <Button className="w-full" disabled={isSubmitting}>{isSubmitting ? "Signing in…" : "Sign in"}</Button>
    </form>
  );
}
