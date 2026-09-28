import { Role } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { canAccessApplicationRecord } from "./permissions";

const application = {
  student: { userId: "student-1" },
  assignments: [{ officerId: "officer-jh", officer: { state: "Jharkhand" } }],
};

describe("application access policy", () => {
  it("limits students to their own application", () => {
    expect(canAccessApplicationRecord({ id: "student-1", email: "owner@example.test", role: Role.STUDENT }, application)).toBe(true);
    expect(canAccessApplicationRecord({ id: "student-2", email: "other@example.test", role: Role.STUDENT }, application)).toBe(false);
  });

  it("limits officers to their active assignments and supervisors to their authorised state", () => {
    expect(canAccessApplicationRecord({ id: "officer-jh", email: "assigned@example.test", role: Role.VERIFICATION_OFFICER }, application)).toBe(true);
    expect(canAccessApplicationRecord({ id: "officer-od", email: "other@example.test", role: Role.VERIFICATION_OFFICER }, application)).toBe(false);
    expect(canAccessApplicationRecord({ id: "supervisor-1", email: "supervisor@example.test", role: Role.SUPERVISOR }, application, "Jharkhand")).toBe(true);
    expect(canAccessApplicationRecord({ id: "supervisor-2", email: "other-supervisor@example.test", role: Role.SUPERVISOR }, application, "Odisha")).toBe(false);
  });

  it("allows Ministry policy administrators to view national cases", () => {
    expect(canAccessApplicationRecord({ id: "admin-1", email: "admin@example.test", role: Role.MINISTRY_POLICY_ADMIN }, application)).toBe(true);
  });
});
