import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";

export default async function StudentDashboardPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login?returnTo=%2Fdashboard%2Fstudent");
  if (session.role !== "STUDENT") redirect("/forbidden");
  redirect("/student");
}
