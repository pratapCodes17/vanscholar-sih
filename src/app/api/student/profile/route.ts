import { NextResponse } from "next/server";
import { getStudentApiSession } from "@/lib/student/access";
import { studentProfileSchema } from "@/lib/student/schemas";
import { prisma } from "@/lib/db";

export async function GET() {
  const session = await getStudentApiSession();
  if (!session) return NextResponse.json({ error: "Sign in as a student to view your profile." }, { status: 401 });
  const profile = await prisma.studentProfile.findUnique({ where: { userId: session.id }, include: { user: { select: { firstName: true, lastName: true, phone: true } } } });
  if (!profile) return NextResponse.json({ error: "Student profile not found." }, { status: 404 });
  return NextResponse.json({ profile });
}

export async function PATCH(request: Request) {
  const session = await getStudentApiSession();
  if (!session) return NextResponse.json({ error: "Sign in as a student to update your profile." }, { status: 401 });
  const parsed = studentProfileSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the profile details and try again." }, { status: 400 });

  const current = await prisma.studentProfile.findUnique({ where: { userId: session.id } });
  if (!current) return NextResponse.json({ error: "Student profile not found." }, { status: 404 });
  const data = parsed.data;
  const [profile] = await prisma.$transaction([
    prisma.studentProfile.update({
      where: { userId: session.id },
      data: {
        state: data.state,
        district: data.district || null,
        tribalCommunity: data.tribalCommunity || null,
        stCertificateNumber: data.stCertificateNumber || null,
        annualFamilyIncome: data.annualFamilyIncome ?? null,
        city: data.city || null,
        addressLine1: data.addressLine1 || null,
        postalCode: data.postalCode || null,
        ...(data.preferredLanguage ? { preferredLanguage: data.preferredLanguage } : {}),
      },
    }),
    prisma.user.update({ where: { id: session.id }, data: { firstName: data.firstName, lastName: data.lastName, phone: data.phone || null, state: data.state, district: data.district || null } }),
    prisma.auditLog.create({
      data: {
        actorId: session.id,
        entityType: "StudentProfile",
        entityId: current.id,
        action: "STUDENT.PROFILE_UPDATED",
        before: { state: current.state, preferredLanguage: current.preferredLanguage },
        after: { state: data.state, preferredLanguage: data.preferredLanguage ?? current.preferredLanguage },
      },
    }),
  ]);
  return NextResponse.json({ profile });
}
