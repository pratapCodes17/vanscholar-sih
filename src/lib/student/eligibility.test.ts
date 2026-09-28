import { RuleOperator } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { evaluatePreliminaryEligibility } from "./eligibility";

describe("preliminary eligibility guidance", () => {
  it("shows guidance without making a final acceptance or rejection decision", () => {
    const result = evaluatePreliminaryEligibility([
      { ruleKey: "stCertificate", operator: RuleOperator.EXISTS, value: true, label: "ST certificate" },
      { ruleKey: "annualFamilyIncome", operator: RuleOperator.LESS_THAN_OR_EQUAL, value: 600000, label: "Income limit" },
    ], { hasStCertificate: true, annualFamilyIncome: 610000, hasAdmissionOrOffer: true });

    expect(result.mayProceed).toBe(false);
    expect(result.determination).toBe("PRELIMINARY_GUIDANCE_ONLY");
    expect(result.checks).toContainEqual({ ruleKey: "annualFamilyIncome", label: "Income limit", passed: false });
  });
});
