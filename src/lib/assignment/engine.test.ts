import { AssignmentStage } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { selectLowestWorkloadCandidate } from "./engine";

const eligible = (officerId: string, workload: number) => ({ officerId, workload, capacity: 5, isAvailable: true, onLeave: false, hasConflict: false, schemeMatches: true, regionMatches: true, stageMatches: true });

describe("assignment candidate selection", () => {
  it("chooses the lowest-workload officer and uses a stable tie-breaker", () => {
    expect(selectLowestWorkloadCandidate([eligible("officer-b", 1), eligible("officer-a", 1), eligible("officer-c", 2)])).toMatchObject({ officerId: "officer-a" });
  });

  it("excludes unavailable, on-leave, conflicted, full, and scope-mismatched officers", () => {
    const unavailable = { ...eligible("unavailable", 0), isAvailable: false };
    const onLeave = { ...eligible("leave", 0), onLeave: true };
    const conflicted = { ...eligible("conflict", 0), hasConflict: true };
    const full = { ...eligible("full", 5), capacity: 5 };
    const wrongScope = { ...eligible("wrong-scheme", 0), schemeMatches: false, stageMatches: AssignmentStage.DOCUMENT_VERIFICATION === AssignmentStage.DOCUMENT_VERIFICATION };
    expect(selectLowestWorkloadCandidate([unavailable, onLeave, conflicted, full, wrongScope])).toBeNull();
  });
});
