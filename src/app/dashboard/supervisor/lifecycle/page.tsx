import Link from "next/link";
import { ApplicationStatus, Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/auth/logout-button";
import { SupervisorLifecycleControls } from "@/components/supervisor/lifecycle-controls";
import { getCurrentSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export default async function SupervisorLifecyclePage() {
  const session = await getCurrentSession(); if (!session) redirect("/login?returnTo=%2Fdashboard%2Fsupervisor%2Flifecycle"); if (session.role !== Role.SUPERVISOR) redirect("/forbidden");
  const supervisor = await prisma.user.findUnique({ where: { id: session.id }, select: { state: true } }); if (!supervisor?.state) redirect("/forbidden");
  const applications = await prisma.application.findMany({ where: { archivedAt: null, status: { in: [ApplicationStatus.SELECTED, ApplicationStatus.PAYMENT_PROCESSING, ApplicationStatus.ACTIVE_FELLOWSHIP, ApplicationStatus.RENEWAL_DUE] }, student: { state: supervisor.state } }, include: { student: { include: { user: { select: { firstName: true, lastName: true } } } }, scheme: { select: { title: true, shortTitle: true } }, payments: { orderBy: { installment: "asc" } }, progressReports: { orderBy: { updatedAt: "desc" }, take: 1 } }, orderBy: { updatedAt: "asc" } });
  const viewData = applications.map((application) => ({ ...application, payments: application.payments.map((payment) => ({ ...payment, amount: payment.amount.toString() })) }));
  return <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8"><div className="flex flex-wrap justify-between gap-4"><div><p className="font-bold tracking-widest text-emerald-700">SUPERVISOR / POST-VERIFICATION</p><h1 className="mt-2 text-3xl font-black text-emerald-950">Payments and renewal decisions</h1><p className="mt-2 max-w-3xl text-stone-600">Payment actions use the clearly labelled local/demo provider. They never initiate or confirm a real government or DBT transfer.</p><div className="mt-3 flex gap-3 text-sm font-bold"><Link href="/dashboard/supervisor" className="text-emerald-800 underline">Workload dashboard</Link><Link href="/dashboard/supervisor/selection" className="text-emerald-800 underline">Selection queue</Link><Link href="/dashboard/supervisor/grievances" className="text-emerald-800 underline">Grievances</Link></div></div><LogoutButton /></div><SupervisorLifecycleControls applications={viewData} /></main>;
}
