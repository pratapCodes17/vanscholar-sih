import {
  ApplicationStatus,
  AssignmentExceptionStatus,
  AssignmentExceptionType,
  AssignmentStage,
  AssignmentStatus,
  Prisma,
  Role,
} from "@/generated/prisma/client";
import { prisma } from "../db";

export type AssignmentCandidate = {
  officerId: string;
  capacity: number;
  workload: number;
  isAvailable: boolean;
  onLeave: boolean;
  hasConflict: boolean;
  schemeMatches: boolean;
  regionMatches: boolean;
  stageMatches: boolean;
};

export function selectLowestWorkloadCandidate(candidates: AssignmentCandidate[]) {
  return candidates
    .filter((candidate) => candidate.isAvailable && !candidate.onLeave && !candidate.hasConflict && candidate.schemeMatches && candidate.regionMatches && candidate.stageMatches && candidate.workload < candidate.capacity)
    .sort((left, right) => left.workload - right.workload || left.officerId.localeCompare(right.officerId))[0] ?? null;
}

function dueAtForStage(stage: AssignmentStage, now: Date) {
  const hours = stage === AssignmentStage.DOCUMENT_VERIFICATION ? 72 : stage === AssignmentStage.SENIOR_REVIEW ? 48 : 120;
  return new Date(now.getTime() + hours * 60 * 60 * 1000);
}

function scopeMatches(
  availability: { state: string | null; district: string | null; schemeCode: string | null; stage: AssignmentStage | null },
  context: { state: string; district: string | null; schemeCode: string; stage: AssignmentStage },
) {
  return availability.state === context.state
    && (availability.district === null || availability.district === context.district)
    && availability.schemeCode === context.schemeCode
    && availability.stage === context.stage;
}

function isOnLeave(availability: { leaveFrom: Date | null; leaveTo: Date | null }, now: Date) {
  return Boolean(availability.leaveFrom && availability.leaveFrom <= now && (!availability.leaveTo || availability.leaveTo >= now));
}

async function assignmentContext(applicationId: string) {
  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    include: {
      student: { select: { state: true, district: true } },
      scheme: { select: { code: true, title: true } },
      assignments: { where: { status: AssignmentStatus.ACTIVE }, select: { id: true, officerId: true, stage: true } },
    },
  });
  if (!application) throw new Error("Application not found.");
  if (!application.student.state) throw new Error("The student's state is required before assignment.");
  return application;
}

export async function getEligibleAssignmentCandidates(applicationId: string, now = new Date()) {
  const application = await assignmentContext(applicationId);
  const stage = application.currentStage ?? AssignmentStage.DOCUMENT_VERIFICATION;
  const context = { state: application.student.state, district: application.student.district, schemeCode: application.scheme.code, stage };
  const officers = await prisma.user.findMany({
    where: { role: Role.VERIFICATION_OFFICER, isActive: true, deletedAt: null },
    include: {
      availabilities: true,
      assignments: { where: { status: AssignmentStatus.ACTIVE }, select: { id: true } },
      conflictDeclarations: { where: { applicationId, isActive: true }, select: { id: true } },
    },
  });
  return {
    application,
    stage,
    candidates: officers.map((officer) => {
      const scoped = officer.availabilities.filter((availability) => scopeMatches(availability, context));
      const eligibleAvailability = scoped.find((availability) => availability.isAvailable && !isOnLeave(availability, now));
      const unavailableForScope = scoped.some((availability) => !availability.isAvailable || isOnLeave(availability, now));
      return {
        officerId: officer.id,
        capacity: eligibleAvailability?.capacity ?? 0,
        workload: officer.assignments.length,
        isAvailable: Boolean(eligibleAvailability) && !unavailableForScope,
        onLeave: scoped.some((availability) => isOnLeave(availability, now)),
        hasConflict: officer.conflictDeclarations.length > 0,
        schemeMatches: scoped.length > 0,
        regionMatches: scoped.length > 0,
        stageMatches: scoped.length > 0,
      };
    }),
  };
}

async function notifySupervisors(applicationId: string, state: string, title: string, body: string) {
  const supervisors = await prisma.user.findMany({ where: { role: Role.SUPERVISOR, isActive: true, deletedAt: null, state }, select: { id: true } });
  if (supervisors.length) await prisma.notification.createMany({ data: supervisors.map((supervisor) => ({ recipientId: supervisor.id, applicationId, title, body, status: "SENT", sentAt: new Date() })) });
}

