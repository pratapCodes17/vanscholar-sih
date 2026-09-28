import { describe, expect, it } from "vitest";
import { createSubmittedApplicationPolicy } from "./policy-version";

describe("submitted scheme policy", () => {
  it("permanently preserves the version and rules that were active on submission", () => {
    const versionOne = {
      id: "nfst-v1",
      schemeId: "nfst",
      version: 1,
      rules: [{ ruleKey: "incomeLimit", value: 600000 }],
      requiredDocuments: [{ code: "ST_CERTIFICATE", isMandatory: true }],
    };

    const submitted = createSubmittedApplicationPolicy(versionOne);
    versionOne.rules[0].value = 800000;
    versionOne.requiredDocuments[0].isMandatory = false;

    expect(submitted.schemeVersionId).toBe("nfst-v1");
    expect(submitted.submittedPolicySnapshot).toEqual({
      version: 1,
      rules: [{ ruleKey: "incomeLimit", value: 600000 }],
      requiredDocuments: [{ code: "ST_CERTIFICATE", isMandatory: true }],
    });
  });
});
