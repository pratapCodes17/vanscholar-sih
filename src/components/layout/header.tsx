import Link from "next/link";
import { siteConfig } from "@/lib/site";

export function Header() {
  return (
    <header className="border-b border-stone-200 bg-stone-50/90 backdrop-blur">
      <nav aria-label="Main navigation" className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-5 py-4 sm:px-8">
        <Link className="flex items-center gap-3 text-lg font800 text-emerald-950" href="/">
          <span aria-hidden="true" className="grid size-9 place-items-center rounded-xl bg-emerald-700 font-bold text-white">V</span>
          <span>{siteConfig.name}</span>
        </Link>
        <div className="hidden items-center gap-6 md:flex">
          {siteConfig.navigation.map((item) => <Link className="text-sm font-medium text-stone-600 hover:text-emerald-800" href={item.href} key={item.href}>{item.label}</Link>)}
        </div>
        <Link className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800" href="/login">Sign in</Link>
      </nav>
    </header>
  );
}
