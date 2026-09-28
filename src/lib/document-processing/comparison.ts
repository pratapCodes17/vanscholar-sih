import type { DetectedDocumentIssue, ExtractedDocumentFields } from "./types";

const comparedFields: Array<keyof ExtractedDocumentFields> = ["studentName", "dateOfBirth", "institution", "annualFamilyIncome", "certificateNumber", "programme"];

function normalise(value: string | number) {
  if (typeof value === "number") return String(value);
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function compareExpectedAndExtractedFields(expected: ExtractedDocumentFields, extracted: ExtractedDocumentFields): DetectedDocumentIssue[] {
  return comparedFields.flatMap((field) => {
    const expectedValue = expected[field];
    const extractedValue = extracted[field];
    if (expectedValue === undefined || extractedValue === undefined || normalise(expectedValue) === normalise(extractedValue)) return [];
    return [{ code: "FIELD_MISMATCH" as const, field, severity: "MEDIUM" as const, message: `The ${field} read from this document does not match the application details.`, evidence: { field, expected: expectedValue, detected: extractedValue, source: "local-demo-ocr" } }];
  });
}

export function expiredDocumentIssue(expiresAt: Date | null, documentName: string): DetectedDocumentIssue | null {
  if (!expiresAt || expiresAt >= new Date()) return null;
  return { code: "DOCUMENT_EXPIRED", severity: "HIGH", message: `${documentName} appears to be expired.`, evidence: { expiresAt: expiresAt.toISOString(), source: "document-metadata" } };
}
