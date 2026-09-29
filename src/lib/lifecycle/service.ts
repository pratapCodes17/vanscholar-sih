import { ApplicationStatus, AssignmentStage, PaymentStatus, Prisma, ProgressReportStatus, Role, SelectionOutcome } from "@/generated/prisma/client";
import { localDemoPaymentProvider } from "../payments/adapters/local-demo-payment";
import { prisma } from "../db";

type Actor = { id: string; role: Role };
type FinalOutcome = "SELECTED" | "WAITLISTED" | "REJECTED";

function assertRole(actor: Actor, role: Role, message: string) { if (actor.role !== role) throw new Error(message); }
function json(value: Record<string, unknown>): Prisma.InputJsonValue { return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue; }
async function selectionApplication(applicationId: string) {
  const application = await prisma.application.findUnique({ where: { id: applicationId }, include: { student: { select: { userId: true, state: true } }, schemeVersion: { include: { selectionFields: { orderBy: { displayOrder: "asc" } } } } } });
  if (!application || application.archivedAt) throw new Error("Application not found.");
  return application;
}
async function assertSupervisorForApplication(actor: Actor, applicationId: string) {
  assertRole(actor, Role.SUPERVISOR, "Only an authorised supervisor or selection committee member can take this action.");
  const application = await selectionApplication(applicationId);
  const supervisor = await prisma.user.findUnique({ where: { id: actor.id }, select: { state: true, isActive: true } });
  if (!supervisor?.isActive || !supervisor.state || supervisor.state !== application.student.state) throw new Error("You are not authorised for this regional case.");
  return application;
}
function selectionDataIsComplete(fields: Array<{ fieldKey: string; isRequired: boolean }>, data: Record<string, unknown>) {
  const missing = fields.filter((field) => field.isRequired && (data[field.fieldKey] === undefined || data[field.fieldKey] === null || data[field.fieldKey] === "")).map((field) => field.fieldKey);
  if (missing.length) throw new Error(`Complete required committee field(s): ${missing.join(", ")}.`);
}

export async function putApplicationUnderSelectionReview(actor: Actor, applicationId: string, note: string) {
  const application = await assertSupervisorForApplication(actor, applicationId);
  if (!([ApplicationStatus.RECOMMENDED, ApplicationStatus.UNDER_REVIEW] as ApplicationStatus[]).includes(application.status)) throw new Error("Only an officer-recommended application can enter selection review.");
  const now = new Date();
  await prisma.$transaction([
    prisma.application.update({ where: { id: applicationId }, data: { status: ApplicationStatus.UNDER_REVIEW, currentStage: AssignmentStage.SELECTION_REVIEW } }),
    prisma.applicationStatusHistory.create({ data: { applicationId, fromStatus: application.status, toStatus: ApplicationStatus.UNDER_REVIEW, changedById: actor.id, reason: note } }),
    prisma.notification.create({ data: { recipientId: application.student.userId, applicationId, title: "Your application is under committee review", body: "Your application has moved to the selection committee review stage. This is not a final outcome.", status: "SENT", sentAt: now } }),
    prisma.auditLog.create({ data: { actorId: actor.id, applicationId, entityType: "Application", entityId: applicationId, action: "SELECTION.UNDER_REVIEW", before: { status: application.status }, after: { status: ApplicationStatus.UNDER_REVIEW }, metadata: { note } } }),
  ]);
}

