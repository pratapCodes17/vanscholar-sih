import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("password hashing", () => {
  it("stores a salted bcrypt hash and verifies only the original password", async () => {
    const password = "VanScholarDemo!2026";
    const passwordHash = await hashPassword(password);

    expect(passwordHash).not.toBe(password);
    await expect(verifyPassword(password, passwordHash)).resolves.toBe(true);
    await expect(verifyPassword("not-the-password", passwordHash)).resolves.toBe(false);
  });
});
