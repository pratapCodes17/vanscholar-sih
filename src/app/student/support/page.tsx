import { SupportForm } from "@/components/student/support-form";
import { prisma } from "@/lib/db";
import { formatStudentDate } from "@/lib/i18n";
import { requireStudentPage } from "@/lib/student/access";

export default async function SupportPage() {
  const { session, locale, messages } = await requireStudentPage();
  const [applications, tickets] = await Promise.all([
    prisma.application.findMany({ where: { student: { userId: session.id }, archivedAt: null }, select: { id: true, applicationNumber: true, scheme: { select: { title: true } } }, orderBy: { updatedAt: "desc" } }),
    prisma.grievanceTicket.findMany({ where: { application: { student: { userId: session.id } } }, include: { application: { select: { applicationNumber: true, scheme: { select: { shortTitle: true, title: true } } } } }, orderBy: { createdAt: "desc" } }),
  ]);
  return <section className="max-w-4xl px-4 py-8 sm:px-8"><h1 className="text-3xl font-black text-emerald-950">{messages.support.title}</h1><p className="mt-3 text-stone-600">{messages.support.subtitle}</p>{applications.length ? <SupportForm messages={messages} applications={applications.map((application) => ({ id: application.id, applicationNumber: application.applicationNumber, schemeTitle: application.scheme.title }))} /> : <p className="mt-7 rounded-2xl bg-white p-6 text-stone-600">{messages.application.noApplications}</p>}<h2 className="mt-10 text-xl font-black text-emerald-950">{messages.nav.support}</h2>{tickets.length ? <ul className="mt-4 space-y-3">{tickets.map((ticket) => <li className="rounded-2xl border border-stone-200 bg-white p-5" key={ticket.id}><p className="font-black text-emerald-950">{ticket.subject}</p><p className="mt-1 text-sm text-stone-600">{ticket.application.scheme.shortTitle ?? ticket.application.scheme.title} · {ticket.application.applicationNumber}</p><p className="mt-3 text-stone-700">{ticket.description}</p><p className="mt-3 text-sm font-semibold text-emerald-800">{ticket.status.replaceAll("_", " ")} · {formatStudentDate(ticket.createdAt, locale)}</p>{ticket.response ? <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">Supervisor response: {ticket.response}</p> : <p className="mt-3 text-sm text-stone-500">Awaiting a supervisor response.</p>}</li>)}</ul> : <p className="mt-4 text-stone-600">{messages.support.none}</p>}</section>;
}
