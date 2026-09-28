import { z } from "zod";
import { NextResponse } from "next/server";
import { hashResetToken } from "@/lib/auth/reset";
import { hashPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/db";

const confirmSchema = z.object({ token: z.string().min(20).max(512), password: z.string().min(12).max(128) });

export async function POST(request: Request) {
  const parsed = confirmSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Use a valid reset link and a password of at least 12 characters." }, { status: 400 });
  const resetToken = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashResetToken(parsed.data.token) } });
  if (!resetToken || resetToken.usedAt || resetToken.expiresAt <= new Date()) return NextResponse.json({ error: "This reset link is invalid or expired." }, { status: 400 });

  await prisma.$transaction([
    prisma.user.update({ where: { id: resetToken.userId }, data: { passwordHash: await hashPassword(parsed.data.password) } }),
    prisma.passwordResetToken.update({ where: { id: resetToken.id }, data: { usedAt: new Date() } }),
    prisma.auditLog.create({ data: { actorId: resetToken.userId, entityType: "User", entityId: resetToken.userId, action: "AUTH.PASSWORD_RESET_COMPLETED" } }),
  ]);
  return NextResponse.json({ message: "Password updated. You can now sign in." });
}
