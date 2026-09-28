import { describe, expect, it } from "vitest";
import { isAllowedUpload, maximumUploadBytes } from "./upload";

describe("document upload validation", () => {
  it("allows a small valid PDF and rejects invalid type, content, and size", () => {
    const validPdf = Buffer.from("%PDF-1.7\nexample");
    expect(isAllowedUpload("application/pdf", validPdf.length, validPdf)).toBe(true);
    expect(isAllowedUpload("text/plain", 5, Buffer.from("hello"))).toBe(false);
    expect(isAllowedUpload("application/pdf", 5, Buffer.from("hello"))).toBe(false);
    expect(isAllowedUpload("application/pdf", maximumUploadBytes + 1, validPdf)).toBe(false);
  });
});
