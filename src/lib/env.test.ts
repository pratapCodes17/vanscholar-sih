import { describe, expect, it } from "vitest";
import { z } from "zod";

describe("environment validation", () => {
  it("accepts a valid local public app URL", () => {
    expect(z.string().url().safeParse("http://localhost:3000").success).toBe(true);
  });
});
