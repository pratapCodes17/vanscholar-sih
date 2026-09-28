import { AssignmentStatus, Role } from "@prisma/client";
import type { SessionUser } from "./types";
import { prisma } from "../db";

export function hasRole(user: SessionUser, allowedRoles: Role[]) {
  return allowedRoles.includes(user.role);
}

export function canAccessApplicationRecord(
  user: SessionUser,
  application: { student: { userId: string }; assignments: Array<{ officerId: string; officer: { state: string | null } }> },
  supervisorState?: string | null,
) {
  if (user.role === Role.MINISTRY_POLICY_ADMIN) return true;
  if (user.role === Role.STUDENT) return application.student.userId === user.id;
  if (user.role === Role.VERIFICATION_OFFICER) return application.assignments.some((assignment) => assignment.officerId === user.id);
  if (user.role === Role.SUPERVISOR) {
    return Boolean(supervisorState) && application.assignments.some((assignment) => assignment.officer.state === supervisorState);
  }
  return false;
}

export async function canAccessApplication(user: SessionUser, applicationId: string) {
  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    select: {
      id: true,
      student: { select: { userId: true } },
      assignments: {
        where: { status: AssignmentStatus.ACTIVE },
        select: { officerId: true, officer: { select: { state: true } } },
      },
    },
  });
  if (!application) return { application: null, allowed: false };
  const supervisor = user.role === Role.SUPERVISOR
    ? await prisma.user.findUnique({ where: { id: user.id }, select: { state: true } })
    : null;
  return { application, allowed: canAccessApplicationRecord(user, application, supervisor?.state) };
}

export async function canAccessDocument(user: SessionUser, documentId: string) {
  const document = await prisma.uploadedDocument.findUnique({
    where: { id: documentId },
    select: {
      id: true,
      originalFileName: true,
      contentType: true,
      sizeBytes: true,
      status: true,
      application: {
        select: {
          student: { select: { userId: true } },
          assignments: {
            where: { status: AssignmentStatus.ACTIVE },
            select: { officerId: true, officer: { select: { state: true } } },
          },
        },
      },
    },
  });
  if (!document) return { document: null, allowed: false };
  const supervisor = user.role === Role.SUPERVISOR
    ? await prisma.user.findUnique({ where: { id: user.id }, select: { state: true } })
    : null;
  return {
    document,
    allowed: canAccessApplicationRecord(user, document.application, supervisor?.state),
  };
}
