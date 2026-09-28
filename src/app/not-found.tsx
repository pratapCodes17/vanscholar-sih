import Link from "next/link";

export default function NotFound() { return <section className="mx-auto max-w-xl px-5 py-24 text-center"><p className="text-sm font-bold tracking-widest text-emerald-700">404</p><h1 className="mt-3 text-4xl font-black text-emerald-950">This page is not available.</h1><p className="mt-4 text-stone-600">Return to VanScholar to continue your journey.</p><Link className="mt-8 inline-block font-semibold text-emerald-700 underline" href="/">Go to home</Link></section>; }
