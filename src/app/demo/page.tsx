import Link from "next/link";

const walkthrough = [
  ["01", "Student finds a scheme", "Sign in as Anjali and use Scheme Finder to see preliminary guidance. It is clearly not a final eligibility decision.", "/student/schemes", "Student"],
  ["02", "A document needs attention", "Open Anjali’s NFST application. The seeded income document is expired, so the local/demo review can explain what needs updating.", "/student/applications", "Student"],
  ["03", "The system explains the flag", "The document comparison view shows evidence fields and plain-language reasons—not an unexplained AI score.", "/dashboard/officer", "Officer"],
  ["04", "Officer raises a deficiency", "The assigned Jharkhand officer accepts a flag or raises a clear deficiency request. The officer, not AI, makes this decision.", "/dashboard/officer", "Officer"],
  ["05", "Student resubmits", "Anjali sees the exact request in her application and uploads a replacement private PDF, JPG, or PNG.", "/student/applications", "Student"],
  ["06", "The assignment is accountable", "The assignment engine uses scheme, region, stage, availability, capacity, and conflicts to select the lowest-workload eligible officer.", "/dashboard/supervisor", "Supervisor"],
  ["07", "Officer recommends approval", "After verification, the officer sends a non-final recommendation to the selection committee. A reason is required for exceptions and rejection recommendations.", "/dashboard/officer", "Officer"],
  ["08", "Admin shows oversight", "The Ministry workspace shows policy versions, workload, the immutable audit trail, and privacy-safe analytics.", "/admin", "Ministry admin"],
  ["09", "Student sees the outcome", "Use Tashi’s seeded award record to show a final decision, local-demo payment status, progress reporting, and support tracking.", "/student/lifecycle", "Student"],
] as const;

const accounts = [
  ["Student — Anjali", "anjali.student@vanscholar.demo"],
  ["Student — Tashi", "tashi.student@vanscholar.demo"],
  ["Verification officer", "officer.jh@vanscholar.demo"],
  ["Supervisor", "supervisor@vanscholar.demo"],
  ["Ministry policy admin", "policy.admin@vanscholar.demo"],
] as const;

export const metadata = { title: "SIH guided demo" };

export default function DemoPage() {
  return (
    <>
      <section className="bg-emerald-950 text-white">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
          <p className="text-sm font-bold tracking-[0.16em] text-emerald-300">VANSCHOLAR · SIH26239</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-black tracking-tight sm:text-6xl">A guided, human-centred scholarship workflow demo.</h1>
          <p className="mt-6 max-w-3xl text-lg leading-8 text-emerald-50/85">This demo uses synthetic seeded data. It demonstrates assistance and traceability; it does not connect to government databases, make automated decisions, or process live payments.</p>
          <Link className="mt-8 inline-flex min-h-11 items-center rounded-xl bg-white px-5 py-3 font-semibold text-emerald-950 hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300" href="/login">Start with a demo account</Link>
        </div>
      </section>
      <section className="mx-auto grid max-w-7xl gap-8 px-5 py-12 sm:px-8 lg:grid-cols-[1fr_20rem]">
        <div>
          <h2 className="text-3xl font-black text-emerald-950">Nine-minute SIH scenario</h2>
          <ol className="mt-7 space-y-4">
            {walkthrough.map(([number, title, detail, href, role]) => <li className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm" key={number}>
              <div className="flex flex-wrap items-baseline justify-between gap-2"><p className="font-bold text-emerald-700">{number} · {role}</p><Link className="font-semibold text-emerald-700 underline underline-offset-4" href={href}>Open this step</Link></div>
              <h3 className="mt-2 text-xl font-bold text-emerald-950">{title}</h3><p className="mt-2 leading-7 text-stone-600">{detail}</p>
            </li>)}
          </ol>
        </div>
        <aside className="h-fit rounded-2xl border border-amber-200 bg-amber-50 p-6 shadow-sm">
          <h2 className="text-xl font-black text-emerald-950">Local accounts</h2>
          <p className="mt-2 text-sm leading-6 text-stone-700">Run <code className="rounded bg-amber-100 px-1">npm run db:seed</code> before the presentation. Every account uses the password below.</p>
          <p className="mt-4 rounded-lg bg-emerald-950 px-3 py-2 font-mono text-sm text-white">VanScholarDemo!2026</p>
          <ul className="mt-5 space-y-3 text-sm text-stone-700">{accounts.map(([role, email]) => <li key={email}><strong className="block text-emerald-950">{role}</strong><span className="break-all">{email}</span></li>)}</ul>
        </aside>
      </section>
    </>
  );
}
