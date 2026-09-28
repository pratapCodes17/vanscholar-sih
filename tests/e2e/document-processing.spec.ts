import { loadEnvConfig } from "@next/env";
import { ApplicationStatus, AssignmentStage, AssignmentStatus, DocumentStatus } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";
import { createPrismaClient } from "../../src/lib/db";

loadEnvConfig(process.cwd());
const prisma = createPrismaClient();
const officerEmail = "officer.jh@vanscholar.demo";
const demoPassword = "VanScholarDemo!2026";
let applicationId: string | null = null;
let applicationNumber: string | null = null;

async function signInOfficer(page: Page) {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(officerEmail);
  await page.locator('input[name="password"]').fill(demoPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => new URL(url).pathname === "/dashboard/officer");
}

test.beforeEach(async ({}, testInfo) => {
  const student = await prisma.studentProfile.findFirstOrThrow({ where: { user: { email: "anjali.student@vanscholar.demo" } } });
  const officer = await prisma.user.findUniqueOrThrow({ where: { email: officerEmail } });
  const version = await prisma.schemeVersion.findFirstOrThrow({ where: { scheme: { code: "NFST" } }, include: { requiredDocuments: true } });
  applicationNumber = `VS-DOC-${testInfo.project.name}-${Date.now()}-${testInfo.retry}`;
  const application = await prisma.application.create({ data: { applicationNumber, studentId: student.id, schemeId: version.schemeId, schemeVersionId: version.id, status: ApplicationStatus.SUBMITTED, currentStage: AssignmentStage.DOCUMENT_VERIFICATION, submittedAt: new Date(), formData: { programme: "PhD in Tribal Studies" }, assignments: { create: { officerId: officer.id, assignedById: officer.id, stage: AssignmentStage.DOCUMENT_VERIFICATION, status: AssignmentStatus.ACTIVE, reason: "Automated document-review test assignment" } } } });
  applicationId = application.id;
  const incomeDocument = version.requiredDocuments.find((document) => document.code === "INCOME_CERTIFICATE")!;
  await prisma.uploadedDocument.create({ data: { applicationId: application.id, requiredDocumentId: incomeDocument.id, documentType: "INCOME_CERTIFICATE", originalFileName: "expired-income-certificate.pdf", storageKey: `e2e/${application.id}/expired-income-certificate.pdf`, contentType: "application/pdf", sizeBytes: 128000, checksum: `e2e-${application.id}`, status: DocumentStatus.EXPIRED, issuedAt: new Date("2024-01-01"), expiresAt: new Date("2025-01-01") } });
});

test.afterEach(async () => {
  if (applicationId) await prisma.application.delete({ where: { id: applicationId } }).catch(() => undefined);
  applicationId = null;
  applicationNumber = null;
});

test.afterAll(async () => {
  await prisma.$disconnect();
});

test("an assigned officer reviews document flags and creates a plain-language student request", async ({ page }) => {
  await signInOfficer(page);
  await page.goto(`/officer/applications/${applicationId}/documents`);
  await expect(page.getByText("Local/demo OCR adapter — simulated extraction only")).toBeVisible();
  await expect(page.getByText("does not check any government database")).toBeVisible();

  const analysisResponse = page.waitForResponse((response) => response.url().includes("/document-analysis") && response.status() === 200);
  await page.getByRole("button", { name: "Run local document analysis" }).click();
  await analysisResponse;
  await expect(page.getByRole("status")).toContainText("completed");
  await expect(page.getByText("MISSING_DOCUMENT").first()).toBeVisible();
  await expect(page.getByText("DOCUMENT_EXPIRED").first()).toBeVisible();

  await page.getByRole("button", { name: "Accept flag and request student action" }).first().click();
  await expect(page.getByRole("status")).toContainText("student-friendly request");
  await page.getByRole("button", { name: "Dismiss flag" }).first().click();
  await expect(page.getByRole("status")).toContainText("dismissed");

  const flags = await prisma.documentReviewFlag.findMany({ where: { applicationId: applicationId! }, select: { status: true } });
  const auditActions = await prisma.auditLog.findMany({ where: { applicationId: applicationId! }, select: { action: true } });
  const deficiencies = await prisma.deficiencyRequest.count({ where: { applicationId: applicationId! } });
  expect(flags.some((flag) => flag.status === "ACCEPTED")).toBe(true);
  expect(flags.some((flag) => flag.status === "DISMISSED")).toBe(true);
  expect(auditActions.map((entry) => entry.action)).toEqual(expect.arrayContaining(["DOCUMENT_ANALYSIS.RUN", "DOCUMENT_FLAG.ACCEPTED", "DOCUMENT_FLAG.DISMISSED"]));
  expect(deficiencies).toBe(1);
});
