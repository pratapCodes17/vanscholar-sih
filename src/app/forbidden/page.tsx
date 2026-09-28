import Link from "next/link";

export default function ForbiddenPage() {
  return (
    <section className="mx-auto max-w-xl px-5 py-20 text-center">
      <p className="text-sm font-bold tracking-widest text-red-700">ACCESS DENIED</p>
      <h1 className="mt-3 text-4xl font-black text-emerald-950">This area is not available to your role.</h1>
      <p className="mt-4 text-stone-600">VanScholar has kept the page and its data private.</p>
      <Link href="/dashboard" className="mt-8 inline-block rounded-xl bg-emerald-800 px-5 py-3 font-bold text-white hover:bg-emerald-900">Go to my dashboard</Link>
    </section>
  );
}
