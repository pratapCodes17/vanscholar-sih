import Link from "next/link";
import { GrievanceStatus, Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/auth/logout-button";
import { GrievanceActions } from "@/components/supervisor/grievance-actions";
import { getCurrentSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export default async function SupervisorGrievancesPage() {
  const session = await getCurrentSession(); if (!session) redirect("/login?returnTo=%2Fdashboard%2Fsupervisor%2Fgrievances"); if (session.role !== Role.SUPERVISOR) redirect("/forbidden");
  const supervisor = await prisma.user.findUnique({ where: { id: session.id }, select: { state: true } }); if (!supervisor?.state) redirect("/forbidden");
  const tickets = await prisma.grievanceTicket.findMany({ where: { status: { notIn: [GrievanceStatus.RESOLVED, GrievanceStatus.CLOSED] }, application: { student: { state: supervisor.state } } }, include: { application: { include: { scheme: { select: { title: true, shortTitle: true } }, student: { include: { user: { select: { firstName: true, lastName: true } } } } } } }, orderBy: [{ priority: "asc" }, { createdAt: "asc" }] });
  return <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8"><div className="flex flex-wrap justify-between gap-4"><div><p className="font-bold tracking-widest text-emerald-700">SUPERVISOR / GRIEVANCES · {supervisor.state.toUpperCase()}</p><h1 className="mt-2 text-3xl font-black text-emerald-950">Grievance tracking and escalation</h1><p className="mt-2 max-w-3xl text-stone-600">Respond, resolve, or escalate regional student tickets. Every action informs the student and is audit logged.</p><div className="mt-3 flex gap-3 text-sm font-bold"><Link href="/dashboard/supervisor" className="text-emerald-800 underline">Workload dashboard</Link><Link href="/dashboard/supervisor/selection" className="text-emerald-800 underline">Selection queue</Link><Link href="/dashboard/supervisor/lifecycle" className="text-emerald-800 underline">Payments & renewals</Link></div></div><LogoutButton /></div><GrievanceActions tickets={tickets} /></main>;
}
