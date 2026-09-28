import { loadEnvConfig } from "@next/env";
import { expect, test, type Page } from "@playwright/test";
import { createPrismaClient } from "../../src/lib/db";

loadEnvConfig(process.cwd());
const prisma = createPrismaClient();
const demoPassword = "VanScholarDemo!2026";

const accounts = [
  { email: "anjali.student@vanscholar.demo", heading: /Welcome back|वापसी पर स्वागत है/ },
  { email: "officer.jh@vanscholar.demo", heading: "Verification officer dashboard" },
  { email: "supervisor@vanscholar.demo", heading: "Supervisor dashboard" },
  { email: "policy.admin@vanscholar.demo", heading: "Ministry policy admin dashboard" },
];

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(demoPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => {
    const pathname = new URL(url).pathname;
    return pathname === "/student" || /^\/dashboard\/(officer|supervisor|admin)$/.test(pathname);
  });
}

test.afterAll(async () => {
  await prisma.$disconnect();
});

test("each role can sign in and sign out", async ({ page }) => {
  for (const account of accounts) {
    await signIn(page, account.email);
    await expect(page.getByRole("heading", { name: account.heading })).toBeVisible();
    await page.getByRole("button", { name: /Sign out|साइन आउट/ }).click();
    await expect(page).toHaveURL(/\/$/);
  }
});

test("unauthenticated users are redirected away from protected URLs", async ({ page }) => {
  await page.goto("/dashboard/admin");
  await expect(page).toHaveURL(/\/login\?returnTo=/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("a student cannot read another student's application", async ({ page }) => {
  const anjaliApplication = await prisma.application.findUniqueOrThrow({ where: { applicationNumber: "VS-NFST-2026-0001" }, select: { id: true } });
  const tashiApplication = await prisma.application.findUniqueOrThrow({ where: { applicationNumber: "VS-NOS-2026-0001" }, select: { id: true } });
  const tashiDocument = await prisma.uploadedDocument.findFirstOrThrow({
    where: { application: { applicationNumber: "VS-NOS-2026-0001" } },
    select: { id: true },
  });
  await signIn(page, "anjali.student@vanscholar.demo");

  const ownApplication = await page.evaluate(async (id) => {
    const response = await fetch(`/api/applications/${id}`);
    return { status: response.status, body: await response.json() };
  }, anjaliApplication.id);
  expect(ownApplication.status).toBe(200);

  const otherApplication = await page.evaluate(async (id) => {
    const response = await fetch(`/api/applications/${id}`);
    return { status: response.status, body: await response.json() };
  }, tashiApplication.id);
  expect(otherApplication.status).toBe(403);
  expect(otherApplication.body.error).toContain("do not have access");

  const otherDocument = await page.evaluate(async (id) => {
    const response = await fetch(`/api/documents/${id}`);
    return { status: response.status, body: await response.json() };
  }, tashiDocument.id);
  expect(otherDocument.status).toBe(403);
  expect(otherDocument.body.error).toContain("not authorised");
});

test("an officer cannot open the policy dashboard or call a policy write route", async ({ page }) => {
  await signIn(page, "officer.jh@vanscholar.demo");
  await page.goto("/dashboard/admin");
  await expect(page).toHaveURL(/\/forbidden$/);
  await expect(page.getByText("ACCESS DENIED")).toBeVisible();

  const policyWrite = await page.evaluate(async () => {
    const response = await fetch("/api/admin/schemes", { method: "POST" });
    return { status: response.status, body: await response.json() };
  });
  expect(policyWrite.status).toBe(403);
  expect(policyWrite.body.error).toContain("Only Ministry policy administrators");
});
