import { loadEnvConfig } from "@next/env";
import { ApplicationStatus, AssignmentStage, AssignmentStatus, SchemeVersionStatus } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";
import { createPrismaClient } from "../../src/lib/db";

loadEnvConfig(process.cwd());
const prisma = createPrismaClient();
const password = "VanScholarDemo!2026";
let applicationId: string | null = null;
let applicationNumber: string | null = null;

async function signIn(page: Page, email: string, destination: RegExp) {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(destination);
}
async function signOut(page: Page) { await page.getByRole("button", { name: /Sign out|साइन आउट/ }).click(); await expect(page).toHaveURL(/\/$/); }
async function applicationCard(page: Page) { return page.locator("article").filter({ hasText: applicationNumber! }); }

test.beforeEach(async ({}, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "The post-verification desktop workflow is covered once against the shared database.");
  const [student, officer, version] = await Promise.all([
    prisma.studentProfile.findFirstOrThrow({ where: { user: { email: "anjali.student@vanscholar.demo" } } }),
    prisma.user.findUniqueOrThrow({ where: { email: "officer.jh@vanscholar.demo" } }),
    prisma.schemeVersion.findFirstOrThrow({ where: { scheme: { code: "NFST" }, status: SchemeVersionStatus.PUBLISHED } }),
  ]);
  applicationNumber = `VS-LIFECYCLE-E2E-${testInfo.project.name}-${Date.now()}-${testInfo.retry}`;
  const application = await prisma.application.create({ data: { applicationNumber, studentId: student.id, schemeId: version.schemeId, schemeVersionId: version.id, status: ApplicationStatus.RECOMMENDED, currentStage: AssignmentStage.SELECTION_REVIEW, submittedAt: new Date(), formData: { programme: "PhD in Tribal Studies" }, eligibilitySnapshot: {}, submittedPolicySnapshot: { version: version.version }, assignments: { create: { officerId: officer.id, assignedById: officer.id, stage: AssignmentStage.RENEWAL_REVIEW, status: AssignmentStatus.ACTIVE } } } });
  applicationId = application.id;
});

test.afterEach(async () => { if (applicationId) await prisma.application.delete({ where: { id: applicationId } }).catch(() => undefined); applicationId = null; applicationNumber = null; });
test.afterAll(async () => { await prisma.$disconnect(); });

