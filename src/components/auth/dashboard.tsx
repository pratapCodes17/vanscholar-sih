import type { Role } from "@prisma/client";
import { LogoutButton } from "@/components/auth/logout-button";
import type { SessionUser } from "@/lib/auth/types";

const dashboardContent: Record<Role, { title: string; detail: string }> = {
  STUDENT: { title: "Student dashboard", detail: "Your applications, documents, notifications, and support tickets will appear here." },
  VERIFICATION_OFFICER: { title: "Verification officer dashboard", detail: "Only applications assigned to you will appear in this protected queue." },
  SUPERVISOR: { title: "Supervisor dashboard", detail: "Authorised team queues and controlled reassignment tools will appear here." },
  MINISTRY_POLICY_ADMIN: { title: "Ministry policy admin dashboard", detail: "Official scheme rules, version history, assignments, and national analytics will appear here." },
};

export function Dashboard({ user }: { user: SessionUser }) {
  const content = dashboardContent[user.role];
  return <section className="mx-auto max-w-5xl px-5 py-16 sm:px-8"><div className="flex flex-wrap items-start justify-between gap-5"><div><p className="text-sm font-bold tracking-widest text-emerald-700">PROTECTED VANSCHOLAR AREA</p><h1 className="mt-2 text-4xl font-black text-emerald-950">{content.title}</h1><p className="mt-4 max-w-2xl text-lg leading-8 text-stone-600">{content.detail}</p></div><LogoutButton /></div><div className="mt-10 rounded-2xl border border-stone-200 bg-white p-6"><p className="text-sm font-semibold text-stone-500">Signed in as</p><p className="mt-1 font-bold text-emerald-950">{user.email}</p><p className="mt-1 text-sm text-stone-600">Role: {user.role}</p></div></section>;
}
