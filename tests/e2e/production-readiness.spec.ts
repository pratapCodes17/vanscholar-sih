import { expect, test } from "@playwright/test";

test("the SIH demo is usable and production responses protect browser and API boundaries", async ({ page }) => {
  await page.goto("/demo");
  await expect(page.getByRole("heading", { name: "A guided, human-centred scholarship workflow demo." })).toBeVisible();
  await expect(page.locator("ol > li")).toHaveCount(9);
  await expect(page.getByText("VanScholarDemo!2026")).toBeVisible();

  const protection = await page.evaluate(async () => {
    const pageResponse = await fetch("/demo");
    const apiResponse = await fetch("/api/student/applications");
    return {
      csp: pageResponse.headers.get("content-security-policy"),
      frame: pageResponse.headers.get("x-frame-options"),
      apiStatus: apiResponse.status,
      apiBody: await apiResponse.json(),
    };
  });

  expect(protection.csp).toContain("frame-ancestors 'none'");
  expect(protection.frame).toBe("DENY");
  expect(protection.apiStatus).toBe(401);
  // Route-level errors deliberately keep a stable, plain-language JSON shape;
  // middleware errors additionally include an error code for cross-route cases.
  expect(protection.apiBody).toEqual({ error: "Sign in as a student to view applications." });
});
