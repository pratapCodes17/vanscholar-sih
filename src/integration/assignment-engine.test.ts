import { loadEnvConfig } from "@next/env";
import { ApplicationStatus, AssignmentExceptionType, AssignmentStage, AssignmentStatus, Role, SchemeVersionStatus } from "@prisma/client";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { assignApplication, reassignApplication, scanOverdueAssignments } from "../lib/assignment/engine";
import { createPrismaClient } from "../lib/db";

loadEnvConfig(process.cwd());
const prisma = createPrismaClient();
let runKey = "";
let temporaryUserIds: string[] = [];
let temporaryApplicationIds: string[] = [];

async function createApplication(studentId: string, schemeId: string, schemeVersionId: string, suffix: string) {
  const application = await prisma.application.create({ data: { applicationNumber: `VS-ROUTING-${runKey}-${suffix}`, studentId, schemeId, schemeVersionId, status: ApplicationStatus.SUBMITTED, currentStage: AssignmentStage.DOCUMENT_VERIFICATION, submittedAt: new Date(), formData: { programme: "Routing test programme" } } });
  temporaryApplicationIds.push(application.id);
  return application;
}

afterEach(async () => {
  if (temporaryApplicationIds.length) await prisma.application.deleteMany({ where: { id: { in: temporaryApplicationIds } } });
  if (temporaryUserIds.length) {
    await prisma.notification.deleteMany({ where: { recipientId: { in: temporaryUserIds } } });
    await prisma.officerAvailability.deleteMany({ where: { officerId: { in: temporaryUserIds } } });
    await prisma.studentProfile.deleteMany({ where: { userId: { in: temporaryUserIds } } });
    await prisma.user.deleteMany({ where: { id: { in: temporaryUserIds } } });
  }
  temporaryUserIds = [];
  temporaryApplicationIds = [];
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("automatic assignment engine", () => {
  it("routes to the correct scheme and region officer with the lowest workload while excluding unavailable and conflicted officers", async () => {
    runKey = `${Date.now()}`;
    const version = await prisma.schemeVersion.findFirstOrThrow({ where: { scheme: { code: "NFST" }, status: SchemeVersionStatus.PUBLISHED } });
    const studentUser = await prisma.user.create({ data: { email: `routing.student.${runKey}@demo.local`, passwordHash: "test", role: Role.STUDENT, firstName: "Routing", lastName: "Student", state: "Testland" } });
    temporaryUserIds.push(studentUser.id);
    const student = await prisma.studentProfile.create({ data: { userId: studentUser.id, state: "Testland", district: "North" } });
    const makeOfficer = async (name: string) => {
      const officer = await prisma.user.create({ data: { email: `routing.${name}.${runKey}@demo.local`, passwordHash: "test", role: Role.VERIFICATION_OFFICER, firstName: name, lastName: "Officer", state: "Testland" } }); temporaryUserIds.push(officer.id); return officer;
    };
    const [higherWorkload, lowestWorkload, unavailable, conflicted, wrongScheme] = await Promise.all([makeOfficer("Higher"), makeOfficer("Lowest"), makeOfficer("Unavailable"), makeOfficer("Conflicted"), makeOfficer("WrongScheme")]);
    await prisma.officerAvailability.createMany({ data: [
      { officerId: higherWorkload.id, state: "Testland", district: "North", schemeCode: "NFST", stage: AssignmentStage.DOCUMENT_VERIFICATION, capacity: 5, isAvailable: true },
      { officerId: lowestWorkload.id, state: "Testland", district: "North", schemeCode: "NFST", stage: AssignmentStage.DOCUMENT_VERIFICATION, capacity: 5, isAvailable: true },
      { officerId: unavailable.id, state: "Testland", district: "North", schemeCode: "NFST", stage: AssignmentStage.DOCUMENT_VERIFICATION, capacity: 5, isAvailable: false },
      { officerId: conflicted.id, state: "Testland", district: "North", schemeCode: "NFST", stage: AssignmentStage.DOCUMENT_VERIFICATION, capacity: 5, isAvailable: true },
      { officerId: wrongScheme.id, state: "Testland", district: "North", schemeCode: "NOS_ST", stage: AssignmentStage.DOCUMENT_VERIFICATION, capacity: 5, isAvailable: true },
    ] });
    const prior = await createApplication(student.id, version.schemeId, version.id, "prior");
    await prisma.officerAssignment.create({ data: { applicationId: prior.id, officerId: higherWorkload.id, stage: AssignmentStage.DOCUMENT_VERIFICATION, status: AssignmentStatus.ACTIVE, dueAt: new Date(Date.now() + 86400000) } });
    const target = await createApplication(student.id, version.schemeId, version.id, "target");
    await prisma.conflictOfInterest.create({ data: { applicationId: target.id, officerId: conflicted.id, reason: "Known personal relationship for test coverage." } });

    const result = await assignApplication(target.id);
    const assignment = await prisma.officerAssignment.findFirstOrThrow({ where: { applicationId: target.id, status: AssignmentStatus.ACTIVE } });
    const audit = await prisma.auditLog.findFirstOrThrow({ where: { applicationId: target.id, action: "ASSIGNMENT.AUTO_ASSIGNED" } });
    const updated = await prisma.application.findUniqueOrThrow({ where: { id: target.id } });
    expect(result.outcome).toBe("ASSIGNED");
    expect(assignment.officerId).toBe(lowestWorkload.id);
    expect(updated.status).toBe(ApplicationStatus.ASSIGNED);
    expect(audit.metadata).toMatchObject({ schemeCode: "NFST", studentState: "Testland", workloadAtAssignment: 0 });
  });

  it("records supervisor reassignment reasons and escalates overdue cases without duplicates", async () => {
    runKey = `${Date.now()}`;
    const version = await prisma.schemeVersion.findFirstOrThrow({ where: { scheme: { code: "NFST" }, status: SchemeVersionStatus.PUBLISHED } });
    const [studentUser, supervisor, firstOfficer, secondOfficer] = await Promise.all([
      prisma.user.create({ data: { email: `reassign.student.${runKey}@demo.local`, passwordHash: "test", role: Role.STUDENT, firstName: "Reassign", lastName: "Student", state: "Testland" } }),
      prisma.user.create({ data: { email: `reassign.supervisor.${runKey}@demo.local`, passwordHash: "test", role: Role.SUPERVISOR, firstName: "Regional", lastName: "Supervisor", state: "Testland" } }),
      prisma.user.create({ data: { email: `reassign.first.${runKey}@demo.local`, passwordHash: "test", role: Role.VERIFICATION_OFFICER, firstName: "First", lastName: "Officer", state: "Testland" } }),
      prisma.user.create({ data: { email: `reassign.second.${runKey}@demo.local`, passwordHash: "test", role: Role.VERIFICATION_OFFICER, firstName: "Second", lastName: "Officer", state: "Testland" } }),
    ]);
    temporaryUserIds.push(studentUser.id, supervisor.id, firstOfficer.id, secondOfficer.id);
    const student = await prisma.studentProfile.create({ data: { userId: studentUser.id, state: "Testland", district: "North" } });
    await prisma.officerAvailability.createMany({ data: [
      { officerId: firstOfficer.id, state: "Testland", district: "North", schemeCode: "NFST", stage: AssignmentStage.DOCUMENT_VERIFICATION, capacity: 5 },
      { officerId: secondOfficer.id, state: "Testland", district: "North", schemeCode: "NFST", stage: AssignmentStage.DOCUMENT_VERIFICATION, capacity: 5 },
    ] });
    const application = await createApplication(student.id, version.schemeId, version.id, "reassign");
    const assignment = await prisma.officerAssignment.create({ data: { applicationId: application.id, officerId: firstOfficer.id, assignedById: supervisor.id, stage: AssignmentStage.DOCUMENT_VERIFICATION, status: AssignmentStatus.ACTIVE, dueAt: new Date(Date.now() - 3600000) } });
    const next = await reassignApplication({ applicationId: application.id, assignmentId: assignment.id, newOfficerId: secondOfficer.id, supervisorId: supervisor.id, reason: "Balance the regional queue after the officer reported a peak workload." });
    const oldAssignment = await prisma.officerAssignment.findUniqueOrThrow({ where: { id: assignment.id } });
    const audit = await prisma.auditLog.findFirstOrThrow({ where: { applicationId: application.id, action: "ASSIGNMENT.REASSIGNED" } });
    expect(oldAssignment.status).toBe(AssignmentStatus.REASSIGNED);
    expect(next.officerId).toBe(secondOfficer.id);
    expect(audit.metadata).toMatchObject({ reason: "Balance the regional queue after the officer reported a peak workload." });

    await prisma.officerAssignment.update({ where: { id: next.id }, data: { dueAt: new Date(Date.now() - 3600000) } });
    const firstScan = await scanOverdueAssignments(supervisor.id, "Testland");
    const secondScan = await scanOverdueAssignments(supervisor.id, "Testland");
    const exceptions = await prisma.assignmentException.findMany({ where: { applicationId: application.id, type: AssignmentExceptionType.SLA_OVERDUE } });
    expect(firstScan.createdCount).toBe(1);
    expect(secondScan.createdCount).toBe(0);
    expect(exceptions).toHaveLength(1);
  });
});
