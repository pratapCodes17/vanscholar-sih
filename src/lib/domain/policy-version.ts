export type VersionedPolicy = {
  id: string;
  schemeId: string;
  version: number;
  rules: ReadonlyArray<{ ruleKey: string; value: unknown }>;
  requiredDocuments: ReadonlyArray<{ code: string; isMandatory: boolean }>;
};

export type SubmittedApplicationPolicy = {
  schemeId: string;
  schemeVersionId: string;
  submittedPolicySnapshot: {
    version: number;
    rules: Array<{ ruleKey: string; value: unknown }>;
    requiredDocuments: Array<{ code: string; isMandatory: boolean }>;
  };
};

function copy<T>(value: T): T {
  return structuredClone(value);
}

/**
 * Captures the published policy used at submission time. Future policy edits
 * create a new SchemeVersion; they must never change this payload.
 */
export function createSubmittedApplicationPolicy(policy: VersionedPolicy): SubmittedApplicationPolicy {
  return {
    schemeId: policy.schemeId,
    schemeVersionId: policy.id,
    submittedPolicySnapshot: copy({
      version: policy.version,
      rules: policy.rules.map((rule) => ({ ...rule })),
      requiredDocuments: policy.requiredDocuments.map((document) => ({ ...document })),
    }),
  };
}
