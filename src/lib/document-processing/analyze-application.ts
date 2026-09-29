import { DocumentFlagStatus, Prisma, VerificationOutcome } from "@/generated/prisma/client";
import { prisma } from "../db";
import { sha256Hex } from "../documents/private-storage";
import { getOcrProvider } from "./adapters/registry";
import { compareExpectedAndExtractedFields, expiredDocumentIssue } from "./comparison";
import type { DetectedDocumentIssue, ExtractedDocumentFields } from "./types";

type PendingFlag = DetectedDocumentIssue & { uploadedDocumentId?: string; verificationResultId?: string; fingerprint: string };

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

async function fingerprint(documentId: string | undefined, issue: DetectedDocumentIssue) {
  return sha256Hex(`${documentId ?? "missing"}|${issue.code}|${issue.field ?? ""}|${JSON.stringify(issue.evidence)}`);
}

function expectedApplicationFields(application: { student: { dateOfBirth: Date | null; annualFamilyIncome: { toString(): string } | null; stCertificateNumber: string | null; user: { firstName: string; lastName: string } }; institution: { name: string } | null; formData: unknown }): ExtractedDocumentFields {
  const formData = asRecord(application.formData);
  return {
    studentName: `${application.student.user.firstName} ${application.student.user.lastName}`,
    dateOfBirth: application.student.dateOfBirth?.toISOString().slice(0, 10),
    institution: application.institution?.name ?? (typeof formData.institutionName === "string" ? formData.institutionName : undefined),
    annualFamilyIncome: application.student.annualFamilyIncome ? Number(application.student.annualFamilyIncome.toString()) : undefined,
    certificateNumber: application.student.stCertificateNumber ?? undefined,
    programme: typeof formData.programme === "string" ? formData.programme : undefined,
  };
}

export async function analyzeApplicationDocuments(applicationId: string, providerId = "local-demo-ocr") {
  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    include: {
      student: { include: { user: { select: { firstName: true, lastName: true } } } },
      institution: { select: { name: true } },
      schemeVersion: { include: { requiredDocuments: { orderBy: { displayOrder: "asc" } } } },
      uploadedDocuments: { where: { archivedAt: null }, include: { requiredDocument: true } },
    },
  });
  if (!application) throw new Error("Application not found.");
  const provider = getOcrProvider(providerId);
  const expected = expectedApplicationFields(application);
  const detectedFlags: PendingFlag[] = [];
  const requiredDocumentsById = new Map(application.schemeVersion.requiredDocuments.map((document) => [document.id, document]));

  for (const requiredDocument of application.schemeVersion.requiredDocuments.filter((document) => document.isMandatory)) {
    if (!application.uploadedDocuments.some((document) => document.requiredDocumentId === requiredDocument.id)) {
      const issue: DetectedDocumentIssue = { code: "MISSING_DOCUMENT", severity: "HIGH", message: `${requiredDocument.name} has not been uploaded.`, evidence: { requiredDocumentId: requiredDocument.id, documentCode: requiredDocument.code, source: "application-checklist" } };
      detectedFlags.push({ ...issue, fingerprint: await fingerprint(undefined, issue) });
    }
  }

  const duplicateDocuments = await prisma.uploadedDocument.findMany({ where: { archivedAt: null, checksum: { in: application.uploadedDocuments.map((document) => document.checksum) } }, select: { id: true, checksum: true, applicationId: true } });
  for (const document of application.uploadedDocuments) {
    const extraction = await provider.extract(document, expected);
    const issues = [
      ...compareExpectedAndExtractedFields(expected, extraction.fields),
      ...(expiredDocumentIssue(document.expiresAt, document.requiredDocument?.name ?? document.documentType) ? [expiredDocumentIssue(document.expiresAt, document.requiredDocument?.name ?? document.documentType)!] : []),
    ];
    const duplicateCount = duplicateDocuments.filter((candidate) => candidate.checksum === document.checksum && candidate.id !== document.id).length;
    if (duplicateCount) issues.push({ code: "DUPLICATE_DOCUMENT_SIGNAL", severity: "MEDIUM", message: "This file has the same checksum as another uploaded document and needs a person to review it.", evidence: { checksum: document.checksum, matchingDocumentCount: duplicateCount, source: "checksum-comparison" } });
    const verificationResult = await prisma.documentVerificationResult.create({
      data: {
        uploadedDocumentId: document.id,
        outcome: issues.length ? VerificationOutcome.FLAGGED : VerificationOutcome.PENDING,
        confidence: extraction.confidence,
        extractedData: { provider: extraction.providerId, providerLabel: extraction.providerLabel, isDemo: extraction.isDemo, fields: extraction.fields, evidence: extraction.evidence } as Prisma.InputJsonValue,
        issues: issues as Prisma.InputJsonValue,
      },
    });
    for (const issue of issues) detectedFlags.push({ ...issue, uploadedDocumentId: document.id, verificationResultId: verificationResult.id, fingerprint: await fingerprint(document.id, issue) });
  }

  const currentFingerprints = detectedFlags.map((flag) => flag.fingerprint);
  await prisma.$transaction(async (transaction) => {
    await transaction.documentReviewFlag.updateMany({ where: { applicationId, status: DocumentFlagStatus.PENDING, ...(currentFingerprints.length ? { fingerprint: { notIn: currentFingerprints } } : {}) }, data: { status: DocumentFlagStatus.RESOLVED } });
    for (const flag of detectedFlags) {
      await transaction.documentReviewFlag.upsert({
        where: { applicationId_fingerprint: { applicationId, fingerprint: flag.fingerprint } },
        create: { applicationId, uploadedDocumentId: flag.uploadedDocumentId, verificationResultId: flag.verificationResultId, fingerprint: flag.fingerprint, code: flag.code, field: flag.field, severity: flag.severity, message: flag.message, evidence: flag.evidence as Prisma.InputJsonValue },
        update: { uploadedDocumentId: flag.uploadedDocumentId, verificationResultId: flag.verificationResultId, severity: flag.severity, message: flag.message, evidence: flag.evidence as Prisma.InputJsonValue },
      });
    }
  });
  return { provider: { id: provider.id, label: provider.label, isDemo: provider.isDemo }, expectedFields: expected, processedDocumentCount: application.uploadedDocuments.length, detectedFlagCount: detectedFlags.length, requiredDocumentCount: requiredDocumentsById.size };
}
