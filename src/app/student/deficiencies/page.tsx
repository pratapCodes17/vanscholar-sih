import Link from "next/link";
import { DeficiencyStatus } from "@prisma/client";
import { DeficiencyResponse } from "@/components/student/deficiency-response";
import { prisma } from "@/lib/db";
import { formatStudentDate } from "@/lib/i18n";
import { requireStudentPage } from "@/lib/student/access";

export default async function DeficienciesPage() {
  const { session, locale, messages } = await requireStudentPage();
  const deficiencies = await prisma.deficiencyRequest.findMany({ where: { status: DeficiencyStatus.OPEN, application: { student: { userId: session.id } } }, include: { application: { select: { id: true, applicationNumber: true, scheme: { select: { shortTitle: true, title: true } } } } }, orderBy: { dueAt: "asc" } });
  return <section className="max-w-4xl px-4 py-8 sm:px-8"><h1 className="text-3xl font-black text-emerald-950">{messages.deficiency.title}</h1><p className="mt-3 text-stone-600">{messages.deficiency.subtitle}</p>{deficiencies.length ? <ul className="mt-7 space-y-5">{deficiencies.map((deficiency) => <li key={deficiency.id} className="rounded-2xl border border-amber-200 bg-amber-50 p-5"><Link href={`/student/applications/${deficiency.application.id}`} className="font-bold text-emerald-950 hover:underline">{deficiency.application.scheme.shortTitle ?? deficiency.application.scheme.title} · {deficiency.application.applicationNumber}</Link><h2 className="mt-3 text-xl font-black text-emerald-950">{deficiency.title}</h2><p className="mt-2 text-stone-700">{deficiency.message}</p>{deficiency.dueAt ? <p className="mt-3 text-sm font-bold text-amber-900">{messages.deficiency.due}: {formatStudentDate(deficiency.dueAt, locale)}</p> : null}<DeficiencyResponse id={deficiency.id} messages={messages} /></li>)}</ul> : <p className="mt-7 rounded-2xl bg-white p-6 text-stone-600">{messages.deficiency.none}</p>}</section>;
}
