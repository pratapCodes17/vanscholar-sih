"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type DemoRole = "STUDENT" | "VERIFICATION_OFFICER" | "SUPERVISOR" | "MINISTRY_POLICY_ADMIN";

const demoRoles: Array<{ role: DemoRole; label: string }> = [
  { role: "STUDENT", label: "Student" },
  { role: "VERIFICATION_OFFICER", label: "Verification officer" },
  { role: "SUPERVISOR", label: "Supervisor" },
  { role: "MINISTRY_POLICY_ADMIN", label: "Policy admin" },
];

export function DemoAccountSelector() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  async function demoLogin(role: DemoRole) {
    setError(null);
    const response = await fetch("/api/auth/demo-login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role }) });
    const result = await response.json();
    if (!response.ok) return setError(result.error ?? "Demo access failed.");
    router.push(result.redirectTo);
    router.refresh();
  }
  return <section className="mt-6 border-t border-stone-200 pt-5"><p className="text-sm font-semibold text-stone-700">Development demo access</p><div className="mt-3 grid grid-cols-2 gap-2">{demoRoles.map(({ role, label }) => <button type="button" onClick={() => demoLogin(role)} className="rounded-lg border border-stone-300 px-3 py-2 text-left text-xs font-semibold text-emerald-900 hover:bg-emerald-50" key={role}>{label}</button>)}</div>{error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}</section>;
}
