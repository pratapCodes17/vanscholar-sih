import { redirect } from "next/navigation";
import Link from "next/link";
import { Dashboard } from "@/components/auth/dashboard";
import { getCurrentSession } from "@/lib/auth/session";

export default async function PolicyAdminDashboardPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login?returnTo=%2Fdashboard%2Fadmin");
  if (session.role !== "MINISTRY_POLICY_ADMIN") redirect("/forbidden");
  return <><Dashboard user={session} /><div className="mx-auto -mt-12 max-w-5xl px-5 pb-16 sm:px-8"><Link href="/admin" className="inline-block rounded-lg bg-emerald-800 px-4 py-3 font-bold text-white">Open national policy workspace</Link></div></>;
}
