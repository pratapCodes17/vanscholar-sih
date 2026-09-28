import { loadEnvConfig } from "@next/env";
import { expect, test, type Page } from "@playwright/test";
import { createPrismaClient } from "../../src/lib/db";

loadEnvConfig(process.cwd());
const prisma = createPrismaClient();
const password = "VanScholarDemo!2026";

async function signIn(page: Page, email: string, destination: RegExp) {
  await page.goto("/login"); await page.locator('input[name="email"]').fill(email); await page.locator('input[name="password"]').fill(password); await page.getByRole("button", { name: "Sign in" }).click(); await page.waitForURL(destination);
}
async function signOut(page: Page) { await page.getByRole("button", { name: /Sign out|साइन आउट/ }).click(); await expect(page).toHaveURL(/\/$/); }

test.afterAll(async () => { await prisma.$disconnect(); });

test("ministry analytics filters real aggregates, supports date ranges, and exports CSV", async ({ page }) => {
  await signIn(page, "policy.admin@vanscholar.demo", /\/dashboard\/admin$/); await page.goto("/admin/analytics");
  await expect(page.getByRole("heading", { name: "Operational insights" })).toBeVisible();
  await expect(page.locator("main").last()).not.toContainText("Anjali Soren");
  await page.locator('select[name="state"]').selectOption("Jharkhand"); await page.getByRole("button", { name: "Apply filters" }).click(); await expect(page).toHaveURL(/state=Jharkhand/);
  await expect(page.locator("article").filter({ hasText: "Applications in scope" })).toContainText("1");
  const exportResponse = await page.request.get("/api/admin/analytics/export?state=Jharkhand");
  expect(exportResponse.status()).toBe(200); expect(exportResponse.headers()["content-type"]).toContain("text/csv"); expect(await exportResponse.text()).toContain("Applications by state");
  await page.getByLabel("Created from").fill("2099-01-01"); await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.locator("article").filter({ hasText: "Applications in scope" })).toContainText("0");
});

test("officer sees only personal performance while a student is denied internal analytics", async ({ page }) => {
  await signIn(page, "officer.jh@vanscholar.demo", /\/dashboard\/officer$/); await page.goto("/dashboard/officer/analytics");
  await expect(page.getByRole("heading", { name: "Queue performance" })).toBeVisible(); await expect(page.getByRole("heading", { name: "Queue by workflow stage" })).toBeVisible();
  await signOut(page);
  const studentApplication = await prisma.application.findUniqueOrThrow({ where: { applicationNumber: "VS-NFST-2026-0001" } });
  await signIn(page, "anjali.student@vanscholar.demo", /\/student$/); await page.goto(`/student/applications/${studentApplication.id}`);
  await expect(page.locator("#application-health")).toContainText(/Action needed|कार्रवाई आवश्यक/); await expect(page.locator("main").last()).not.toContainText("risk score");
  await page.goto("/admin/analytics"); await expect(page).toHaveURL(/\/forbidden$/);
  const response = await page.request.get("/api/admin/analytics/export"); expect(response.status()).toBe(403);
});
