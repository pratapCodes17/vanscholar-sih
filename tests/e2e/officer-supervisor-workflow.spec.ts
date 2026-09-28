import { loadEnvConfig } from "@next/env";
import { ApplicationStatus, AssignmentStage, AssignmentStatus, Role } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";
import { createPrismaClient } from "../../src/lib/db";

loadEnvConfig(process.cwd());
const prisma = createPrismaClient();
const password = "VanScholarDemo!2026";
let applicationId: string | null = null;
let applicationNumber: string | null = null;
let backupOfficerId: string | null = null;

async function signIn(page: Page, email: string, destination: RegExp) {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(destination);
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: /Sign out|साइन आउट/ }).click();
  await expect(page).toHaveURL(/\/$/);
}

test.beforeEach(async ({}, testInfo) => {
  const [student, officer, version] = await Promise.all([
    prisma.studentProfile.findFirstOrThrow({ where: { user: { email: "anjali.student@vanscholar.demo" } } }),
    prisma.user.findUniqueOrThrow({ where: { email: "officer.jh@vanscholar.demo" } }),
    prisma.schemeVersion.findFirstOrThrow({ where: { scheme: { code: "NFST" } } }),
  ]);
  applicationNumber = `VS-OFFICER-${testInfo.project.name}-${Date.now()}-${testInfo.retry}`;
  const application = await prisma.application.create({ data: { applicationNumber, studentId: student.id, schemeId: version.schemeId, schemeVersionId: version.id, status: ApplicationStatus.ASSIGNED, currentStage: AssignmentStage.DOCUMENT_VERIFICATION, submittedAt: new Date(), formData: { programme: "PhD in Tribal Studies", studyLevel: "Doctoral" }, assignments: { create: { officerId: officer.id, assignedById: officer.id, stage: AssignmentStage.DOCUMENT_VERIFICATION, status: AssignmentStatus.ACTIVE, dueAt: new Date(Date.now() + 86400000), reason: "Workflow browser-test assignment" } } } });
  applicationId = application.id;
});

test.afterEach(async ({ page }) => {
  // Finish browser navigation before removing the temporary case so a server
  // render cannot observe a deliberately deleted fixture mid-query.
  await page.goto("/");
  if (applicationId) await prisma.application.delete({ where: { id: applicationId } }).catch(() => undefined);
  if (backupOfficerId) {
    await prisma.notification.deleteMany({ where: { recipientId: backupOfficerId } });
    await prisma.officerAvailability.deleteMany({ where: { officerId: backupOfficerId } });
    await prisma.user.delete({ where: { id: backupOfficerId } }).catch(() => undefined);
  }
  applicationId = null; applicationNumber = null; backupOfficerId = null;
});

test.afterAll(async () => {
  await prisma.$disconnect();
});

test("an officer raises a deficiency, the student resubmits, and the officer resumes verification", async ({ page }) => {
  await signIn(page, "officer.jh@vanscholar.demo", /\/dashboard\/officer$/);
  await page.goto(`/officer/applications/${applicationId}`);
  await expect(page.getByRole("heading", { name: "Applicant profile and application" })).toBeVisible();
  await page.getByLabel("Action").selectOption("RAISE_DEFICIENCY");
  await page.getByLabel("Student-facing title").fill("Please upload a current income certificate");
  await page.getByLabel("Student-facing message").fill("Please upload a current income certificate so an authorised officer can complete the review.");
  await page.getByRole("button", { name: "Save officer action" }).click();
  await expect(page.getByRole("status")).toContainText("deficiency request was created");
  const deficiency = await prisma.deficiencyRequest.findFirstOrThrow({ where: { applicationId: applicationId!, status: "OPEN" } });
  expect((await prisma.application.findUniqueOrThrow({ where: { id: applicationId! } })).status).toBe(ApplicationStatus.DEFICIENCY_RAISED);

  await signOut(page);
  await signIn(page, "anjali.student@vanscholar.demo", /\/student$/);
  await page.goto("/student/deficiencies");
  const request = page.locator("li").filter({ hasText: applicationNumber! });
  await request.locator("textarea").fill("I uploaded a newly issued income certificate and verified every application detail.");
  await request.getByRole("button", { name: /Send response|उत्तर भेजें/ }).click();
  await expect(request.getByRole("status")).toContainText(/sent for officer review|अधिकारी समीक्षा/);
  expect((await prisma.application.findUniqueOrThrow({ where: { id: applicationId! } })).status).toBe(ApplicationStatus.RESUBMITTED);
  expect((await prisma.deficiencyRequest.findUniqueOrThrow({ where: { id: deficiency.id } })).status).toBe("RESPONDED");

  await signOut(page);
  await signIn(page, "officer.jh@vanscholar.demo", /\/dashboard\/officer$/);
  await page.goto(`/officer/applications/${applicationId}`);
  await page.getByLabel("Action").selectOption("VERIFY");
  await page.getByRole("button", { name: "Save officer action" }).click();
  await expect(page.getByRole("status")).toContainText("Verification started");
  expect((await prisma.application.findUniqueOrThrow({ where: { id: applicationId! } })).status).toBe(ApplicationStatus.UNDER_VERIFICATION);
});

test("a supervisor reassigns an authorised case with an audit reason", async ({ page }, testInfo) => {
  const backup = await prisma.user.create({ data: { email: `backup.officer.${testInfo.project.name}.${Date.now()}@demo.local`, passwordHash: "test", role: Role.VERIFICATION_OFFICER, firstName: "Backup", lastName: "Officer", state: "Jharkhand" } });
  backupOfficerId = backup.id;
  await prisma.officerAvailability.create({ data: { officerId: backup.id, state: "Jharkhand", district: "Ranchi", schemeCode: "NFST", stage: AssignmentStage.DOCUMENT_VERIFICATION, capacity: 10, isAvailable: true } });
  await signIn(page, "supervisor@vanscholar.demo", /\/dashboard\/supervisor$/);
  const caseItem = page.locator("li").filter({ hasText: applicationNumber! });
  await caseItem.getByLabel("Reassign to").selectOption(backup.id);
  await caseItem.getByLabel("Mandatory reason").fill("Move this case to the available backup officer to balance the regional workload.");
  const reassignmentResponse = page.waitForResponse((response) => response.url().includes("/reassign") && response.request().method() === "POST");
  await caseItem.getByRole("button", { name: "Reassign case" }).click();
  expect((await reassignmentResponse).status()).toBe(200);
  const reassigned = await prisma.officerAssignment.findFirstOrThrow({ where: { applicationId: applicationId!, officerId: backup.id, status: AssignmentStatus.ACTIVE } });
  const audit = await prisma.auditLog.findFirstOrThrow({ where: { applicationId: applicationId!, action: "ASSIGNMENT.REASSIGNED" } });
  expect(reassigned.reason).toContain("balance the regional workload");
  expect(audit.metadata).toMatchObject({ reason: "Move this case to the available backup officer to balance the regional workload." });
});
