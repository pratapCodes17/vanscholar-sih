import { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";

export async function requirePolicyAdminPage(returnTo = "/admin") {
  const session = await getCurrentSession();
  if (!session) redirect(`/login?returnTo=${encodeURIComponent(returnTo)}`);
  if (session.role !== Role.MINISTRY_POLICY_ADMIN) redirect("/forbidden");
  return session;
}
