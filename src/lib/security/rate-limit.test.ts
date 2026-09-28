import { afterEach, describe, expect, it } from "vitest";
import { checkRateLimit, clearRateLimitsForTests } from "./rate-limit";

describe("rate limiting", () => {
  afterEach(clearRateLimitsForTests);

  it("allows requests until the configured limit and then reports a retry time", () => {
    const options = { limit: 2, windowMs: 60_000 };
    expect(checkRateLimit("login:person", options, 1_000)).toMatchObject({ allowed: true, remaining: 1 });
    expect(checkRateLimit("login:person", options, 1_001)).toMatchObject({ allowed: true, remaining: 0 });
    expect(checkRateLimit("login:person", options, 1_002)).toMatchObject({ allowed: false, retryAfterSeconds: 60 });
  });

  it("opens a fresh window after expiry", () => {
    const options = { limit: 1, windowMs: 1_000 };
    checkRateLimit("upload:person", options, 1_000);
    expect(checkRateLimit("upload:person", options, 2_000).allowed).toBe(true);
  });
});
