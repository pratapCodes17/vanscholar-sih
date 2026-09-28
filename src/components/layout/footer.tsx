import Link from "next/link";

export function Footer() {
  return <footer className="border-t border-stone-200 bg-white"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-8 text-sm text-stone-600 sm:px-8"><span>VanScholar · Built for transparent, student-centred scholarship administration.</span><div className="flex gap-4"><Link className="font-medium text-emerald-700 underline underline-offset-4" href="/privacy">Privacy &amp; consent</Link><Link className="font-medium text-emerald-700 underline underline-offset-4" href="/demo">SIH demo</Link></div></div></footer>;
}
