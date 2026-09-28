import { z } from "zod";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getStudentApiSession } from "@/lib/student/access";

const preferenceSchema = z.object({ preferredLanguage: z.enum(["en", "hi"]) });

export async function PATCH(request: Request) {
  const session = await getStudentApiSession();
  if (!session) return NextResponse.json({ error: "Sign in as a student to update language preferences." }, { status: 401 });
  const parsed = preferenceSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose English or Hindi." }, { status: 400 });
  const profile = await prisma.studentProfile.update({ where: { userId: session.id }, data: { preferredLanguage: parsed.data.preferredLanguage } });
  await prisma.auditLog.create({ data: { actorId: session.id, entityType: "StudentProfile", entityId: profile.id, action: "STUDENT.LANGUAGE_UPDATED", after: { preferredLanguage: profile.preferredLanguage } } });
  return NextResponse.json({ preferredLanguage: profile.preferredLanguage });
}
