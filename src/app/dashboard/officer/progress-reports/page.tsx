import Link from "next/link";
import { ProgressReportStatus, Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/auth/logout-button";
import { ProgressReportReview } from "@/components/officer/progress-report-review";
import { getCurrentSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export default async function OfficerProgressReportsPage() {
  const session = await getCurrentSession(); if (!session) redirect("/login?returnTo=%2Fdashboard%2Fofficer%2Fprogress-reports"); if (session.role !== Role.VERIFICATION_OFFICER) redirect("/forbidden");
  const reports = await prisma.renewalProgressReport.findMany({ where: { status: ProgressReportStatus.SUBMITTED, application: { assignments: { some: { officerId: session.id } } } }, include: { application: { include: { scheme: { select: { title: true, shortTitle: true } }, student: { include: { user: { select: { firstName: true, lastName: true } } } } } } }, orderBy: { submittedAt: "asc" } });
  return <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8"><div className="flex flex-wrap justify-between gap-4"><div><p className="font-bold tracking-widest text-emerald-700">VERIFICATION OFFICER / RENEWAL</p><h1 className="mt-2 text-3xl font-black text-emerald-950">Progress report review</h1><p className="mt-2 max-w-3xl text-stone-600">Review only reports for applications assigned to you. An approval supports a supervisor’s renewal decision; it does not renew the fellowship itself.</p><Link href="/dashboard/officer" className="mt-3 inline-block text-sm font-bold text-emerald-800 underline">Back to officer dashboard</Link></div><LogoutButton /></div><ProgressReportReview reports={reports} /></main>;
}
