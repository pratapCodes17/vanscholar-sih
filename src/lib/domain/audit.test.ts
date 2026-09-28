import { describe, expect, it } from "vitest";
import { createAuditEntry } from "./audit";

describe("audit entries", () => {
  it("captures actor, entity, action, and before/after evidence for sensitive actions", () => {
    const entry = createAuditEntry({
      actorId: "officer-1",
      applicationId: "application-1",
      entityType: "Application",
      entityId: "application-1",
      action: "APPLICATION.DEFICIENCY_RAISED",
      before: { status: "UNDER_VERIFICATION" },
      after: { status: "DEFICIENCY_RAISED" },
      metadata: { reason: "Income certificate expired" },
    });

    expect(entry).toMatchObject({
      actorId: "officer-1",
      applicationId: "application-1",
      action: "APPLICATION.DEFICIENCY_RAISED",
      before: { status: "UNDER_VERIFICATION" },
      after: { status: "DEFICIENCY_RAISED" },
    });
  });
});
