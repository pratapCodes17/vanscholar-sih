import { ApplicationStatus, DeficiencyStatus, DocumentStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { evaluateApplicationHealth } from "./health";

const required = [{ id: "income", name: "Income certificate", isMandatory: true }];

describe("student application health", () => {
  it("uses plain document and officer evidence for action needed", () => {
    const result = evaluateApplicationHealth({ status: ApplicationStatus.DEFICIENCY_RAISED, requiredDocuments: required, uploadedDocuments: [{ requiredDocumentId: "income", originalFileName: "income.pdf", status: DocumentStatus.EXPIRED }], deficiencies: [{ status: DeficiencyStatus.OPEN, title: "Current income certificate required", message: "Upload a current certificate." }], acceptedFlags: [] });
    expect(result.health).toBe("ACTION_NEEDED");
    expect(result.reasons.map((reason) => reason.title)).toEqual(expect.arrayContaining(["Income certificate needs attention", "Current income certificate required"]));
    expect(JSON.stringify(result)).not.toContain("score");
  });

  it("distinguishes complete, under-review, and decision-ready cases", () => {
    const base = { requiredDocuments: [], uploadedDocuments: [], deficiencies: [], acceptedFlags: [] };
    expect(evaluateApplicationHealth({ ...base, status: ApplicationStatus.DRAFT }).health).toBe("COMPLETE");
    expect(evaluateApplicationHealth({ ...base, status: ApplicationStatus.UNDER_REVIEW }).health).toBe("UNDER_REVIEW");
    expect(evaluateApplicationHealth({ ...base, status: ApplicationStatus.SELECTED }).health).toBe("DECISION_AVAILABLE");
  });
});
