import Link from "next/link";
import { ApplicationStatus, Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/auth/logout-button";
import { SelectionQueue } from "@/components/supervisor/selection-queue";
import { getCurrentSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export default async function SelectionQueuePage() {
  const session = await getCurrentSession(); if (!session) redirect("/login?returnTo=%2Fdashboard%2Fsupervisor%2Fselection");
  if (session.role !== Role.SUPERVISOR) redirect("/forbidden");
  const supervisor = await prisma.user.findUnique({ where: { id: session.id }, select: { state: true } }); if (!supervisor?.state) redirect("/forbidden");
  const applications = await prisma.application.findMany({
    where: { status: { in: [ApplicationStatus.RECOMMENDED, ApplicationStatus.UNDER_REVIEW] }, archivedAt: null, student: { state: supervisor.state } },
    include: {
      student: { include: { user: { select: { firstName: true, lastName: true } } } },
      scheme: { select: { title: true, shortTitle: true } },
      schemeVersion: { select: { version: true, selectionFields: { select: { fieldKey: true, label: true, type: true, isRequired: true, options: true }, orderBy: { displayOrder: "asc" } } } },
    },
    orderBy: { updatedAt: "asc" },
  });
  return <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8"><div className="flex flex-wrap justify-between gap-4"><div><p className="font-bold tracking-widest text-emerald-700">SUPERVISOR / SELECTION COMMITTEE · {supervisor.state.toUpperCase()}</p><h1 className="mt-2 text-3xl font-black text-emerald-950">Selection committee queue</h1><p className="mt-2 max-w-3xl text-stone-600">Make accountable committee outcomes using the selection fields configured in the application’s official policy version. A student receives an in-app notification after each final decision.</p><div className="mt-3 flex gap-3 text-sm font-bold"><Link href="/dashboard/supervisor" className="text-emerald-800 underline">Workload dashboard</Link><Link href="/dashboard/supervisor/lifecycle" className="text-emerald-800 underline">Payments & renewals</Link><Link href="/dashboard/supervisor/grievances" className="text-emerald-800 underline">Grievances</Link></div></div><LogoutButton /></div><SelectionQueue applications={applications} /></main>;
}
