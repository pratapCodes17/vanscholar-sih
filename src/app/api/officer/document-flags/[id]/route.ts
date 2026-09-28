import { ApplicationStatus, DeficiencyStatus, DocumentFlagStatus, Role, VerificationOutcome } from "@prisma/client";
import { z } from "zod";
import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { canAccessApplication } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { studentDeficiencyMessage } from "@/lib/document-processing/student-message";

const decisionSchema = z.object({ decision: z.enum(["ACCEPTED", "DISMISSED"]), reviewerNote: z.string().trim().max(2000).optional() });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Authentication is required." }, { status: 401 });
  if (session.role !== Role.VERIFICATION_OFFICER) return NextResponse.json({ error: "Only a verification officer can review an AI flag." }, { status: 403 });
  const parsed = decisionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose accept or dismiss before saving the review." }, { status: 400 });
  const { id } = await params;
  const flag = await prisma.documentReviewFlag.findUnique({ where: { id }, include: { application: { include: { student: true } } } });
  if (!flag) return NextResponse.json({ error: "Document flag not found." }, { status: 404 });
  const access = await canAccessApplication(session, flag.applicationId);
  if (!access.allowed) return NextResponse.json({ error: "This application is not assigned to you." }, { status: 403 });
  if (flag.status !== DocumentFlagStatus.PENDING) return NextResponse.json({ error: "This flag has already been reviewed." }, { status: 409 });

  const now = new Date();
  const accepted = parsed.data.decision === "ACCEPTED";
  const statusesThatCanReceiveDeficiency = new Set<ApplicationStatus>([ApplicationStatus.SUBMITTED, ApplicationStatus.ASSIGNED, ApplicationStatus.UNDER_VERIFICATION, ApplicationStatus.RESUBMITTED, ApplicationStatus.UNDER_REVIEW]);
  const language = flag.application.student.preferredLanguage === "hi" ? "hi" : "en";
  const plainLanguage = studentDeficiencyMessage(flag, language);
  await prisma.$transaction(async (transaction) => {
    await transaction.documentReviewFlag.update({ where: { id }, data: { status: accepted ? DocumentFlagStatus.ACCEPTED : DocumentFlagStatus.DISMISSED, reviewedById: session.id, reviewerNote: parsed.data.reviewerNote || null, reviewedAt: now } });
    if (flag.verificationResultId) await transaction.documentVerificationResult.update({ where: { id: flag.verificationResultId }, data: { verifierId: session.id, outcome: accepted ? VerificationOutcome.FLAGGED : VerificationOutcome.DISMISSED, reviewerNotes: parsed.data.reviewerNote || null, reviewedAt: now } });
    if (accepted) {
      await transaction.deficiencyRequest.create({ data: { applicationId: flag.applicationId, createdById: session.id, title: plainLanguage.title, message: plainLanguage.message, status: DeficiencyStatus.OPEN, dueAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000) } });
      if (statusesThatCanReceiveDeficiency.has(flag.application.status)) {
        await transaction.application.update({ where: { id: flag.applicationId }, data: { status: ApplicationStatus.DEFICIENCY_RAISED, currentStage: "DOCUMENT_VERIFICATION" } });
        await transaction.applicationStatusHistory.create({ data: { applicationId: flag.applicationId, fromStatus: flag.application.status, toStatus: ApplicationStatus.DEFICIENCY_RAISED, changedById: session.id, reason: "Verification officer accepted a document attention flag." } });
      }
      await transaction.notification.create({ data: { recipientId: flag.application.student.userId, applicationId: flag.applicationId, title: plainLanguage.title, body: plainLanguage.message, status: "SENT", sentAt: now, data: { source: "officer-reviewed-document-flag", flagId: flag.id } } });
    }
    await transaction.auditLog.create({ data: { actorId: session.id, applicationId: flag.applicationId, entityType: "DocumentReviewFlag", entityId: flag.id, action: accepted ? "DOCUMENT_FLAG.ACCEPTED" : "DOCUMENT_FLAG.DISMISSED", before: { status: flag.status }, after: { status: accepted ? DocumentFlagStatus.ACCEPTED : DocumentFlagStatus.DISMISSED }, metadata: { code: flag.code, field: flag.field, reviewerNote: parsed.data.reviewerNote || null } } });
  });
  return NextResponse.json({ message: accepted ? "The flag was accepted and a student-friendly request was created." : "The flag was dismissed. No student action was created." });
}
