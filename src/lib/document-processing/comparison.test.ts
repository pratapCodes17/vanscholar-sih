import { describe, expect, it } from "vitest";
import { compareExpectedAndExtractedFields, expiredDocumentIssue } from "./comparison";

const completeDocument = {
  studentName: "Anjali Soren",
  dateOfBirth: "2001-06-15",
  institution: "Ranchi University",
  annualFamilyIncome: 420000,
  certificateNumber: "JH-ST-2018-00482",
  programme: "PhD in Tribal Studies",
};

describe("document comparison rules", () => {
  it("does not flag matching document values", () => {
    expect(compareExpectedAndExtractedFields(completeDocument, { ...completeDocument })).toEqual([]);
  });

  it("flags every supported form-to-document mismatch with explainable evidence", () => {
    const issues = compareExpectedAndExtractedFields(completeDocument, {
      studentName: "Another Student",
      dateOfBirth: "2002-01-01",
      institution: "Different University",
      annualFamilyIncome: 520000,
      certificateNumber: "OTHER-CERTIFICATE",
      programme: "MPhil in Education",
    });

    expect(issues).toHaveLength(6);
    expect(issues.map((issue) => issue.field)).toEqual(["studentName", "dateOfBirth", "institution", "annualFamilyIncome", "certificateNumber", "programme"]);
    expect(issues[0]?.evidence).toMatchObject({ expected: "Anjali Soren", detected: "Another Student", source: "local-demo-ocr" });
  });

  it("flags an expired document and does not flag a current document", () => {
    expect(expiredDocumentIssue(new Date("2025-01-01T00:00:00Z"), "Income certificate")).toMatchObject({ code: "DOCUMENT_EXPIRED", severity: "HIGH" });
    expect(expiredDocumentIssue(new Date("2099-01-01T00:00:00Z"), "Income certificate")).toBeNull();
  });
});
