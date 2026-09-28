import { ApplicationStatus, AssignmentExceptionType, AssignmentStage, AssignmentStatus, DeficiencyStatus, Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth/session";
import { canAccessApplication } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";

const actionSchema = z.object({
  action: z.enum(["VERIFY", "RAISE_DEFICIENCY", "RECOMMEND_APPROVAL", "RECOMMEND_REJECTION", "ESCALATE", "MANUAL_OVERRIDE"]),
  reason: z.string().trim().max(2000).optional(),
  deficiencyTitle: z.string().trim().max(180).optional(),
  deficiencyMessage: z.string().trim().max(2000).optional(),
}).superRefine((value, context) => {
  if (["RECOMMEND_REJECTION", "ESCALATE", "MANUAL_OVERRIDE"].includes(value.action) && !value.reason) context.addIssue({ code: z.ZodIssueCode.custom, path: ["reason"], message: "A reason is required for this action." });
  if (value.action === "RAISE_DEFICIENCY" && (!value.deficiencyTitle || !value.deficiencyMessage || value.deficiencyMessage.length < 10)) context.addIssue({ code: z.ZodIssueCode.custom, path: ["deficiencyMessage"], message: "Add a clear deficiency title and message." });
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Authentication is required." }, { status: 401 });
  if (session.role !== Role.VERIFICATION_OFFICER) return NextResponse.json({ error: "Only an assigned verification officer can take this action." }, { status: 403 });
  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the action details." }, { status: 400 });
  const { id } = await params;
  const access = await canAccessApplication(session, id);
  if (!access.application || !access.allowed) return NextResponse.json({ error: "This application is not assigned to you." }, { status: 403 });
  const application = await prisma.application.findUnique({ where: { id }, include: { student: { select: { userId: true, state: true } }, assignments: { where: { officerId: session.id, status: AssignmentStatus.ACTIVE }, select: { id: true } } } });
  if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  const now = new Date();
  const action = parsed.data.action;
  const activeAssignment = application.assignments[0];
  const notifyStudent = (title: string, body: string) => prisma.notification.create({ data: { recipientId: application.student.userId, applicationId: id, title, body, status: "SENT", sentAt: now } });

  if (action === "VERIFY" || action === "MANUAL_OVERRIDE") {
    const nextStatus = ApplicationStatus.UNDER_VERIFICATION;
    await prisma.$transaction([
      prisma.application.update({ where: { id }, data: { status: nextStatus, currentStage: AssignmentStage.DOCUMENT_VERIFICATION } }),
      prisma.applicationStatusHistory.create({ data: { applicationId: id, fromStatus: application.status, toStatus: nextStatus, changedById: session.id, reason: action === "MANUAL_OVERRIDE" ? parsed.data.reason : "Officer started document verification." } }),
      prisma.auditLog.create({ data: { actorId: session.id, applicationId: id, entityType: "Application", entityId: id, action: action === "MANUAL_OVERRIDE" ? "APPLICATION.MANUAL_OVERRIDE" : "APPLICATION.VERIFICATION_STARTED", before: { status: application.status }, after: { status: nextStatus }, metadata: { reason: parsed.data.reason ?? null } } }),
    ]);
    return NextResponse.json({ message: action === "MANUAL_OVERRIDE" ? "Manual override recorded with its reason." : "Verification started. Review documents before making a recommendation." });
  }

  if (action === "RAISE_DEFICIENCY") {
    await prisma.$transaction([
      prisma.deficiencyRequest.create({ data: { applicationId: id, createdById: session.id, title: parsed.data.deficiencyTitle!, message: parsed.data.deficiencyMessage!, status: DeficiencyStatus.OPEN, dueAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000) } }),
      prisma.application.update({ where: { id }, data: { status: ApplicationStatus.DEFICIENCY_RAISED, currentStage: AssignmentStage.DOCUMENT_VERIFICATION } }),
      prisma.applicationStatusHistory.create({ data: { applicationId: id, fromStatus: application.status, toStatus: ApplicationStatus.DEFICIENCY_RAISED, changedById: session.id, reason: "Officer requested clarification or an updated document." } }),
      notifyStudent("Action needed on your application", parsed.data.deficiencyMessage!),
      prisma.auditLog.create({ data: { actorId: session.id, applicationId: id, entityType: "DeficiencyRequest", entityId: id, action: "DEFICIENCY.RAISED", before: { status: application.status }, after: { status: ApplicationStatus.DEFICIENCY_RAISED }, metadata: { title: parsed.data.deficiencyTitle, message: parsed.data.deficiencyMessage } } }),
    ]);
    return NextResponse.json({ message: "A student-friendly deficiency request was created." });
  }

  if (action === "ESCALATE") {
    const exception = await prisma.assignmentException.create({ data: { applicationId: id, assignmentId: activeAssignment?.id, type: AssignmentExceptionType.ESCALATION, stage: application.currentStage ?? AssignmentStage.DOCUMENT_VERIFICATION, reason: parsed.data.reason! } });
    await prisma.auditLog.create({ data: { actorId: session.id, applicationId: id, entityType: "AssignmentException", entityId: exception.id, action: "APPLICATION.ESCALATED", metadata: { reason: parsed.data.reason } } });
    const supervisors = await prisma.user.findMany({ where: { role: Role.SUPERVISOR, state: application.student.state, isActive: true }, select: { id: true } });
    if (supervisors.length) await prisma.notification.createMany({ data: supervisors.map((supervisor) => ({ recipientId: supervisor.id, applicationId: id, title: "Officer escalation needs review", body: `${application.applicationNumber} was escalated: ${parsed.data.reason}`, status: "SENT", sentAt: now })) });
    return NextResponse.json({ message: "The case was escalated to the authorised supervisor queue." });
  }

  const recommendation = action === "RECOMMEND_APPROVAL" ? "APPROVAL" : "REJECTION";
  await prisma.$transaction([
    prisma.application.update({ where: { id }, data: { status: ApplicationStatus.RECOMMENDED, currentStage: AssignmentStage.SENIOR_REVIEW } }),
    prisma.applicationStatusHistory.create({ data: { applicationId: id, fromStatus: application.status, toStatus: ApplicationStatus.RECOMMENDED, changedById: session.id, reason: `Officer recommendation: ${recommendation.toLowerCase()}.` } }),
    ...(activeAssignment ? [prisma.officerAssignment.update({ where: { id: activeAssignment.id }, data: { status: AssignmentStatus.COMPLETED, completedAt: now } })] : []),
    prisma.auditLog.create({ data: { actorId: session.id, applicationId: id, entityType: "Application", entityId: id, action: `APPLICATION.RECOMMEND_${recommendation}`, before: { status: application.status }, after: { status: ApplicationStatus.RECOMMENDED }, metadata: { reason: parsed.data.reason ?? null, finalDecision: "SUPERVISOR_OR_COMMITTEE_REQUIRED" } } }),
  ]);
  return NextResponse.json({ message: `Recommendation for ${recommendation.toLowerCase()} was sent for senior review. It is not a final decision.` });
}
