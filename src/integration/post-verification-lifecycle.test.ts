import { loadEnvConfig } from "@next/env";
import { ApplicationStatus, AssignmentStage, AssignmentStatus, PaymentStatus, ProgressReportStatus, Role, SchemeVersionStatus } from "@prisma/client";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { createDemoPayment, decideRenewal, putApplicationUnderSelectionReview, recordSelectionDecision, reviewProgressReport, sendRenewalReminder, submitProgressReport, updateDemoPayment, updateGrievance } from "../lib/lifecycle/service";
import { createPrismaClient } from "../lib/db";

loadEnvConfig(process.cwd());
const prisma = createPrismaClient();
let runKey = "";
let userIds: string[] = [];
let applicationIds: string[] = [];

async function setup() {
  runKey = `${Date.now()}`;
  const [studentUser, supervisor, officer, version] = await Promise.all([
    prisma.user.create({ data: { email: `lifecycle.student.${runKey}@demo.local`, passwordHash: "test", role: Role.STUDENT, firstName: "Lifecycle", lastName: "Student", state: "Lifecycle State" } }),
    prisma.user.create({ data: { email: `lifecycle.supervisor.${runKey}@demo.local`, passwordHash: "test", role: Role.SUPERVISOR, firstName: "Lifecycle", lastName: "Supervisor", state: "Lifecycle State" } }),
    prisma.user.create({ data: { email: `lifecycle.officer.${runKey}@demo.local`, passwordHash: "test", role: Role.VERIFICATION_OFFICER, firstName: "Lifecycle", lastName: "Officer", state: "Lifecycle State" } }),
    prisma.schemeVersion.findFirstOrThrow({ where: { scheme: { code: "NFST" }, status: SchemeVersionStatus.PUBLISHED }, include: { selectionFields: { orderBy: { displayOrder: "asc" } } } }),
  ]);
  userIds = [studentUser.id, supervisor.id, officer.id];
  const student = await prisma.studentProfile.create({ data: { userId: studentUser.id, state: "Lifecycle State", district: "Testing" } });
  const selectionData = Object.fromEntries(version.selectionFields.map((field) => [field.fieldKey, field.type === "NUMBER" ? 82 : field.type === "BOOLEAN" ? true : field.type === "CHOICE" ? String(Array.isArray(field.options) ? field.options[0] : "Recommended") : "Committee evidence recorded"]));
  async function application(suffix: string, status: ApplicationStatus = ApplicationStatus.RECOMMENDED) {
    const created = await prisma.application.create({ data: { applicationNumber: `VS-LIFECYCLE-${runKey}-${suffix}`, studentId: student.id, schemeId: version.schemeId, schemeVersionId: version.id, status, currentStage: AssignmentStage.SELECTION_REVIEW, submittedAt: new Date(), formData: { programme: "PhD in Tribal Studies" }, eligibilitySnapshot: {}, submittedPolicySnapshot: { version: version.version }, assignments: { create: { officerId: officer.id, assignedById: supervisor.id, stage: AssignmentStage.RENEWAL_REVIEW, status: AssignmentStatus.ACTIVE } } } });
    applicationIds.push(created.id); return created;
  }
  return { studentUser, student, supervisor: { id: supervisor.id, role: supervisor.role }, officer: { id: officer.id, role: officer.role }, version, selectionData, application };
}

afterEach(async () => {
  if (applicationIds.length) await prisma.application.deleteMany({ where: { id: { in: applicationIds } } });
  if (userIds.length) {
    await prisma.notification.deleteMany({ where: { recipientId: { in: userIds } } });
    await prisma.studentProfile.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }
  applicationIds = []; userIds = [];
});

afterAll(async () => { await prisma.$disconnect(); });

