import { NextResponse } from "next/server";
import { getCurrentSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export async function POST() {
  const session = await getCurrentSession();
  if (session) {
    await prisma.auditLog.create({ data: { actorId: session.id, entityType: "User", entityId: session.id, action: "AUTH.LOGOUT" } });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions, maxAge: 0 });
  return response;
}
