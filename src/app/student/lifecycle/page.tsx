import { StudentLifecyclePanel } from "@/components/student/lifecycle-panel";
import { requireStudentPage } from "@/lib/student/access";
import { prisma } from "@/lib/db";

export default async function StudentLifecyclePage() {
  const { session } = await requireStudentPage();
  const applications = await prisma.application.findMany({ where: { archivedAt: null, student: { userId: session.id } }, include: { scheme: { select: { title: true, shortTitle: true } }, selectionDecision: true, payments: { orderBy: { installment: "asc" } }, progressReports: { orderBy: { updatedAt: "desc" } }, grievanceTickets: { orderBy: { updatedAt: "desc" } } }, orderBy: { updatedAt: "desc" } });
  const viewData = applications.map((application) => ({ ...application, selectionDecision: application.selectionDecision ? { ...application.selectionDecision, score: application.selectionDecision.score?.toString() ?? null } : null, payments: application.payments.map((payment) => ({ ...payment, amount: payment.amount.toString() })) }));
  return <section className="max-w-5xl px-4 py-8 sm:px-8"><p className="font-bold tracking-widest text-emerald-700">YOUR AWARDS AND RENEWAL</p><h1 className="mt-2 text-3xl font-black text-emerald-950">Decisions, payments and progress</h1><p className="mt-3 max-w-3xl text-stone-600">See only your own selection outcomes, local-demo payment updates, renewal reports, and grievance responses. A payment status here is not proof of a live DBT transfer.</p><StudentLifecyclePanel applications={viewData} /></section>;
}
