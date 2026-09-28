import { describe, expect, it } from "vitest";
import { createPasswordResetToken, hashResetToken } from "./reset";

describe("password reset tokens", () => {
  it("returns an opaque raw token but stores a non-reversible hash", () => {
    const { token, tokenHash } = createPasswordResetToken();

    expect(token).toHaveLength(43);
    expect(tokenHash).not.toBe(token);
    expect(hashResetToken(token)).toBe(tokenHash);
  });
});
