import { loadEnvConfig } from "@next/env";
import { ApplicationStatus, DeficiencyStatus } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";
import { createPrismaClient } from "../../src/lib/db";

loadEnvConfig(process.cwd());
const prisma = createPrismaClient();
const studentEmail = "anjali.student@vanscholar.demo";
const studentPassword = "VanScholarDemo!2026";
let createdApplicationId: string | null = null;

async function signInStudent(page: Page) {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(studentEmail);
  await page.locator('input[name="password"]').fill(studentPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => new URL(url).pathname === "/student");
  const english = page.getByRole("button", { name: "English" });
  if (await english.getAttribute("aria-pressed") !== "true") {
    const updateLanguage = page.waitForResponse((response) => response.url().includes("/api/student/preferences") && response.status() === 200);
    await english.click();
    await updateLanguage;
  }
  await page.goto("/student");
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
}

async function resetSeedDeficiency() {
  const application = await prisma.application.findUniqueOrThrow({ where: { applicationNumber: "VS-NFST-2026-0001" } });
  await prisma.$transaction([
    prisma.application.update({ where: { id: application.id }, data: { status: ApplicationStatus.DEFICIENCY_RAISED } }),
    prisma.deficiencyRequest.updateMany({ where: { applicationId: application.id }, data: { status: DeficiencyStatus.OPEN, responseText: null, respondedAt: null } }),
  ]);
}

test.afterEach(async () => {
  if (createdApplicationId) await prisma.application.delete({ where: { id: createdApplicationId } }).catch(() => undefined);
  createdApplicationId = null;
});

test.afterAll(async () => {
  await prisma.$disconnect();
});

test("a student creates, saves, edits, uploads documents, and submits an application", async ({ page }) => {
  await signInStudent(page);
  await page.goto("/student/schemes/NFST");
  await page.getByRole("link", { name: "Start application" }).click();
  await page.getByRole("button", { name: "Start application" }).click();
  await page.waitForURL(/\/student\/applications\/[^/]+\/edit$/);
  createdApplicationId = page.url().split("/")[5] ?? null;

  await page.locator('input[name="programme"]').fill("PhD in Tribal Studies");
  await page.locator('input[name="studyLevel"]').fill("Doctoral");
  await page.locator('input[name="institutionName"]').fill("Ranchi University");
  await page.locator('textarea[name="purpose"]').fill("This support will fund my research and academic living expenses.");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("status")).toContainText("Draft saved");

  await page.getByRole("tab", { name: "2. Documents" }).click();
  const invalidResponse = page.waitForResponse((response) => response.url().includes("/documents") && response.status() === 400);
  await page.getByLabel("Upload document Scheduled Tribe certificate").setInputFiles({ name: "not-a-document.txt", mimeType: "text/plain", buffer: Buffer.from("not allowed") });
  await invalidResponse;
  await expect(page.getByText("Choose a PDF, JPG, or PNG")).toBeVisible();

  const requiredDocuments = ["Scheduled Tribe certificate", "Income certificate", "Research admission letter", "Postgraduate marksheets"];
  for (const documentName of requiredDocuments) {
    const response = page.waitForResponse((request) => request.url().includes("/documents") && request.status() === 201);
    await page.getByLabel(`Upload document ${documentName}`).setInputFiles({ name: `${documentName.replaceAll(" ", "-")}.pdf`, mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7\nvalid document") });
    await response;
  }
  await page.getByRole("tab", { name: "3. Review and submit" }).click();
  const submission = page.waitForResponse((response) => response.url().endsWith("/submit"));
  await page.getByRole("button", { name: "Submit application" }).click();
  expect((await submission).status()).toBe(200);
  await page.waitForURL(/\/student\/applications\/[^/]+$/);
  await expect(page.getByRole("heading", { name: "Application timeline" })).toBeVisible();
  await expect(page.getByText("Submitted", { exact: true }).first()).toBeVisible();
});

test("a student receives and responds to a deficiency request", async ({ page }) => {
  await resetSeedDeficiency();
  await signInStudent(page);
  await page.goto("/student/deficiencies");
  await expect(page.getByRole("heading", { name: "Action needed" })).toBeVisible();
  await page.locator("textarea").fill("I uploaded a current income certificate and checked all details.");
  await page.getByRole("button", { name: "Send response" }).click();
  await expect(page.getByRole("status")).toContainText("sent for officer review");
  const application = await prisma.application.findUniqueOrThrow({ where: { applicationNumber: "VS-NFST-2026-0001" }, include: { deficiencies: true } });
  expect(application.status).toBe(ApplicationStatus.RESUBMITTED);
  expect(application.deficiencies[0]?.status).toBe(DeficiencyStatus.RESPONDED);
  expect(application.deficiencies[0]?.responseText).toContain("current income certificate");
});

test("student panel works at a mobile width and supports keyboard navigation", async ({ page }) => {
  await signInStudent(page);
  await page.goto("/student");
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toBeVisible();
  const hasNoPageHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(hasNoPageHorizontalOverflow).toBe(true);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
});
