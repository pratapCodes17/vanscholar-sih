import { loadEnvConfig } from "@next/env";
import { DocumentStatus, VerificationOutcome } from "@prisma/client";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { analyzeApplicationDocuments } from "../lib/document-processing/analyze-application";
import { createPrismaClient } from "../lib/db";

loadEnvConfig(process.cwd());
const prisma = createPrismaClient();
const touchedApplicationIds = new Set<string>();
let testStartedAt: Date | null = null;
let temporaryDocumentId: string | null = null;

afterEach(async () => {
  if (!testStartedAt) return;
  for (const applicationId of touchedApplicationIds) {
    await prisma.documentReviewFlag.deleteMany({ where: { applicationId } });
    await prisma.documentVerificationResult.deleteMany({ where: { createdAt: { gte: testStartedAt }, uploadedDocument: { applicationId } } });
  }
  if (temporaryDocumentId) await prisma.uploadedDocument.delete({ where: { id: temporaryDocumentId } }).catch(() => undefined);
  touchedApplicationIds.clear();
  temporaryDocumentId = null;
  testStartedAt = null;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("document analysis database integration", () => {
  it("stores missing, expired, duplicate, and valid-document results without approving an application", async () => {
    testStartedAt = new Date();
    const anjaliApplication = await prisma.application.findUniqueOrThrow({ where: { applicationNumber: "VS-NFST-2026-0001" }, include: { uploadedDocuments: true } });
    const tashiApplication = await prisma.application.findUniqueOrThrow({ where: { applicationNumber: "VS-NOS-2026-0001" }, include: { uploadedDocuments: true } });
    touchedApplicationIds.add(anjaliApplication.id);
    touchedApplicationIds.add(tashiApplication.id);

    const sourceDocument = anjaliApplication.uploadedDocuments[0]!;
    temporaryDocumentId = (await prisma.uploadedDocument.create({ data: { applicationId: anjaliApplication.id, documentType: "SUPPORTING_COPY", originalFileName: "duplicate-income-certificate.pdf", storageKey: `integration/duplicate-${Date.now()}.pdf`, contentType: "application/pdf", sizeBytes: sourceDocument.sizeBytes, checksum: sourceDocument.checksum, status: DocumentStatus.UPLOADED } })).id;

    const anjaliAnalysis = await analyzeApplicationDocuments(anjaliApplication.id);
    const anjaliFlags = await prisma.documentReviewFlag.findMany({ where: { applicationId: anjaliApplication.id }, select: { code: true, status: true, evidence: true } });
    expect(anjaliAnalysis.provider).toMatchObject({ id: "local-demo-ocr", isDemo: true });
    expect(anjaliFlags.some((flag) => flag.code === "MISSING_DOCUMENT")).toBe(true);
    expect(anjaliFlags.some((flag) => flag.code === "DOCUMENT_EXPIRED")).toBe(true);
    expect(anjaliFlags.some((flag) => flag.code === "DUPLICATE_DOCUMENT_SIGNAL")).toBe(true);
    expect(anjaliFlags.every((flag) => flag.status === "PENDING")).toBe(true);

    await analyzeApplicationDocuments(tashiApplication.id);
    const latestValidResult = await prisma.documentVerificationResult.findFirstOrThrow({ where: { uploadedDocumentId: tashiApplication.uploadedDocuments[0]!.id, createdAt: { gte: testStartedAt } }, orderBy: { createdAt: "desc" } });
    expect(latestValidResult.outcome).toBe(VerificationOutcome.PENDING);
  });
});