export async function assignApplication(applicationId: string, assignedById: string | null = null) {
  const { application, stage, candidates } = await getEligibleAssignmentCandidates(applicationId);
  const existing = application.assignments.find((assignment) => assignment.stage === stage);
  if (existing) return { outcome: "EXISTING" as const, assignmentId: existing.id, officerId: existing.officerId };
  const selected = selectLowestWorkloadCandidate(candidates);
  const now = new Date();

  if (!selected) {
    const exception = await prisma.assignmentException.findFirst({ where: { applicationId, stage, type: AssignmentExceptionType.NO_ELIGIBLE_OFFICER, status: AssignmentExceptionStatus.OPEN } });
    if (!exception) {
      await prisma.$transaction([
        prisma.assignmentException.create({ data: { applicationId, type: AssignmentExceptionType.NO_ELIGIBLE_OFFICER, stage, reason: "No available officer matched the application scheme, student region, workflow stage, capacity, and conflict checks." } }),
        prisma.auditLog.create({ data: { actorId: assignedById, applicationId, entityType: "Application", entityId: applicationId, action: "ASSIGNMENT.UNASSIGNED", metadata: { stage, schemeCode: application.scheme.code, studentState: application.student.state, candidateCount: candidates.length } } }),
      ]);
      await notifySupervisors(applicationId, application.student.state, "Assignment exception needs attention", `No eligible officer is available for ${application.applicationNumber}.`);
    }
    return { outcome: "UNASSIGNED" as const, assignmentId: null, officerId: null };
  }

  const assignment = await prisma.$transaction(async (transaction) => {
    const created = await transaction.officerAssignment.create({ data: { applicationId, officerId: selected.officerId, assignedById, stage, status: AssignmentStatus.ACTIVE, reason: "Automatically assigned to the lowest-workload eligible officer.", dueAt: dueAtForStage(stage, now) } });
    const canMoveToAssigned = application.status === ApplicationStatus.SUBMITTED || application.status === ApplicationStatus.RESUBMITTED;
    if (canMoveToAssigned) {
      await transaction.application.update({ where: { id: applicationId }, data: { status: ApplicationStatus.ASSIGNED } });
      await transaction.applicationStatusHistory.create({ data: { applicationId, fromStatus: application.status, toStatus: ApplicationStatus.ASSIGNED, changedById: assignedById, reason: "Automatically routed to an eligible verification officer." } });
    }
    await transaction.assignmentException.updateMany({ where: { applicationId, stage, type: AssignmentExceptionType.NO_ELIGIBLE_OFFICER, status: AssignmentExceptionStatus.OPEN }, data: { status: AssignmentExceptionStatus.RESOLVED, resolvedById: assignedById, resolvedAt: now } });
    await transaction.auditLog.create({ data: { actorId: assignedById, applicationId, entityType: "OfficerAssignment", entityId: created.id, action: "ASSIGNMENT.AUTO_ASSIGNED", after: { officerId: selected.officerId, status: AssignmentStatus.ACTIVE }, metadata: { stage, workloadAtAssignment: selected.workload, capacity: selected.capacity, schemeCode: application.scheme.code, studentState: application.student.state } } });
    await transaction.notification.create({ data: { recipientId: selected.officerId, applicationId, title: "New application assigned", body: `${application.applicationNumber} has been assigned to your ${stage.toLowerCase().replaceAll("_", " ")} queue.`, status: "SENT", sentAt: now } });
    return created;
  });
  return { outcome: "ASSIGNED" as const, assignmentId: assignment.id, officerId: assignment.officerId };
}

