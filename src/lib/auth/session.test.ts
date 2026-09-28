import { beforeAll, describe, expect, it } from "vitest";

let createSessionToken: (typeof import("./session"))["createSessionToken"];
let verifySessionToken: (typeof import("./session"))["verifySessionToken"];

describe("signed sessions", () => {
  beforeAll(async () => {
    process.env.AUTH_SECRET = "test-secret-that-is-long-enough-for-session-signing";
    ({ createSessionToken, verifySessionToken } = await import("./session"));
  });

  it("restores the signed user and rejects a changed token", async () => {
    const user = { id: "user-1", email: "student@example.test", role: "STUDENT" as const };
    const token = await createSessionToken(user);

    await expect(verifySessionToken(token)).resolves.toEqual(user);
    await expect(verifySessionToken(`${token}changed`)).resolves.toBeNull();
  });
});
