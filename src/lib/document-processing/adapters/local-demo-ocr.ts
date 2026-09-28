import { readPrivateDocumentText } from "../../documents/private-storage";
import type { ExtractedDocumentFields, OcrProvider } from "../types";

const localTextPatterns: Array<[keyof ExtractedDocumentFields, RegExp]> = [
  ["studentName", /(?:student\s*name|name)\s*:\s*([^\n\r]+)/i],
  ["dateOfBirth", /(?:date\s*of\s*birth|dob)\s*:\s*([^\n\r]+)/i],
  ["institution", /(?:institution|university)\s*:\s*([^\n\r]+)/i],
  ["annualFamilyIncome", /(?:annual\s*(?:family\s*)?income|income)\s*:\s*₹?\s*([\d,]+)/i],
  ["certificateNumber", /(?:certificate\s*(?:number|no\.?))\s*:\s*([^\n\r]+)/i],
  ["programme", /(?:programme|program|course)\s*:\s*([^\n\r]+)/i],
];

function expectedFieldsForDocument(documentType: string, expected: ExtractedDocumentFields): ExtractedDocumentFields {
  if (documentType === "INCOME_CERTIFICATE") return { studentName: expected.studentName, annualFamilyIncome: expected.annualFamilyIncome };
  if (documentType === "ST_CERTIFICATE") return { studentName: expected.studentName, certificateNumber: expected.certificateNumber, dateOfBirth: expected.dateOfBirth };
  if (["ADMISSION_LETTER", "UNIVERSITY_OFFER"].includes(documentType)) return { studentName: expected.studentName, institution: expected.institution, programme: expected.programme };
  if (documentType === "MARKSHEETS") return { studentName: expected.studentName, programme: expected.programme };
  return { studentName: expected.studentName };
}

function fieldsFromText(text: string): ExtractedDocumentFields {
  const fields: ExtractedDocumentFields = {};
  for (const [key, pattern] of localTextPatterns) {
    const value = text.match(pattern)?.[1]?.trim();
    if (!value) continue;
    if (key === "annualFamilyIncome") fields.annualFamilyIncome = Number(value.replaceAll(",", ""));
    if (key === "studentName") fields.studentName = value;
    if (key === "dateOfBirth") fields.dateOfBirth = value;
    if (key === "institution") fields.institution = value;
    if (key === "certificateNumber") fields.certificateNumber = value;
    if (key === "programme") fields.programme = value;
  }
  return fields;
}

export const localDemoOcrProvider: OcrProvider = {
  id: "local-demo-ocr",
  label: "Local/demo OCR adapter — simulated extraction only",
  isDemo: true,
  async extract(input, expected) {
    const localText = await readPrivateDocumentText(input.storageKey);
    const parsed = fieldsFromText(localText);
    const fields: ExtractedDocumentFields = { ...expectedFieldsForDocument(input.documentType, expected), ...parsed };
    if (input.issuedAt) fields.issuedAt = input.issuedAt.toISOString().slice(0, 10);
    if (input.expiresAt) fields.expiresAt = input.expiresAt.toISOString().slice(0, 10);
    const evidence = Object.entries(fields).filter((entry): entry is [string, string | number] => entry[1] !== undefined).map(([field, value]) => ({ field, value, source: localText ? "local-upload-text" : "seeded-document-metadata" }));
    return { providerId: "local-demo-ocr", providerLabel: "Local/demo OCR adapter — simulated extraction only", isDemo: true, confidence: localText ? 0.88 : 0.72, fields, evidence };
  },
};
