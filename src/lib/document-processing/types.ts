export type ExtractedDocumentFields = {
  studentName?: string;
  dateOfBirth?: string;
  institution?: string;
  annualFamilyIncome?: number;
  certificateNumber?: string;
  programme?: string;
  issuedAt?: string;
  expiresAt?: string;
};

export type OcrDocumentInput = {
  id: string;
  documentType: string;
  originalFileName: string;
  contentType: string;
  storageKey: string;
  checksum: string;
  issuedAt: Date | null;
  expiresAt: Date | null;
};

export type OcrExtraction = {
  providerId: string;
  providerLabel: string;
  isDemo: boolean;
  confidence: number;
  fields: ExtractedDocumentFields;
  evidence: Array<{ field: string; value: string | number; source: string }>;
};

export interface OcrProvider {
  id: string;
  label: string;
  isDemo: boolean;
  extract(input: OcrDocumentInput, expected: ExtractedDocumentFields): Promise<OcrExtraction>;
}

export type DetectedDocumentIssue = {
  code: "MISSING_DOCUMENT" | "DOCUMENT_EXPIRED" | "FIELD_MISMATCH" | "DUPLICATE_DOCUMENT_SIGNAL";
  field?: string;
  severity: "LOW" | "MEDIUM" | "HIGH";
  message: string;
  evidence: Record<string, unknown>;
};
