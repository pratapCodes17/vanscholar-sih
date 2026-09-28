import { ApplicationStatus, Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createSubmittedApplicationPolicy } from "@/lib/domain/policy-version";
import { assignApplication } from "@/lib/assignment/engine";
import { getStudentApiSession } from "@/lib/student/access";

function completedForm(formData: unknown) {
  if (!formData || typeof formData !== "object" || Array.isArray(formData)) return false;
  const form = formData as Record<string, unknown>;
  return typeof form.programme === "string" && form.programme.trim().length > 1
    && typeof form.studyLevel === "string" && form.studyLevel.trim().length > 1
    && typeof form.purpose === "string" && form.purpose.trim().length > 9
    && typeof form.institutionName === "string" && form.institutionName.trim().length > 1
    && form.consent === true;
}

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getStudentApiSession();
  if (!session) return NextResponse.json({ error: "Sign in as a student to submit this application." }, { status: 401 });
  const { id } = await params;
  const application = await prisma.application.findFirst({
    where: { id, archivedAt: null, student: { userId: session.id } },
    include: { schemeVersion: { include: { eligibilityRules: true, requiredDocuments: true } }, uploadedDocuments: { where: { archivedAt: null } }, scheme: { select: { id: true } } },
  });
  if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  if (application.status !== ApplicationStatus.DRAFT) return NextResponse.json({ error: "Only a draft application can be submitted." }, { status: 409 });
  if (!completedForm(application.formData)) return NextResponse.json({ error: "Complete the programme details and confirmation before submitting." }, { status: 422 });

  const allowedStatuses = new Set(["UPLOADED", "PROCESSING", "VERIFIED"]);
  const missingDocuments = application.schemeVersion.requiredDocuments
    .filter((required) => required.isMandatory)
    .filter((required) => !application.uploadedDocuments.some((document) => document.requiredDocumentId === required.id && allowedStatuses.has(document.status)));
  if (missingDocuments.length > 0) {
    return NextResponse.json({ error: "Upload every required document before submitting.", missingDocumentCodes: missingDocuments.map((document) => document.code) }, { status: 422 });
  }

  const policy = createSubmittedApplicationPolicy({
    id: application.schemeVersion.id,
    schemeId: application.scheme.id,
    version: application.schemeVersion.version,
    rules: application.schemeVersion.eligibilityRules.map((rule) => ({ ruleKey: rule.ruleKey, value: rule.value })),
    requiredDocuments: application.schemeVersion.requiredDocuments.map((document) => ({ code: document.code, isMandatory: document.isMandatory })),
  });
  const now = new Date();
  await prisma.$transaction([
    prisma.application.update({ where: { id }, data: { status: ApplicationStatus.SUBMITTED, submittedAt: now, submittedPolicySnapshot: policy.submittedPolicySnapshot as Prisma.InputJsonValue, schemeVersionId: policy.schemeVersionId } }),
    prisma.applicationStatusHistory.create({ data: { applicationId: id, fromStatus: ApplicationStatus.DRAFT, toStatus: ApplicationStatus.SUBMITTED, changedById: session.id, reason: "Student submitted the completed application." } }),
    prisma.notification.create({ data: { recipientId: session.id, applicationId: id, title: "Application submitted", body: "Your application is now waiting for authorised officer verification.", status: "SENT", sentAt: now } }),
    prisma.auditLog.create({ data: { actorId: session.id, applicationId: id, entityType: "Application", entityId: id, action: "APPLICATION.SUBMITTED", before: { status: ApplicationStatus.DRAFT }, after: { status: ApplicationStatus.SUBMITTED, schemeVersionId: policy.schemeVersionId }, metadata: { finalDecision: "OFFICER_REQUIRED" } } }),
  ]);
  const assignment = await assignApplication(id);
  return NextResponse.json({ message: assignment.outcome === "ASSIGNED" ? "Your application was submitted and routed to an authorised verification officer." : "Your application was submitted. A supervisor has been notified because no eligible officer is currently available.", assignmentOutcome: assignment.outcome });
}
