import Link from "next/link";
import { LogoutButton } from "@/components/auth/logout-button";
import type { StudentLocale, StudentMessages } from "@/lib/i18n";
import { LanguageSwitcher } from "./language-switcher";

export function StudentShell({ children, locale, messages, studentName }: { children: React.ReactNode; locale: StudentLocale; messages: StudentMessages; studentName: string }) {
  const links = [
    { href: "/student", label: messages.nav.dashboard },
    { href: "/student/schemes", label: messages.nav.schemes },
    { href: "/student/applications", label: messages.nav.applications },
    { href: "/student/deficiencies", label: messages.nav.deficiencies },
    { href: "/student/lifecycle", label: locale === "hi" ? "पुरस्कार और नवीनीकरण" : "Awards & renewal" },
    { href: "/student/notifications", label: messages.nav.notifications },
    { href: "/student/support", label: messages.nav.support },
    { href: "/student/profile", label: messages.nav.profile },
  ];
  return (
    <div className="min-h-screen bg-stone-50">
      <header className="border-b border-emerald-950/10 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-8">
          <Link href="/student" className="font-black text-emerald-950">VanScholar <span className="text-sm font-semibold text-emerald-700">· {messages.dashboard.eyebrow}</span></Link>
          <div className="flex items-center gap-2"><LanguageSwitcher locale={locale} messages={messages} /><LogoutButton label={locale === "hi" ? "साइन आउट" : "Sign out"} /></div>
        </div>
        <nav aria-label="Student navigation" className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-3 sm:px-8">
          {links.map((link) => <Link key={link.href} href={link.href} className="shrink-0 rounded-lg px-3 py-2 text-sm font-semibold text-stone-700 hover:bg-emerald-50 hover:text-emerald-900">{link.label}</Link>)}
        </nav>
      </header>
      <div className="mx-auto max-w-7xl px-4 pt-4 text-sm text-stone-500 sm:px-8">{studentName}</div>
      {children}
    </div>
  );
}