export async function recordSelectionDecision(input: { actor: Actor; applicationId: string; outcome: FinalOutcome; meritRank?: number | null; score?: number | null; notes: string; selectionData: Record<string, unknown> }) {
  const application = await assertSupervisorForApplication(input.actor, input.applicationId);
  if (!([ApplicationStatus.RECOMMENDED, ApplicationStatus.UNDER_REVIEW] as ApplicationStatus[]).includes(application.status)) throw new Error("Only an officer-recommended or under-review application can receive a committee decision.");
  if (input.outcome === "REJECTED" && input.notes.trim().length < 10) throw new Error("Record a clear reason for a rejected decision.");
  selectionDataIsComplete(application.schemeVersion.selectionFields, input.selectionData);
  const next = input.outcome === "SELECTED" ? ApplicationStatus.SELECTED : input.outcome === "WAITLISTED" ? ApplicationStatus.WAITLISTED : ApplicationStatus.REJECTED;
  const now = new Date();
  const decision = await prisma.$transaction(async (tx) => {
    const created = await tx.selectionDecision.create({ data: { applicationId: input.applicationId, decidedById: input.actor.id, outcome: input.outcome as SelectionOutcome, meritRank: input.meritRank ?? null, score: input.score ?? null, notes: input.notes.trim(), selectionData: json(input.selectionData) } });
    await tx.application.update({ where: { id: input.applicationId }, data: { status: next, currentStage: AssignmentStage.SELECTION_REVIEW } });
    await tx.applicationStatusHistory.create({ data: { applicationId: input.applicationId, fromStatus: application.status, toStatus: next, changedById: input.actor.id, reason: `Selection committee outcome: ${input.outcome.toLowerCase()}.`, metadata: { meritRank: input.meritRank ?? null, score: input.score ?? null } } });
    await tx.notification.create({ data: { recipientId: application.student.userId, applicationId: input.applicationId, title: `Selection outcome: ${input.outcome.toLowerCase()}`, body: input.outcome === "SELECTED" ? "Congratulations. Your application was selected. Payment processing, if enabled, will be communicated separately." : input.outcome === "WAITLISTED" ? "Your application is waitlisted. We will notify you if a place becomes available." : "Your application was not selected in this cycle. You may use the support centre if you need clarification.", status: "SENT", sentAt: now } });
    await tx.auditLog.create({ data: { actorId: input.actor.id, applicationId: input.applicationId, entityType: "SelectionDecision", entityId: created.id, action: `SELECTION.${input.outcome}`, before: { status: application.status }, after: { status: next, outcome: input.outcome }, metadata: json({ notes: input.notes, selectionData: input.selectionData }) } });
    return created;
  });
  return decision;
}

export async function createDemoPayment(input: { actor: Actor; applicationId: string; installment: number; amount: number; currency?: string }) {
  const application = await assertSupervisorForApplication(input.actor, input.applicationId);
  if (!([ApplicationStatus.SELECTED, ApplicationStatus.ACTIVE_FELLOWSHIP] as ApplicationStatus[]).includes(application.status)) throw new Error("Payments can be initiated only for a selected or active fellowship application.");
  const provider = localDemoPaymentProvider.initiate({ applicationNumber: application.applicationNumber, installment: input.installment }); const now = new Date();
  return prisma.$transaction(async (tx) => {
    const payment = await tx.paymentRecord.create({ data: { applicationId: input.applicationId, installment: input.installment, amount: input.amount, currency: input.currency ?? "INR", providerRef: provider.providerRef, status: PaymentStatus.INITIATED } });
    if (application.status === ApplicationStatus.SELECTED) {
      await tx.application.update({ where: { id: input.applicationId }, data: { status: ApplicationStatus.PAYMENT_PROCESSING } });
      await tx.applicationStatusHistory.create({ data: { applicationId: input.applicationId, fromStatus: application.status, toStatus: ApplicationStatus.PAYMENT_PROCESSING, changedById: input.actor.id, reason: "A local/demo payment record was initiated." } });
    }
    await tx.notification.create({ data: { recipientId: application.student.userId, applicationId: input.applicationId, title: "Payment record initiated", body: "A payment record has been initiated in the local demo environment. No live government or DBT payment integration is enabled.", status: "SENT", sentAt: now } });
    await tx.auditLog.create({ data: { actorId: input.actor.id, applicationId: input.applicationId, entityType: "PaymentRecord", entityId: payment.id, action: "PAYMENT.INITIATED", after: { status: payment.status, provider: localDemoPaymentProvider.id, liveIntegration: false }, metadata: { installment: input.installment, amount: input.amount } } });
    return payment;
  });
}

