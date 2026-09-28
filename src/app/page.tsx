import Link from "next/link";

const steps = [
  ["01", "Discover", "Students find schemes that match their educational journey."],
  ["02", "Apply with clarity", "Guided applications make required documents and next steps understandable."],
  ["03", "Track with confidence", "Transparent status updates connect students and administrators at every stage."],
];

export default function HomePage() {
  return (
    <>
      <section className="overflow-hidden bg-emerald-950 text-white">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[1.25fr_.75fr] lg:py-28">
          <div className="max-w-3xl">
            <p className="mb-5 text-sm font-bold tracking-[0.18em] text-emerald-300">VANSCHOLAR · SIH26239</p>
            <h1 className="text-4xl font-black tracking-tight sm:text-6xl">Scholarships that move with every student.</h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-emerald-50/85">VanScholar brings scholarship, fellowship, document review, and support into one transparent journey for Scheduled Tribe students and the teams who serve them.</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300" href="/demo">View the SIH demo</Link>
              <Link className="inline-flex min-h-11 items-center justify-center rounded-xl bg-white px-5 py-3 text-sm font-semibold text-emerald-900 ring-1 ring-emerald-900/15 transition hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300" href="/login">Sign in to VanScholar</Link>
            </div>
          </div>
          <aside className="rounded-3xl border border-emerald-700 bg-emerald-900/55 p-7 shadow-2xl shadow-black/20">
            <p className="text-sm font-semibold text-emerald-300">Designed for every step</p>
            <dl className="mt-6 space-y-5">
              <div><dt className="text-3xl font-black">1 platform</dt><dd className="mt-1 text-sm text-emerald-100/75">for students, verification teams, and policy administrators</dd></div>
              <div><dt className="text-3xl font-black">Clear status</dt><dd className="mt-1 text-sm text-emerald-100/75">from application to fellowship renewal</dd></div>
              <div><dt className="text-3xl font-black">Human decisions</dt><dd className="mt-1 text-sm text-emerald-100/75">with technology assisting, never silently rejecting</dd></div>
            </dl>
          </aside>
        </div>
      </section>
      <section id="how-it-works" className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
        <p className="text-sm font-bold tracking-[0.14em] text-emerald-700">ONE CLEAR JOURNEY</p>
        <h2 className="mt-3 max-w-2xl text-3xl font-black tracking-tight text-emerald-950 sm:text-4xl">Simple for students. Reliable for the Ministry.</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">{steps.map(([number, title, copy]) => <article className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm" key={number}><p className="font-bold text-emerald-700">{number}</p><h3 className="mt-8 text-xl font-bold text-emerald-950">{title}</h3><p className="mt-3 leading-7 text-stone-600">{copy}</p></article>)}</div>
      </section>
      <section id="students" className="bg-amber-50"><div className="mx-auto grid max-w-7xl gap-8 px-5 py-20 sm:px-8 md:grid-cols-2"><div><p className="text-sm font-bold tracking-[0.14em] text-amber-800">FOR STUDENTS</p><h2 className="mt-3 text-3xl font-black text-emerald-950">No more guessing where an application stands.</h2></div><p className="text-lg leading-8 text-stone-700">Guided applications, a clear document checklist, accessible updates, and support that tells students exactly what they need to do next.</p></div></section>
      <section id="administrators" className="mx-auto max-w-7xl px-5 py-20 sm:px-8"><div className="rounded-3xl bg-stone-900 p-8 text-white sm:p-12"><p className="text-sm font-bold tracking-[0.14em] text-emerald-300">FOR ADMINISTRATORS</p><h2 className="mt-3 max-w-2xl text-3xl font-black">Built for accountable decisions, not paperwork.</h2><p className="mt-5 max-w-2xl leading-7 text-stone-300">Role-based workflows, official policy versions, efficient case assignment, and a complete audit trail will make every action traceable.</p></div></section>
    </>
  );
}
