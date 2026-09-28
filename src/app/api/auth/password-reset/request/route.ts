import { z } from "zod";
import { NextResponse } from "next/server";
import { createPasswordResetToken } from "@/lib/auth/reset";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

const requestSchema = z.object({ email: z.string().email().max(320) });
const genericMessage = "If an active account matches that email, reset instructions have been prepared.";

export async function POST(request: Request) {
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  const user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
  if (!user || !user.isActive || user.deletedAt) return NextResponse.json({ message: genericMessage });

  const { token, tokenHash } = createPasswordResetToken();
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
    prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash, expiresAt } }),
    prisma.auditLog.create({ data: { actorId: user.id, entityType: "User", entityId: user.id, action: "AUTH.PASSWORD_RESET_REQUESTED" } }),
  ]);

  const response: { message: string; developmentResetUrl?: string } = { message: genericMessage };
  if (env.NODE_ENV === "development") response.developmentResetUrl = `${env.NEXT_PUBLIC_APP_URL}/reset-password?token=${token}`;
  return NextResponse.json(response);
}
