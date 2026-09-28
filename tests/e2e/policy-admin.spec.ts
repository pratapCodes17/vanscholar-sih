import { loadEnvConfig } from "@next/env";
import { SchemeVersionStatus } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";
import { createPrismaClient } from "../../src/lib/db";

loadEnvConfig(process.cwd());
const prisma = createPrismaClient();
const password = "VanScholarDemo!2026";
let draftVersionId: string | null = null;
let createdApplicationId: string | null = null;

async function signIn(page: Page, email: string, destination: RegExp) {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(destination);
}

test("a ministry admin governs a policy version while officer access is denied and old applications remain unchanged", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "This shared-database policy workflow runs once on desktop Chromium.");
  const [nfst, existing] = await Promise.all([
    prisma.scholarshipScheme.findUniqueOrThrow({ where: { code: "NFST" }, include: { versions: { orderBy: { version: "asc" } } } }),
    prisma.application.findUniqueOrThrow({ where: { applicationNumber: "VS-NFST-2026-0001" } }),
  ]);
  const originalVersionId = nfst.versions[0]!.id;
  await signIn(page, "officer.jh@vanscholar.demo", /\/dashboard\/officer$/);
  const denial = await page.evaluate(async () => { const response = await fetch("/api/admin/schemes", { method: "POST" }); return { status: response.status, body: await response.json() }; });
  expect(denial.status).toBe(403);
  expect(denial.body.error).toContain("Only Ministry policy administrators");
  await page.getByRole("button", { name: /Sign out/ }).click();
  await signIn(page, "policy.admin@vanscholar.demo", /\/dashboard\/admin$/);
  await page.goto(`/admin/schemes/${nfst.id}`);
  await page.getByRole("button", { name: "Create next Draft version" }).click();
  await page.waitForURL(/\/admin\/versions\/[^/]+\/edit$/);
  draftVersionId = new URL(page.url()).pathname.split("/")[3] ?? null;
  await expect(page.getByRole("heading", { name: "Official policy rule builder" })).toBeVisible();
  await page.getByLabel("Change summary").fill("Updated NFST policy for the next official intake.");
  await page.getByRole("button", { name: "Save Draft policy" }).click();
  await expect(page.getByRole("status")).toContainText("Draft policy version saved");
  await page.goto(`/admin/schemes/${nfst.id}`);
  await page.getByRole("button", { name: "Send for review" }).click();
  await expect(page.getByRole("button", { name: "Authorise policy" })).toBeVisible();
  await page.getByRole("button", { name: "Authorise policy" }).click();
  await expect(page.getByRole("button", { name: "Publish policy" })).toBeVisible();
  await page.getByRole("button", { name: "Publish policy" }).click();
  await expect(page.getByText("This version is publicly active for new applications.")).toBeVisible();
  const oldApplication = await prisma.application.findUniqueOrThrow({ where: { id: existing.id } });
  expect(oldApplication.schemeVersionId).toBe(originalVersionId);
  await page.getByRole("button", { name: /Sign out/ }).click();
  await signIn(page, "anjali.student@vanscholar.demo", /\/student$/);
  const start = await page.evaluate(async () => { const response = await fetch("/api/student/applications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ schemeCode: "NFST" }) }); return { status: response.status, body: await response.json() }; });
  expect(start.status).toBe(201);
  createdApplicationId = start.body.application.id;
  const newApplication = await prisma.application.findUniqueOrThrow({ where: { id: createdApplicationId } });
  expect(newApplication.schemeVersionId).toBe(draftVersionId);
});

test.afterAll(async () => {
  if (createdApplicationId) await prisma.application.delete({ where: { id: createdApplicationId } }).catch(() => undefined);
  if (draftVersionId) {
    const version = await prisma.schemeVersion.findUnique({ where: { id: draftVersionId } });
    if (version) {
      await prisma.application.deleteMany({ where: { schemeVersionId: draftVersionId } });
      await prisma.auditLog.deleteMany({ where: { entityId: draftVersionId } });
      await prisma.schemeVersion.delete({ where: { id: draftVersionId } });
      await prisma.schemeVersion.updateMany({ where: { schemeId: version.schemeId, version: 1 }, data: { status: SchemeVersionStatus.PUBLISHED } });
    }
  }
  await prisma.$disconnect();
});
