import { SchemeVersionStatus } from "@prisma/client";
import { SchemeFinder } from "@/components/student/scheme-finder";
import { prisma } from "@/lib/db";
import { requireStudentPage } from "@/lib/student/access";

export default async function SchemeFinderPage() {
  const { messages } = await requireStudentPage();
  const schemes = await prisma.scholarshipScheme.findMany({ where: { isActive: true, archivedAt: null, versions: { some: { status: SchemeVersionStatus.PUBLISHED } } }, include: { versions: { where: { status: SchemeVersionStatus.PUBLISHED }, orderBy: { version: "desc" }, take: 1 } }, orderBy: { title: "asc" } });
  const finderSchemes = schemes.map((scheme) => ({ code: scheme.code, title: scheme.title, shortTitle: scheme.shortTitle, description: scheme.description, applicationCloseAt: scheme.versions[0]?.applicationCloseAt?.toISOString() ?? null }));
  return <section className="max-w-3xl px-4 py-8 sm:px-8"><p className="font-bold tracking-widest text-emerald-700">{messages.schemes.eyebrow}</p><h1 className="mt-2 text-3xl font-black text-emerald-950">{messages.schemes.title}</h1><p className="mt-3 text-stone-600">{messages.schemes.subtitle}</p><div className="mt-7">{finderSchemes.length ? <SchemeFinder schemes={finderSchemes} messages={messages} /> : <p className="rounded-xl bg-white p-5 text-stone-600">{messages.scheme.noActiveVersion}</p>}</div></section>;
}
