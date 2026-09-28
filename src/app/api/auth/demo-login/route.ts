import { Role } from "@prisma/client";
import { z } from "zod";
import { NextResponse } from "next/server";
import { createSessionToken, sessionCookieOptions, SESSION_COOKIE } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

const demoSchema = z.object({ role: z.nativeEnum(Role) });
const dashboardByRole: Record<Role, string> = {
  STUDENT: "/dashboard/student",
  VERIFICATION_OFFICER: "/dashboard/officer",
  SUPERVISOR: "/dashboard/supervisor",
  MINISTRY_POLICY_ADMIN: "/dashboard/admin",
};

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") return NextResponse.json({ error: "Not found" }, { status: 404 });
  const parsed = demoSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid demo role." }, { status: 400 });
  const user = await prisma.user.findFirst({ where: { role: parsed.data.role, isActive: true, deletedAt: null }, orderBy: { email: "asc" } });
  if (!user) return NextResponse.json({ error: "Seed demo data before using demo access." }, { status: 409 });
  const response = NextResponse.json({ redirectTo: dashboardByRole[user.role] });
  response.cookies.set(SESSION_COOKIE, await createSessionToken({ id: user.id, email: user.email, role: user.role }), sessionCookieOptions);
  await prisma.auditLog.create({ data: { actorId: user.id, entityType: "User", entityId: user.id, action: "AUTH.DEMO_LOGIN" } });
  return response;
}
