import Link from "next/link";
import { AssignmentStatus, DeficiencyStatus, DocumentFlagStatus } from "@prisma/client";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/auth/logout-button";
import { OfficerAvailability } from "@/components/officer/officer-availability";
import { getCurrentSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

type QueueSearch = { q?: string; filter?: string };

export default async function OfficerDashboardPage({ searchParams }: { searchParams: Promise<QueueSearch> }) {
  const session = await getCurrentSession();
  if (!session) redirect("/login?returnTo=%2Fdashboard%2Fofficer");
  if (session.role !== "VERIFICATION_OFFICER") redirect("/forbidden");
  const filters = await searchParams;
  const now = new Date(); const urgentBy = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const [assignments, completedCases, availabilities] = await Promise.all([
    prisma.officerAssignment.findMany({ where: { officerId: session.id, status: AssignmentStatus.ACTIVE, application: { archivedAt: null } }, include: { application: { select: { id: true, applicationNumber: true, status: true, student: { select: { user: { select: { firstName: true, lastName: true } } } }, scheme: { select: { title: true, shortTitle: true } }, _count: { select: { documentReviewFlags: { where: { status: DocumentFlagStatus.PENDING } }, deficiencies: { where: { status: DeficiencyStatus.OPEN } } } } } } }, orderBy: { dueAt: "asc" } }),
    prisma.officerAssignment.count({ where: { officerId: session.id, status: AssignmentStatus.COMPLETED } }),
    prisma.officerAvailability.findMany({ where: { officerId: session.id } }),
  ]);
  const overdue = assignments.filter((assignment) => assignment.dueAt && assignment.dueAt < now);
  const urgent = assignments.filter((assignment) => assignment.dueAt && assignment.dueAt >= now && assignment.dueAt <= urgentBy);
  const pendingDocuments = assignments.filter((assignment) => assignment.application._count.documentReviewFlags > 0 || assignment.application._count.deficiencies > 0);
  const query = filters.q?.trim().toLowerCase() ?? "";
  const queue = assignments.filter((assignment) => {
    const haystack = `${assignment.application.applicationNumber} ${assignment.application.student.user.firstName} ${assignment.application.student.user.lastName} ${assignment.application.scheme.title}`.toLowerCase();
    if (query && !haystack.includes(query)) return false;
    if (filters.filter === "overdue") return overdue.some((item) => item.id === assignment.id);
    if (filters.filter === "urgent") return urgent.some((item) => item.id === assignment.id);
    if (filters.filter === "documents") return pendingDocuments.some((item) => item.id === assignment.id);
    return true;
  });
  const capacity = availabilities.length ? Math.max(...availabilities.map((availability) => availability.capacity)) : 0;
  const available = availabilities.length > 0 && availabilities.every((availability) => availability.isAvailable);
  const metric = (label: string, value: number, tone = "text-emerald-950") => <article className="rounded-2xl border border-stone-200 bg-white p-4" key={label}><p className="text-sm font-bold text-stone-500">{label}</p><p className={`mt-1 text-3xl font-black ${tone}`}>{value}</p></article>;
  return <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="font-bold tracking-widest text-emerald-700">VERIFICATION OFFICER</p><h1 className="mt-2 text-3xl font-black text-emerald-950">Verification officer dashboard</h1><p className="mt-2 max-w-3xl text-stone-600">Work only on cases assigned to you. Document flags are review signals; you remain responsible for every workflow action.</p><div className="mt-3 flex flex-wrap gap-3"><Link href="/dashboard/officer/progress-reports" className="text-sm font-bold text-emerald-800 underline">Review submitted progress reports</Link><Link href="/dashboard/officer/analytics" className="text-sm font-bold text-emerald-800 underline">View queue performance</Link></div></div><LogoutButton /></div><div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">{metric("Assigned cases", assignments.length)}{metric("Urgent (24h)", urgent.length, "text-amber-800")}{metric("Overdue", overdue.length, "text-red-800")}{metric("Pending documents", pendingDocuments.length, "text-amber-800")}{metric("Completed cases", completedCases)}{metric("Workload", capacity ? Math.round((assignments.length / capacity) * 100) : 0, "text-emerald-800")}</div><div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]"><section className="rounded-2xl border border-stone-200 bg-white p-5"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl font-black text-emerald-950">Assigned work queue</h2><p className="mt-1 text-sm text-stone-600">Search, then filter by SLA or document attention.</p></div><form className="flex flex-wrap gap-2" role="search"><input name="q" defaultValue={filters.q} placeholder="Application, student, scheme" className="rounded-lg border border-stone-300 px-3 py-2 text-sm" /><select name="filter" defaultValue={filters.filter ?? "all"} className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"><option value="all">All cases</option><option value="urgent">Urgent</option><option value="overdue">Overdue</option><option value="documents">Pending documents</option></select><button className="rounded-lg bg-emerald-800 px-3 py-2 text-sm font-bold text-white">Filter</button></form></div>{queue.length ? <ul className="mt-5 space-y-3">{queue.map((assignment) => { const isOverdue = overdue.some((item) => item.id === assignment.id); const isUrgent = urgent.some((item) => item.id === assignment.id); return <li key={assignment.id} className="rounded-xl bg-stone-50 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-bold tracking-widest text-emerald-700">{assignment.application.applicationNumber}</p><h3 className="mt-1 text-lg font-black text-emerald-950">{assignment.application.scheme.shortTitle ?? assignment.application.scheme.title} · {assignment.application.student.user.firstName} {assignment.application.student.user.lastName}</h3><p className="mt-1 text-sm text-stone-600">{assignment.application.status} · {assignment.application._count.documentReviewFlags} review flag(s) · {assignment.application._count.deficiencies} open request(s)</p><p className={`mt-2 text-sm font-bold ${isOverdue ? "text-red-800" : isUrgent ? "text-amber-800" : "text-stone-600"}`}>SLA: {assignment.dueAt?.toLocaleString("en-IN") ?? "Not set"}</p></div><div className="flex flex-wrap gap-2"><Link href={`/officer/applications/${assignment.application.id}`} className="rounded-lg bg-emerald-800 px-3 py-2 text-sm font-bold text-white">Open case</Link><Link href={`/officer/applications/${assignment.application.id}/documents`} className="rounded-lg border border-emerald-700 px-3 py-2 text-sm font-bold text-emerald-800">Compare documents</Link></div></div></li>; })}</ul> : <p className="mt-5 rounded-xl bg-stone-50 p-5 text-stone-600">No assigned cases match this filter.</p>}</section><OfficerAvailability available={available} capacity={capacity || 50} /></div></main>;
}
