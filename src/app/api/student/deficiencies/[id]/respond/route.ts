import { ApplicationStatus, DeficiencyStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getStudentApiSession } from "@/lib/student/access";
import { deficiencyResponseSchema } from "@/lib/student/schemas";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getStudentApiSession();
  if (!session) return NextResponse.json({ error: "Sign in as a student to respond to this request." }, { status: 401 });
  const parsed = deficiencyResponseSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Write a clear response before sending." }, { status: 400 });
  const { id } = await params;
  const deficiency = await prisma.deficiencyRequest.findFirst({ where: { id, status: DeficiencyStatus.OPEN, application: { student: { userId: session.id } } }, include: { application: { include: { assignments: { where: { status: "ACTIVE" }, select: { officerId: true } } } } } });
  if (!deficiency) return NextResponse.json({ error: "This open deficiency request was not found." }, { status: 404 });
  if (deficiency.application.status !== ApplicationStatus.DEFICIENCY_RAISED) return NextResponse.json({ error: "This application is not waiting for a deficiency response." }, { status: 409 });
  const now = new Date();
  await prisma.$transaction([
    prisma.deficiencyRequest.update({ where: { id }, data: { status: DeficiencyStatus.RESPONDED, responseText: parsed.data.responseText, respondedAt: now } }),
    prisma.application.update({ where: { id: deficiency.applicationId }, data: { status: ApplicationStatus.RESUBMITTED, currentStage: "DOCUMENT_VERIFICATION" } }),
    prisma.applicationStatusHistory.create({ data: { applicationId: deficiency.applicationId, fromStatus: ApplicationStatus.DEFICIENCY_RAISED, toStatus: ApplicationStatus.RESUBMITTED, changedById: session.id, reason: "Student responded to a deficiency request." } }),
    prisma.notification.create({ data: { recipientId: session.id, applicationId: deficiency.applicationId, title: "Response sent for review", body: "Your response has been sent to an authorised officer for review.", status: "SENT", sentAt: now } }),
    ...(deficiency.application.assignments.length ? [prisma.notification.createMany({ data: deficiency.application.assignments.map((assignment) => ({ recipientId: assignment.officerId, applicationId: deficiency.applicationId, title: "Student response ready for review", body: "A student responded to a deficiency request on an assigned application.", status: "SENT", sentAt: now })) })] : []),
    prisma.auditLog.create({ data: { actorId: session.id, applicationId: deficiency.applicationId, entityType: "DeficiencyRequest", entityId: id, action: "DEFICIENCY.RESPONDED", after: { status: DeficiencyStatus.RESPONDED }, metadata: { responseText: parsed.data.responseText } } }),
  ]);
  return NextResponse.json({ message: "Your response was sent for officer review." });
}
