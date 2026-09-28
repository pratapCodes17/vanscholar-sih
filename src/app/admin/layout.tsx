import Link from "next/link";
import { LogoutButton } from "@/components/auth/logout-button";
import { requirePolicyAdminPage } from "@/lib/policy/page";

export default async function PolicyAdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePolicyAdminPage();
  return <main className="min-h-screen bg-stone-50"><header className="border-b border-stone-200 bg-white"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-8"><div><Link href="/admin" className="font-black tracking-tight text-emerald-950">VanScholar <span className="text-emerald-700">Policy Admin</span></Link><p className="text-xs font-semibold text-stone-500">{user.email}</p></div><nav aria-label="Policy administration" className="flex flex-wrap gap-x-4 gap-y-2 text-sm font-bold text-emerald-800"><Link href="/admin">National view</Link><Link href="/admin/analytics">Analytics</Link><Link href="/admin/schemes">Schemes</Link><Link href="/admin/assignments">Teams</Link><Link href="/admin/institutions">Institutions</Link><Link href="/admin/audit">Audit log</Link></nav><LogoutButton /></div></header>{children}</main>;
}
