import { expect, test } from "@playwright/test";

test("landing page introduces VanScholar and links to sign in", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Scholarships that move with every student." })).toBeVisible();
  await page.getByRole("link", { name: "Sign in to VanScholar" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});