export async function updateDemoPayment(input: { actor: Actor; paymentId: string; status: PaymentStatus; failureReason?: string }) {
  assertRole(input.actor, Role.SUPERVISOR, "Only an authorised supervisor can update payment records.");
  const payment = await prisma.paymentRecord.findUnique({ where: { id: input.paymentId }, include: { application: { include: { student: { select: { userId: true, state: true } } } } } });
  if (!payment) throw new Error("Payment record not found.");
  const supervisor = await prisma.user.findUnique({ where: { id: input.actor.id }, select: { state: true } }); if (!supervisor?.state || supervisor.state !== payment.application.student.state) throw new Error("You are not authorised for this regional payment record.");
  const allowedTransitions: Record<PaymentStatus, PaymentStatus[]> = { INITIATED: [PaymentStatus.PROCESSING, PaymentStatus.ON_HOLD, PaymentStatus.FAILED], PROCESSING: [PaymentStatus.PAID, PaymentStatus.ON_HOLD, PaymentStatus.FAILED], ON_HOLD: [PaymentStatus.PROCESSING, PaymentStatus.FAILED], PAID: [], FAILED: [] };
  if (payment.status !== input.status && !allowedTransitions[payment.status].includes(input.status)) throw new Error(`A ${payment.status.toLowerCase().replaceAll("_", " ")} demo payment cannot move to ${input.status.toLowerCase().replaceAll("_", " ")}.`);
  if (input.status === PaymentStatus.FAILED && !input.failureReason?.trim()) throw new Error("Record a reason when a demo payment is marked failed.");
  const now = new Date(); const nextApplicationStatus = input.status === PaymentStatus.PAID ? ApplicationStatus.ACTIVE_FELLOWSHIP : input.status === PaymentStatus.PROCESSING ? ApplicationStatus.PAYMENT_PROCESSING : null;
  return prisma.$transaction(async (tx) => {
    const updated = await tx.paymentRecord.update({ where: { id: input.paymentId }, data: { status: input.status, paidAt: input.status === PaymentStatus.PAID ? now : null, failureReason: input.status === PaymentStatus.FAILED ? input.failureReason!.trim() : null } });
    if (nextApplicationStatus && payment.application.status !== nextApplicationStatus) {
      await tx.application.update({ where: { id: payment.applicationId }, data: { status: nextApplicationStatus } });
      await tx.applicationStatusHistory.create({ data: { applicationId: payment.applicationId, fromStatus: payment.application.status, toStatus: nextApplicationStatus, changedById: input.actor.id, reason: `Local/demo payment status changed to ${input.status.toLowerCase()}.` } });
    }
    await tx.notification.create({ data: { recipientId: payment.application.student.userId, applicationId: payment.applicationId, title: `Payment update: ${input.status.replaceAll("_", " ").toLowerCase()}`, body: "This is a local/demo payment status update. It does not confirm a live government or DBT transfer.", status: "SENT", sentAt: now } });
    await tx.auditLog.create({ data: { actorId: input.actor.id, applicationId: payment.applicationId, entityType: "PaymentRecord", entityId: payment.id, action: `PAYMENT.${input.status}`, before: { status: payment.status }, after: { status: input.status }, metadata: { provider: localDemoPaymentProvider.id, liveIntegration: false, failureReason: input.failureReason ?? null } } });
    return updated;
  });
}

export async function submitProgressReport(input: { actor: Actor; applicationId: string; academicYear: string; reportData: Record<string, unknown> }) {
  assertRole(input.actor, Role.STUDENT, "Only the student can submit a progress report.");
  const application = await prisma.application.findFirst({ where: { id: input.applicationId, archivedAt: null, student: { userId: input.actor.id } }, include: { student: { select: { userId: true, state: true } } } });
  if (!application) throw new Error("You can submit a report only for your own application.");
  if (!([ApplicationStatus.ACTIVE_FELLOWSHIP, ApplicationStatus.RENEWAL_DUE] as ApplicationStatus[]).includes(application.status)) throw new Error("Progress reports are available only during an active fellowship or renewal period.");
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const report = await tx.renewalProgressReport.upsert({ where: { applicationId_academicYear: { applicationId: input.applicationId, academicYear: input.academicYear } }, create: { applicationId: input.applicationId, academicYear: input.academicYear, reportData: json(input.reportData), status: ProgressReportStatus.SUBMITTED, submittedAt: now }, update: { reportData: json(input.reportData), status: ProgressReportStatus.SUBMITTED, submittedAt: now, reviewedById: null, reviewedAt: null, reviewerNotes: null } });
    const reviewers = await tx.user.findMany({ where: { role: Role.VERIFICATION_OFFICER, assignments: { some: { applicationId: input.applicationId } } }, select: { id: true } });
    const supervisors = reviewers.length ? [] : await tx.user.findMany({ where: { role: Role.SUPERVISOR, state: application.student.state, isActive: true }, select: { id: true } });
    const recipients = [...reviewers, ...supervisors]; if (recipients.length) await tx.notification.createMany({ data: recipients.map((recipient) => ({ recipientId: recipient.id, applicationId: input.applicationId, title: "Progress report submitted", body: `${application.applicationNumber} has a progress report ready for review.`, status: "SENT", sentAt: now })) });
    await tx.auditLog.create({ data: { actorId: input.actor.id, applicationId: input.applicationId, entityType: "RenewalProgressReport", entityId: report.id, action: "RENEWAL_REPORT.SUBMITTED", after: { academicYear: input.academicYear, status: report.status }, metadata: json({ reportData: input.reportData }) } });
    return report;
  });
}

