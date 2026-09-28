import { AssignmentStage, RuleOperator } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { comparePolicySnapshots } from "./admin-policy";

const base = { policyReference: "MoTA/1", effectiveFrom: null, effectiveTo: null, applicationOpenAt: null, applicationCloseAt: null, eligibilityRules: [{ ruleKey: "income", label: "Income", operator: RuleOperator.LESS_THAN_OR_EQUAL, value: 600000, errorMessage: "Income too high", isMandatory: true }], requiredDocuments: [{ code: "INCOME", name: "Income certificate", description: null, isMandatory: true, maximumAgeDays: 365, acceptedMimeTypes: ["application/pdf"] }], workflowStages: [{ stage: AssignmentStage.DOCUMENT_VERIFICATION, label: "Document verification", slaHours: 72 }] };

describe("policy version comparison", () => {
  it("reports exact rule, document, stage, and schedule changes", () => {
    const candidate = { ...base, applicationCloseAt: new Date("2027-10-31T00:00:00.000Z"), eligibilityRules: [{ ...base.eligibilityRules[0], value: 700000 }], requiredDocuments: [...base.requiredDocuments, { code: "PASSPORT", name: "Passport", description: "Photo page", isMandatory: true, maximumAgeDays: null, acceptedMimeTypes: ["application/pdf", "image/jpeg"] }], workflowStages: [{ ...base.workflowStages[0], slaHours: 48 }] };
    const changes = comparePolicySnapshots(base, candidate);
    expect(changes).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: "setting", key: "applicationCloseAt", change: "changed" }),
      expect.objectContaining({ kind: "rule", key: "income", change: "changed" }),
      expect.objectContaining({ kind: "document", key: "PASSPORT", change: "added" }),
      expect.objectContaining({ kind: "stage", key: "DOCUMENT_VERIFICATION", change: "changed" }),
    ]));
  });
});