export async function reassignApplication(input: { applicationId: string; assignmentId: string; newOfficerId: string; supervisorId: string; reason: string }) {
  const assignment = await prisma.officerAssignment.findUnique({ where: { id: input.assignmentId }, include: { application: { include: { student: { select: { state: true } } } } } });
  if (!assignment || assignment.applicationId !== input.applicationId || assignment.status !== AssignmentStatus.ACTIVE) throw new Error("This active assignment could not be reassigned.");
  if (assignment.officerId === input.newOfficerId) throw new Error("Choose a different officer for reassignment.");
  const { candidates } = await getEligibleAssignmentCandidates(input.applicationId);
  const newOfficer = candidates.find((candidate) => candidate.officerId === input.newOfficerId);
  if (!newOfficer || !selectLowestWorkloadCandidate([newOfficer])) throw new Error("The selected officer is unavailable, conflicted, at capacity, or does not match this case.");
  const now = new Date();
  const created = await prisma.$transaction(async (transaction) => {
    await transaction.officerAssignment.update({ where: { id: assignment.id }, data: { status: AssignmentStatus.REASSIGNED, completedAt: now, reason: input.reason } });
    const next = await transaction.officerAssignment.create({ data: { applicationId: input.applicationId, officerId: input.newOfficerId, assignedById: input.supervisorId, stage: assignment.stage, status: AssignmentStatus.ACTIVE, reason: input.reason, dueAt: dueAtForStage(assignment.stage, now) } });
    await transaction.auditLog.create({ data: { actorId: input.supervisorId, applicationId: input.applicationId, entityType: "OfficerAssignment", entityId: next.id, action: "ASSIGNMENT.REASSIGNED", before: { officerId: assignment.officerId, assignmentId: assignment.id }, after: { officerId: input.newOfficerId, assignmentId: next.id }, metadata: { reason: input.reason, stage: assignment.stage } } });
    await transaction.notification.create({ data: { recipientId: input.newOfficerId, applicationId: input.applicationId, title: "Case reassigned to you", body: `${assignment.application.applicationNumber} was reassigned by a supervisor.`, status: "SENT", sentAt: now } });
    return next;
  });
  return created;
}

export async function scanOverdueAssignments(supervisorId: string, state: string) {
  const overdue = await prisma.officerAssignment.findMany({ where: { status: AssignmentStatus.ACTIVE, dueAt: { lt: new Date() }, application: { student: { state } } }, include: { application: true } });
  let createdCount = 0;
  for (const assignment of overdue) {
    const existing = await prisma.assignmentException.findFirst({ where: { assignmentId: assignment.id, type: AssignmentExceptionType.SLA_OVERDUE, status: AssignmentExceptionStatus.OPEN } });
    if (existing) continue;
    await prisma.$transaction([
      prisma.assignmentException.create({ data: { applicationId: assignment.applicationId, assignmentId: assignment.id, type: AssignmentExceptionType.SLA_OVERDUE, stage: assignment.stage, reason: `SLA due date passed on ${assignment.dueAt?.toISOString() ?? "an unknown date"}.` } }),
      prisma.auditLog.create({ data: { actorId: supervisorId, applicationId: assignment.applicationId, entityType: "OfficerAssignment", entityId: assignment.id, action: "SLA.ESCALATED", metadata: { dueAt: assignment.dueAt, stage: assignment.stage } } }),
    ]);
    createdCount += 1;
  }
  return { overdueCount: overdue.length, createdCount };
}

export async function declareConflictAndReassign(input: { applicationId: string; officerId: string; reason: string }) {
  const activeAssignment = await prisma.officerAssignment.findFirst({ where: { applicationId: input.applicationId, officerId: input.officerId, status: AssignmentStatus.ACTIVE } });
  if (!activeAssignment) throw new Error("You can only declare a conflict on an active case assigned to you.");
  const now = new Date();
  await prisma.$transaction([
    prisma.conflictOfInterest.upsert({ where: { officerId_applicationId: { officerId: input.officerId, applicationId: input.applicationId } }, create: { officerId: input.officerId, applicationId: input.applicationId, reason: input.reason }, update: { reason: input.reason, isActive: true, declaredAt: now, resolvedAt: null } }),
    prisma.officerAssignment.update({ where: { id: activeAssignment.id }, data: { status: AssignmentStatus.REASSIGNED, completedAt: now, reason: `Conflict of interest declared: ${input.reason}` } }),
    prisma.auditLog.create({ data: { actorId: input.officerId, applicationId: input.applicationId, entityType: "ConflictOfInterest", entityId: activeAssignment.id, action: "CONFLICT.DECLARED", metadata: { reason: input.reason } } }),
  ]);
  return assignApplication(input.applicationId, input.officerId);
}

export function assignmentAuditMetadata(candidate: AssignmentCandidate): Prisma.InputJsonValue {
  return { officerId: candidate.officerId, workload: candidate.workload, capacity: candidate.capacity };
}
