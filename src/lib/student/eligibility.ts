import type { RuleOperator } from "@prisma/client";

type Rule = { ruleKey: string; operator: RuleOperator; value: unknown; label: string };
type Answers = { hasStCertificate: boolean; annualFamilyIncome: number; hasAdmissionOrOffer: boolean };

function numericValue(value: unknown) {
  return typeof value === "number" ? value : Number(value);
}

export function evaluatePreliminaryEligibility(rules: Rule[], answers: Answers) {
  const checks = rules.map((rule) => {
    let passed = true;
    if (rule.ruleKey === "stCertificate") passed = answers.hasStCertificate;
    if (rule.ruleKey === "annualFamilyIncome" && rule.operator === "LESS_THAN_OR_EQUAL") passed = answers.annualFamilyIncome <= numericValue(rule.value);
    if (rule.ruleKey === "researchAdmission" || rule.ruleKey === "foreignOffer") passed = answers.hasAdmissionOrOffer;
    return { ruleKey: rule.ruleKey, label: rule.label, passed };
  });
  return { mayProceed: checks.every((check) => check.passed), checks, determination: "PRELIMINARY_GUIDANCE_ONLY" as const };
}