export async function reviewProgressReport(input: { actor: Actor; reportId: string; status: "APPROVED" | "CHANGES_REQUESTED" | "REJECTED"; notes: string }) {
  assertRole(input.actor, Role.VERIFICATION_OFFICER, "Only an authorised verification officer can review a progress report.");
  const report = await prisma.renewalProgressReport.findUnique({ where: { id: input.reportId }, include: { application: { include: { student: { select: { userId: true } }, assignments: { where: { officerId: input.actor.id } } } } } });
  if (!report || !report.application.assignments.length) throw new Error("This progress report is not assigned to you.");
  if (report.status !== ProgressReportStatus.SUBMITTED) throw new Error("Only a submitted progress report can be reviewed.");
  const next = input.status as ProgressReportStatus; const now = new Date();
  return prisma.$transaction(async (tx) => {
    const updated = await tx.renewalProgressReport.update({ where: { id: report.id }, data: { status: next, reviewedById: input.actor.id, reviewedAt: now, reviewerNotes: input.notes.trim() } });
    if (next !== ProgressReportStatus.APPROVED) {
      await tx.application.update({ where: { id: report.applicationId }, data: { status: ApplicationStatus.RENEWAL_DUE, currentStage: AssignmentStage.RENEWAL_REVIEW } });
      await tx.applicationStatusHistory.create({ data: { applicationId: report.applicationId, fromStatus: report.application.status, toStatus: ApplicationStatus.RENEWAL_DUE, changedById: input.actor.id, reason: `Renewal report ${next.toLowerCase().replaceAll("_", " ")}.` } });
    }
    await tx.notification.create({ data: { recipientId: report.application.student.userId, applicationId: report.applicationId, title: `Progress report ${next.toLowerCase().replaceAll("_", " ")}`, body: input.notes.trim(), status: "SENT", sentAt: now } });
    await tx.auditLog.create({ data: { actorId: input.actor.id, applicationId: report.applicationId, entityType: "RenewalProgressReport", entityId: report.id, action: `RENEWAL_REPORT.${next}`, before: { status: report.status }, after: { status: next }, metadata: { notes: input.notes } } });
    return updated;
  });
}

export async function sendRenewalReminder(actor: Actor, applicationId: string, academicYear: string) {
  const application = await assertSupervisorForApplication(actor, applicationId);
  if (application.status !== ApplicationStatus.ACTIVE_FELLOWSHIP) throw new Error("Renewal reminders can be sent only for active fellowships.");
  const now = new Date();
  await prisma.$transaction([
    prisma.application.update({ where: { id: applicationId }, data: { status: ApplicationStatus.RENEWAL_DUE, currentStage: AssignmentStage.RENEWAL_REVIEW } }),
    prisma.applicationStatusHistory.create({ data: { applicationId, fromStatus: application.status, toStatus: ApplicationStatus.RENEWAL_DUE, changedById: actor.id, reason: `Progress report requested for ${academicYear}.` } }),
    prisma.notification.create({ data: { recipientId: application.student.userId, applicationId, title: "Renewal progress report due", body: `Please submit your ${academicYear} progress report for officer review.`, status: "SENT", sentAt: now } }),
    prisma.auditLog.create({ data: { actorId: actor.id, applicationId, entityType: "Application", entityId: applicationId, action: "RENEWAL.REMINDER_SENT", metadata: { academicYear } } }),
  ]);
}