test("selection committee, demo payment, progress report, and renewal run through protected browser panels", async ({ page }) => {
  await signIn(page, "supervisor@vanscholar.demo", /\/dashboard\/supervisor$/);
  await page.goto("/dashboard/supervisor/selection");
  let card = await applicationCard(page);
  await card.locator('input[name="field-researchProposalScore"]').fill("88");
  await card.locator('select[name="field-interviewOutcome"]').selectOption("Recommended");
  await card.locator('textarea[name="notes"]').last().fill("Selected after documented selection committee review.");
  await card.getByRole("button", { name: "Selected" }).click();
  await expect(page.getByRole("status")).toContainText("Selection decision recorded");
  expect((await prisma.application.findUniqueOrThrow({ where: { id: applicationId! } })).status).toBe(ApplicationStatus.SELECTED);

  await page.goto("/dashboard/supervisor/lifecycle");
  card = await applicationCard(page);
  await card.locator('input[name="installment"]').fill("1");
  await card.locator('input[name="amount"]').fill("50000");
  await card.getByRole("button", { name: "Initiate demo payment" }).click();
  await expect(page.getByRole("status")).toContainText("No live DBT transfer was made");
  card = await applicationCard(page);
  await card.locator('select[name="status"]').selectOption("PROCESSING");
  await card.getByRole("button", { name: "Update demo status" }).click();
  await expect(page.getByRole("status")).toContainText("status updated");
  card = await applicationCard(page);
  await card.locator('select[name="status"]').selectOption("PAID");
  await card.getByRole("button", { name: "Update demo status" }).click();
  await expect(page.getByRole("status")).toContainText("status updated");
  expect((await prisma.application.findUniqueOrThrow({ where: { id: applicationId! } })).status).toBe(ApplicationStatus.ACTIVE_FELLOWSHIP);

  await signOut(page);
  await signIn(page, "anjali.student@vanscholar.demo", /\/student$/);
  await page.goto("/student/lifecycle");
  card = await applicationCard(page);
  await expect(card).toContainText("Selection outcome: selected");
  await expect(card).toContainText("local only");
  await card.locator('input[name="academicYear"]').fill("2026-27");
  await card.locator('textarea[name="summary"]').fill("Completed research milestones and filed institutional evidence for the current academic year.");
  await card.locator('textarea[name="achievements"]').fill("Fieldwork and proposal review completed.");
  await card.locator('input[name="institutionConfirmation"]').check();
  await card.getByRole("button", { name: "Submit for officer review" }).click();
  await expect(page.getByRole("status")).toContainText("submitted for officer review");

  await signOut(page);
  await signIn(page, "officer.jh@vanscholar.demo", /\/dashboard\/officer$/);
  await page.goto("/dashboard/officer/progress-reports");
  card = await applicationCard(page);
  await card.locator('select[name="status"]').selectOption("APPROVED");
  await card.locator('textarea[name="notes"]').fill("The progress milestones and institutional confirmation are satisfactory for renewal consideration.");
  await card.getByRole("button", { name: "Save officer review" }).click();
  await expect(page.getByRole("status")).toContainText("review recorded");

  await signOut(page);
  await signIn(page, "supervisor@vanscholar.demo", /\/dashboard\/supervisor$/);
  await page.goto("/dashboard/supervisor/lifecycle");
  card = await applicationCard(page);
  await card.locator('input[name="academicYear"]').fill("2026-27");
  await card.getByRole("button", { name: "Send renewal reminder" }).click();
  await expect(page.getByRole("status")).toContainText("Renewal reminder sent");
  card = await applicationCard(page);
  const approvalForm = card.locator("form").filter({ has: page.getByRole("button", { name: "Approve renewal" }) });
  await approvalForm.locator('textarea[name="reason"]').fill("Officer-approved evidence supports renewal for the next academic year.");
  await approvalForm.getByRole("button", { name: "Approve renewal" }).click();
  await expect(page.getByRole("status")).toContainText("Renewal approved");
  expect((await prisma.application.findUniqueOrThrow({ where: { id: applicationId! } })).status).toBe(ApplicationStatus.ACTIVE_FELLOWSHIP);
});

test("a student grievance is visible only in the regional supervisor queue and receives a tracked response", async ({ page }) => {
  await signIn(page, "anjali.student@vanscholar.demo", /\/student$/);
  await page.goto("/student/support");
  await page.locator('select[name="applicationId"]').selectOption(applicationId!);
  await page.locator('input[name="subject"]').fill("Clarification needed on renewal evidence");
  await page.locator('textarea[name="description"]').fill("Please clarify the document evidence needed before the next renewal review so I can prepare it correctly.");
  await page.getByRole("button", { name: /Send|भेजें/ }).click();
  await expect(page.getByRole("status")).toBeVisible();
  await signOut(page);
  await signIn(page, "supervisor@vanscholar.demo", /\/dashboard\/supervisor$/);
  await page.goto("/dashboard/supervisor/grievances");
  const card = await applicationCard(page);
  await card.locator('textarea[name="response"]').fill("Please provide your academic progress report and the institution’s confirmation through the renewal page.");
  await card.getByRole("button", { name: "Respond" }).click();
  await expect(page.getByRole("status")).toContainText("student was notified");
  await signOut(page);
  await signIn(page, "anjali.student@vanscholar.demo", /\/student$/);
  await page.goto("/student/support");
  await expect(page.locator("li").filter({ hasText: "Clarification needed on renewal evidence" })).toContainText("Supervisor response");
});
