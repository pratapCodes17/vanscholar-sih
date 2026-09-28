import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";

const dashboardByRole = {
  STUDENT: "/dashboard/student",
  VERIFICATION_OFFICER: "/dashboard/officer",
  SUPERVISOR: "/dashboard/supervisor",
  MINISTRY_POLICY_ADMIN: "/dashboard/admin",
} as const;

export default async function DashboardRedirectPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login?returnTo=%2Fdashboard");
  redirect(dashboardByRole[session.role]);
}