describe.sequential("post-verification lifecycle", () => {
  it("moves an officer recommendation through review, selected, waitlisted, and rejected outcomes with audit history", async () => {
    const fixture = await setup(); const selected = await fixture.application("SELECTED");
    await putApplicationUnderSelectionReview(fixture.supervisor, selected.id, "Committee has received the officer recommendation.");
    await recordSelectionDecision({ actor: fixture.supervisor, applicationId: selected.id, outcome: "SELECTED", meritRank: 4, score: 88, notes: "Selected after documented committee review.", selectionData: fixture.selectionData });
    const [decision, selectedApplication, notification, audit] = await Promise.all([
      prisma.selectionDecision.findUniqueOrThrow({ where: { applicationId: selected.id } }),
      prisma.application.findUniqueOrThrow({ where: { id: selected.id } }),
      prisma.notification.findFirst({ where: { applicationId: selected.id, recipientId: fixture.studentUser.id, title: { contains: "Selection outcome" } } }),
      prisma.auditLog.findFirst({ where: { applicationId: selected.id, action: "SELECTION.SELECTED" } }),
    ]);
    expect(selectedApplication.status).toBe(ApplicationStatus.SELECTED); expect(decision.outcome).toBe("SELECTED"); expect(notification).toBeTruthy(); expect(audit?.actorId).toBe(fixture.supervisor.id);
    const waitlisted = await fixture.application("WAITLISTED"); const rejected = await fixture.application("REJECTED");
    await recordSelectionDecision({ actor: fixture.supervisor, applicationId: waitlisted.id, outcome: "WAITLISTED", notes: "Awaiting availability in the approved merit list.", selectionData: fixture.selectionData });
    await recordSelectionDecision({ actor: fixture.supervisor, applicationId: rejected.id, outcome: "REJECTED", notes: "The committee could not select this application in the current cycle.", selectionData: fixture.selectionData });
    expect((await prisma.application.findUniqueOrThrow({ where: { id: waitlisted.id } })).status).toBe(ApplicationStatus.WAITLISTED);
    expect((await prisma.application.findUniqueOrThrow({ where: { id: rejected.id } })).status).toBe(ApplicationStatus.REJECTED);
  });

  it("records guarded local-demo payment status updates and audit notifications", async () => {
    const fixture = await setup(); const selected = await fixture.application("PAYMENT");
    await recordSelectionDecision({ actor: fixture.supervisor, applicationId: selected.id, outcome: "SELECTED", notes: "Selected after documented committee review.", selectionData: fixture.selectionData });
    const payment = await createDemoPayment({ actor: fixture.supervisor, applicationId: selected.id, installment: 1, amount: 50000 });
    await updateDemoPayment({ actor: fixture.supervisor, paymentId: payment.id, status: PaymentStatus.PROCESSING });
    const paid = await updateDemoPayment({ actor: fixture.supervisor, paymentId: payment.id, status: PaymentStatus.PAID });
    expect(paid.status).toBe(PaymentStatus.PAID);
    expect((await prisma.application.findUniqueOrThrow({ where: { id: selected.id } })).status).toBe(ApplicationStatus.ACTIVE_FELLOWSHIP);
    await expect(updateDemoPayment({ actor: fixture.supervisor, paymentId: payment.id, status: PaymentStatus.FAILED, failureReason: "This transition must not be allowed." })).rejects.toThrow("cannot move");
    const held = await createDemoPayment({ actor: fixture.supervisor, applicationId: selected.id, installment: 2, amount: 50000 });
    await updateDemoPayment({ actor: fixture.supervisor, paymentId: held.id, status: PaymentStatus.ON_HOLD });
    const failed = await updateDemoPayment({ actor: fixture.supervisor, paymentId: held.id, status: PaymentStatus.FAILED, failureReason: "Demo account validation needs attention." });
    expect(failed.status).toBe(PaymentStatus.FAILED);
    expect(await prisma.auditLog.count({ where: { applicationId: selected.id, action: { startsWith: "PAYMENT." } } })).toBeGreaterThanOrEqual(5);
  });

  it("supports student progress reports, officer review, renewal, and grievance response/escalation", async () => {
    const fixture = await setup(); const active = await fixture.application("RENEWAL", ApplicationStatus.ACTIVE_FELLOWSHIP);
    await sendRenewalReminder(fixture.supervisor, active.id, "2026-27");
    const report = await submitProgressReport({ actor: { id: fixture.studentUser.id, role: Role.STUDENT }, applicationId: active.id, academicYear: "2026-27", reportData: { summary: "Completed research milestones and submitted institutional progress evidence.", achievements: "Fieldwork and proposal review complete.", institutionConfirmation: true } });
    const reviewed = await reviewProgressReport({ actor: fixture.officer, reportId: report.id, status: "APPROVED", notes: "The submitted milestones and institutional confirmation are satisfactory." });
    expect(reviewed.status).toBe(ProgressReportStatus.APPROVED);
    await decideRenewal({ actor: fixture.supervisor, applicationId: active.id, approve: true, reason: "Officer-approved report supports renewal for the next academic year." });
    expect((await prisma.application.findUniqueOrThrow({ where: { id: active.id } })).status).toBe(ApplicationStatus.ACTIVE_FELLOWSHIP);
    const ticket = await prisma.grievanceTicket.create({ data: { applicationId: active.id, subject: "Clarification needed about renewal documents", description: "Please clarify the evidence required for next year’s renewal submission.", priority: 3 } });
    await updateGrievance({ actor: fixture.supervisor, ticketId: ticket.id, action: "START_REVIEW" });
    await updateGrievance({ actor: fixture.supervisor, ticketId: ticket.id, action: "RESPOND", response: "Please submit your academic progress report and institutional confirmation through the renewal page." });
    await updateGrievance({ actor: fixture.supervisor, ticketId: ticket.id, action: "ESCALATE", response: "Escalated for a written programme-specific clarification." });
    const updatedTicket = await prisma.grievanceTicket.findUniqueOrThrow({ where: { id: ticket.id } });
    expect(updatedTicket.status).toBe("IN_REVIEW"); expect(updatedTicket.priority).toBe(1); expect(updatedTicket.response).toContain("Escalated");
    expect(await prisma.auditLog.count({ where: { applicationId: active.id, action: { startsWith: "GRIEVANCE." } } })).toBeGreaterThanOrEqual(3);
  });
});