export async function decideRenewal(input: { actor: Actor; applicationId: string; approve: boolean; reason: string }) {
  const application = await assertSupervisorForApplication(input.actor, input.applicationId);
  if (application.status !== ApplicationStatus.RENEWAL_DUE) throw new Error("This application is not awaiting a renewal decision.");
  const latest = await prisma.renewalProgressReport.findFirst({ where: { applicationId: input.applicationId }, orderBy: { submittedAt: "desc" } });
  if (input.approve && latest?.status !== ProgressReportStatus.APPROVED) throw new Error("An officer-approved progress report is required before renewal can be approved.");
  const next = input.approve ? ApplicationStatus.ACTIVE_FELLOWSHIP : ApplicationStatus.CLOSED; const now = new Date();
  await prisma.$transaction([
    prisma.application.update({ where: { id: input.applicationId }, data: { status: next } }),
    prisma.applicationStatusHistory.create({ data: { applicationId: input.applicationId, fromStatus: application.status, toStatus: next, changedById: input.actor.id, reason: input.reason } }),
    prisma.notification.create({ data: { recipientId: application.student.userId, applicationId: input.applicationId, title: input.approve ? "Renewal approved" : "Renewal closed", body: input.reason, status: "SENT", sentAt: now } }),
    prisma.auditLog.create({ data: { actorId: input.actor.id, applicationId: input.applicationId, entityType: "Application", entityId: input.applicationId, action: input.approve ? "RENEWAL.APPROVED" : "RENEWAL.CLOSED", before: { status: application.status }, after: { status: next }, metadata: { reason: input.reason, reportId: latest?.id ?? null } } }),
  ]);
}

export async function updateGrievance(input: { actor: Actor; ticketId: string; action: "START_REVIEW" | "RESPOND" | "RESOLVE" | "ESCALATE"; response?: string }) {
  assertRole(input.actor, Role.SUPERVISOR, "Only an authorised supervisor can manage grievance tickets.");
  const ticket = await prisma.grievanceTicket.findUnique({ where: { id: input.ticketId }, include: { application: { include: { student: { select: { userId: true, state: true } } } } } });
  if (!ticket) throw new Error("Grievance ticket not found."); const supervisor = await prisma.user.findUnique({ where: { id: input.actor.id }, select: { state: true } }); if (!supervisor?.state || supervisor.state !== ticket.application.student.state) throw new Error("You are not authorised for this regional grievance.");
  if (["RESPOND", "RESOLVE", "ESCALATE"].includes(input.action) && !input.response?.trim()) throw new Error("Record a clear response or escalation reason.");
  const status = input.action === "START_REVIEW" || input.action === "ESCALATE" ? "IN_REVIEW" : input.action === "RESPOND" ? "RESPONDED" : "RESOLVED"; const now = new Date();
  return prisma.$transaction(async (tx) => {
    const updated = await tx.grievanceTicket.update({ where: { id: ticket.id }, data: { assignedToId: input.actor.id, status, priority: input.action === "ESCALATE" ? 1 : ticket.priority, response: input.response?.trim() ?? ticket.response, respondedAt: ["RESPOND", "RESOLVE"].includes(input.action) ? now : ticket.respondedAt, resolvedAt: input.action === "RESOLVE" ? now : null } });
    await tx.notification.create({ data: { recipientId: ticket.application.student.userId, applicationId: ticket.applicationId, title: input.action === "ESCALATE" ? "Your grievance was escalated" : "Your grievance has an update", body: input.response?.trim() ?? "Your grievance is being reviewed.", status: "SENT", sentAt: now } });
    await tx.auditLog.create({ data: { actorId: input.actor.id, applicationId: ticket.applicationId, entityType: "GrievanceTicket", entityId: ticket.id, action: `GRIEVANCE.${input.action}`, before: { status: ticket.status, priority: ticket.priority }, after: { status, priority: updated.priority }, metadata: { response: input.response?.trim() ?? null } } });
    return updated;
  });
}
