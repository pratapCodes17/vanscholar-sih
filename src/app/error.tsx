"use client";

import Link from "next/link";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="mx-auto max-w-xl px-5 py-24 text-center">
      <p className="text-sm font-bold tracking-widest text-emerald-700">SOMETHING WENT WRONG</p>
      <h1 className="mt-3 text-4xl font-black text-emerald-950">We could not complete that request.</h1>
      <p className="mt-4 text-stone-600">Your information is safe. Try again, or return to the home page.</p>
      <div className="mt-8 flex justify-center gap-4">
        <button className="rounded-xl bg-emerald-700 px-4 py-2.5 font-semibold text-white hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700" onClick={reset}>Try again</button>
        <Link className="rounded-xl border border-stone-300 px-4 py-2.5 font-semibold text-stone-700 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700" href="/">Home</Link>
      </div>
    </section>
  );
}
