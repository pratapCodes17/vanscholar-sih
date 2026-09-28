import { ApplicationStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db";
import { getStudentApiSession } from "@/lib/student/access";
import { createApplicationSchema } from "@/lib/student/schemas";
import { getPublishedVersionForNewApplication } from "@/lib/policy/admin-policy";

export async function GET() {
  const session = await getStudentApiSession();
  if (!session) return NextResponse.json({ error: "Sign in as a student to view applications." }, { status: 401 });
  const applications = await prisma.application.findMany({
    where: { student: { userId: session.id }, archivedAt: null },
    select: { id: true, applicationNumber: true, status: true, updatedAt: true, submittedAt: true, scheme: { select: { code: true, title: true } } },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json({ applications });
}

export async function POST(request: Request) {
  const session = await getStudentApiSession();
  if (!session) return NextResponse.json({ error: "Sign in as a student to start an application." }, { status: 401 });
  const parsed = createApplicationSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid scheme before starting." }, { status: 400 });
  const profile = await prisma.studentProfile.findUnique({ where: { userId: session.id } });
  if (!profile) return NextResponse.json({ error: "Complete your student profile before starting an application." }, { status: 409 });
  const version = await getPublishedVersionForNewApplication(parsed.data.schemeCode);
  if (!version) return NextResponse.json({ error: "This scheme is not accepting applications right now." }, { status: 409 });
  const scheme = version.scheme;
  const applicationNumber = `VS-${scheme.code}-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`;
  const application = await prisma.application.create({
    data: {
      applicationNumber,
      studentId: profile.id,
      schemeId: scheme.id,
      schemeVersionId: version.id,
      status: ApplicationStatus.DRAFT,
      formData: {},
      eligibilitySnapshot: { preliminaryStatus: "NOT_COMPLETED", finalDecision: "OFFICER_REQUIRED" },
      statusHistory: { create: { toStatus: ApplicationStatus.DRAFT, changedById: session.id, reason: "Student started a draft application." } },
      auditEvents: { create: { actorId: session.id, entityType: "Application", entityId: applicationNumber, action: "APPLICATION.DRAFT_CREATED", metadata: { schemeCode: scheme.code, schemeVersionId: version.id } } },
    },
  });
  return NextResponse.json({ application: { id: application.id, applicationNumber: application.applicationNumber } }, { status: 201 });
}
