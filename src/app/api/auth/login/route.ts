import { z } from "zod";
import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { createSessionToken, sessionCookieOptions, SESSION_COOKIE } from "@/lib/auth/session";
import { verifyPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/db";

const loginSchema = z.object({
  email: z.string().email().max(320),
  password: z.string().min(1).max(256),
});

const dashboardByRole: Record<Role, string> = {
  STUDENT: "/dashboard/student",
  VERIFICATION_OFFICER: "/dashboard/officer",
  SUPERVISOR: "/dashboard/supervisor",
  MINISTRY_POLICY_ADMIN: "/dashboard/admin",
};

export async function POST(request: Request) {
  const parsed = loginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  }

  try {
    const user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
    const validPassword = user && user.isActive && !user.deletedAt
      ? await verifyPassword(parsed.data.password, user.passwordHash)
      : false;

    if (!validPassword || !user) {
      await prisma.auditLog.create({
        data: {
          actorId: user?.id,
          entityType: "Authentication",
          entityId: user?.id ?? parsed.data.email.toLowerCase(),
          action: "AUTH.LOGIN_FAILED",
          metadata: { reason: "Invalid credentials" },
        },
      });
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const sessionUser = { id: user.id, email: user.email, role: user.role };
    const response = NextResponse.json({ redirectTo: dashboardByRole[user.role] });
    response.cookies.set(SESSION_COOKIE, await createSessionToken(sessionUser), sessionCookieOptions);
    await prisma.auditLog.create({
      data: { actorId: user.id, entityType: "User", entityId: user.id, action: "AUTH.LOGIN_SUCCEEDED" },
    });
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Authentication database request failed:", message);
    return NextResponse.json(
      { error: "The sign-in service is temporarily unavailable. Please try again shortly." },
      { status: 503 },
    );
  }
}
