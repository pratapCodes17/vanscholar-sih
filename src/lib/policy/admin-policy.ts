import { AssignmentStage, PolicyApprovalAction, Prisma, Role, RuleOperator, SchemeVersionStatus } from "@/generated/prisma/client";
import { prisma } from "../db";

export type PolicyRuleInput = {
  ruleKey: string;
  label: string;
  operator: RuleOperator;
  value: Prisma.InputJsonValue;
  errorMessage: string;
  isMandatory: boolean;
  displayOrder: number;
};

export type PolicyDocumentInput = {
  code: string;
  name: string;
  description?: string | null;
  isMandatory: boolean;
  maximumAgeDays?: number | null;
  acceptedMimeTypes: string[];
  displayOrder: number;
};

export type PolicyStageInput = {
  stage: AssignmentStage;
  label: string;
  slaHours: number;
  displayOrder: number;
};

export type PolicyVersionInput = {
  policyReference?: string | null;
  effectiveFrom?: Date | null;
  effectiveTo?: Date | null;
  applicationOpenAt?: Date | null;
  applicationCloseAt?: Date | null;
  changeSummary?: string | null;
  rules: PolicyRuleInput[];
  documents: PolicyDocumentInput[];
  stages: PolicyStageInput[];
};

type PolicyActor = { id: string; role: Role };

function assertPolicyAdmin(actor: PolicyActor) {
  if (actor.role !== Role.MINISTRY_POLICY_ADMIN) {
    throw new Error("Only Ministry policy administrators can change official scheme rules.");
  }
}

function hasDuplicates(values: string[]) {
  return new Set(values.map((value) => value.toUpperCase())).size !== values.length;
}

function validatePolicyInput(input: PolicyVersionInput) {
  if (hasDuplicates(input.rules.map((rule) => rule.ruleKey))) throw new Error("Each eligibility rule key must be unique.");
  if (hasDuplicates(input.documents.map((document) => document.code))) throw new Error("Each required document code must be unique.");
  if (hasDuplicates(input.stages.map((stage) => stage.stage))) throw new Error("Each workflow stage can be configured once.");
  if (input.applicationOpenAt && input.applicationCloseAt && input.applicationCloseAt < input.applicationOpenAt) {
    throw new Error("Application close date must be after the opening date.");
  }
  if (input.effectiveFrom && input.effectiveTo && input.effectiveTo < input.effectiveFrom) {
    throw new Error("Policy effective end date must be after the effective start date.");
  }
}

function cleanPolicyInput(input: PolicyVersionInput): PolicyVersionInput {
  validatePolicyInput(input);
  return {
    ...input,
    rules: input.rules.map((rule, index) => ({ ...rule, ruleKey: rule.ruleKey.trim().toUpperCase(), label: rule.label.trim(), errorMessage: rule.errorMessage.trim(), displayOrder: index + 1 })),
    documents: input.documents.map((document, index) => ({ ...document, code: document.code.trim().toUpperCase(), name: document.name.trim(), description: document.description?.trim() || null, acceptedMimeTypes: document.acceptedMimeTypes.map((type) => type.trim()).filter(Boolean), displayOrder: index + 1 })),
    stages: input.stages.map((stage, index) => ({ ...stage, label: stage.label.trim(), displayOrder: index + 1 })),
  };
}

function asInputJson(value: Prisma.JsonValue): Prisma.InputJsonValue | typeof Prisma.JsonNull {
  return value === null ? Prisma.JsonNull : value as Prisma.InputJsonValue;
}

const versionDetail = {
  eligibilityRules: { orderBy: { displayOrder: "asc" as const } },
  requiredDocuments: { orderBy: { displayOrder: "asc" as const } },
  workflowStages: { orderBy: { displayOrder: "asc" as const } },
  selectionFields: { orderBy: { displayOrder: "asc" as const } },
} satisfies Prisma.SchemeVersionInclude;

export async function createSchemeWithDraft(actor: PolicyActor, scheme: { code: string; title: string; shortTitle?: string | null; description: string; category: string }, input: PolicyVersionInput) {
  assertPolicyAdmin(actor);
  const policy = cleanPolicyInput(input);
  const code = scheme.code.trim().toUpperCase();
  if (!/^[A-Z0-9_]{3,32}$/.test(code)) throw new Error("Use 3–32 uppercase letters, numbers, or underscores for the scheme code.");
  return prisma.$transaction(async (tx) => {
    const createdScheme = await tx.scholarshipScheme.create({ data: { code, title: scheme.title.trim(), shortTitle: scheme.shortTitle?.trim() || null, description: scheme.description.trim(), category: scheme.category.trim(), isActive: true } });
    const version = await tx.schemeVersion.create({ data: { schemeId: createdScheme.id, version: 1, status: SchemeVersionStatus.DRAFT, createdById: actor.id, policyReference: policy.policyReference?.trim() || null, effectiveFrom: policy.effectiveFrom, effectiveTo: policy.effectiveTo, applicationOpenAt: policy.applicationOpenAt, applicationCloseAt: policy.applicationCloseAt, changeSummary: policy.changeSummary?.trim() || "Initial policy draft.", eligibilityRules: { create: policy.rules }, requiredDocuments: { create: policy.documents }, workflowStages: { create: policy.stages } }, include: versionDetail });
    await tx.auditLog.create({ data: { actorId: actor.id, entityType: "ScholarshipScheme", entityId: createdScheme.id, action: "POLICY.SCHEME_CREATED", after: { code, title: createdScheme.title, version: 1 }, metadata: { schemeVersionId: version.id } } });
    await tx.auditLog.create({ data: { actorId: actor.id, entityType: "SchemeVersion", entityId: version.id, action: "POLICY.VERSION_DRAFT_CREATED", after: { version: 1, status: version.status, ruleCount: policy.rules.length, documentCount: policy.documents.length, stageCount: policy.stages.length } } });
    return { scheme: createdScheme, version };
  });
}

/** Clones the currently selected policy into a new mutable draft. Published versions remain immutable. */
export async function createDraftVersion(actor: PolicyActor, schemeId: string, sourceVersionId?: string) {
  assertPolicyAdmin(actor);
  return prisma.$transaction(async (tx) => {
    const scheme = await tx.scholarshipScheme.findUnique({ where: { id: schemeId }, include: { versions: { include: versionDetail, orderBy: { version: "desc" } } } });
    if (!scheme || scheme.archivedAt) throw new Error("The scholarship scheme was not found.");
    const source = sourceVersionId ? scheme.versions.find((version) => version.id === sourceVersionId) : scheme.versions.find((version) => version.status === SchemeVersionStatus.PUBLISHED) ?? scheme.versions[0];
    if (!source) throw new Error("This scheme has no policy version to copy.");
    const existingDraft = scheme.versions.find((version) => version.status === SchemeVersionStatus.DRAFT);
    if (existingDraft) throw new Error(`Version ${existingDraft.version} is already a draft. Edit or submit it for review before creating another draft.`);
    const nextVersion = Math.max(...scheme.versions.map((version) => version.version)) + 1;
    const draft = await tx.schemeVersion.create({ data: { schemeId, version: nextVersion, status: SchemeVersionStatus.DRAFT, createdById: actor.id, policyReference: source.policyReference, effectiveFrom: source.effectiveFrom, effectiveTo: source.effectiveTo, applicationOpenAt: source.applicationOpenAt, applicationCloseAt: source.applicationCloseAt, changeSummary: `Draft copied from version ${source.version}.`, eligibilityRules: { create: source.eligibilityRules.map((rule) => ({ ruleKey: rule.ruleKey, label: rule.label, operator: rule.operator, value: asInputJson(rule.value), errorMessage: rule.errorMessage, isMandatory: rule.isMandatory, displayOrder: rule.displayOrder })) }, requiredDocuments: { create: source.requiredDocuments.map((document) => ({ code: document.code, name: document.name, description: document.description, isMandatory: document.isMandatory, maximumAgeDays: document.maximumAgeDays, acceptedMimeTypes: document.acceptedMimeTypes, displayOrder: document.displayOrder })) }, workflowStages: { create: source.workflowStages.map((stage) => ({ stage: stage.stage, label: stage.label, slaHours: stage.slaHours, displayOrder: stage.displayOrder })) }, selectionFields: { create: source.selectionFields.map((field) => ({ fieldKey: field.fieldKey, label: field.label, type: field.type, isRequired: field.isRequired, options: asInputJson(field.options), displayOrder: field.displayOrder })) } }, include: versionDetail });
    await tx.auditLog.create({ data: { actorId: actor.id, entityType: "SchemeVersion", entityId: draft.id, action: "POLICY.VERSION_DRAFT_CREATED", before: { sourceVersionId: source.id, sourceVersion: source.version }, after: { version: draft.version, status: draft.status }, metadata: { schemeId } } });
    return draft;
  });
}

export async function updateDraftVersion(actor: PolicyActor, versionId: string, input: PolicyVersionInput) {
  assertPolicyAdmin(actor);
  const policy = cleanPolicyInput(input);
  return prisma.$transaction(async (tx) => {
    const current = await tx.schemeVersion.findUnique({ where: { id: versionId }, include: versionDetail });
    if (!current) throw new Error("Policy version not found.");
    if (current.status !== SchemeVersionStatus.DRAFT) throw new Error("Only a Draft policy version can be edited. Create a new draft to change published policy.");
    const updated = await tx.schemeVersion.update({ where: { id: versionId }, data: { policyReference: policy.policyReference?.trim() || null, effectiveFrom: policy.effectiveFrom, effectiveTo: policy.effectiveTo, applicationOpenAt: policy.applicationOpenAt, applicationCloseAt: policy.applicationCloseAt, changeSummary: policy.changeSummary?.trim() || null, eligibilityRules: { deleteMany: {}, create: policy.rules }, requiredDocuments: { deleteMany: {}, create: policy.documents }, workflowStages: { deleteMany: {}, create: policy.stages } }, include: versionDetail });
    await tx.auditLog.create({ data: { actorId: actor.id, entityType: "SchemeVersion", entityId: versionId, action: "POLICY.VERSION_DRAFT_UPDATED", before: policySummary(current), after: policySummary(updated) } });
    return updated;
  });
}

export async function submitPolicyForReview(actor: PolicyActor, versionId: string, notes?: string) {
  return transitionPolicyVersion(actor, versionId, SchemeVersionStatus.DRAFT, SchemeVersionStatus.UNDER_REVIEW, PolicyApprovalAction.SUBMITTED_FOR_REVIEW, "POLICY.VERSION_SUBMITTED_FOR_REVIEW", notes);
}

export async function authorisePolicyVersion(actor: PolicyActor, versionId: string, notes?: string) {
  return transitionPolicyVersion(actor, versionId, SchemeVersionStatus.UNDER_REVIEW, SchemeVersionStatus.AUTHORISED, PolicyApprovalAction.AUTHORISED, "POLICY.VERSION_AUTHORISED", notes);
}

async function transitionPolicyVersion(actor: PolicyActor, versionId: string, expected: SchemeVersionStatus, next: SchemeVersionStatus, approvalAction: PolicyApprovalAction, auditAction: string, notes?: string) {
  assertPolicyAdmin(actor);
  return prisma.$transaction(async (tx) => {
    const current = await tx.schemeVersion.findUnique({ where: { id: versionId } });
    if (!current) throw new Error("Policy version not found.");
    if (current.status !== expected) throw new Error(`This action requires a ${expected.replaceAll("_", " ").toLowerCase()} policy version.`);
    const now = new Date();
    const version = await tx.schemeVersion.update({ where: { id: versionId }, data: { status: next, ...(next === SchemeVersionStatus.AUTHORISED ? { approvedAt: now } : {}) } });
    await tx.schemeVersionApproval.create({ data: { schemeVersionId: versionId, action: approvalAction, actionedById: actor.id, notes: notes?.trim() || null } });
    await tx.auditLog.create({ data: { actorId: actor.id, entityType: "SchemeVersion", entityId: versionId, action: auditAction, before: { status: current.status }, after: { status: next }, metadata: { notes: notes?.trim() || null } } });
    return version;
  });
}

export async function publishPolicyVersion(actor: PolicyActor, versionId: string, notes?: string) {
  assertPolicyAdmin(actor);
  return prisma.$transaction(async (tx) => {
    const version = await tx.schemeVersion.findUnique({ where: { id: versionId }, include: { approvals: true } });
    if (!version) throw new Error("Policy version not found.");
    if (version.status !== SchemeVersionStatus.AUTHORISED) throw new Error("A policy version must be authorised before it can be published.");
    if (!version.approvals.some((approval) => approval.action === PolicyApprovalAction.AUTHORISED)) throw new Error("No authorised approval action exists for this policy version.");
    const now = new Date();
    await tx.schemeVersion.updateMany({ where: { schemeId: version.schemeId, status: SchemeVersionStatus.PUBLISHED, id: { not: version.id } }, data: { status: SchemeVersionStatus.RETIRED } });
    const published = await tx.schemeVersion.update({ where: { id: version.id }, data: { status: SchemeVersionStatus.PUBLISHED, publishedAt: now } });
    await tx.schemeVersionApproval.create({ data: { schemeVersionId: version.id, action: PolicyApprovalAction.PUBLISHED, actionedById: actor.id, notes: notes?.trim() || null } });
    await tx.auditLog.create({ data: { actorId: actor.id, entityType: "SchemeVersion", entityId: version.id, action: "POLICY.VERSION_PUBLISHED", before: { status: version.status }, after: { status: SchemeVersionStatus.PUBLISHED, publishedAt: now }, metadata: { notes: notes?.trim() || null, retiredOtherVersions: true } } });
    return published;
  });
}

export async function getPublishedVersionForNewApplication(schemeCode: string, at = new Date()) {
  return prisma.schemeVersion.findFirst({
    where: { scheme: { code: schemeCode, isActive: true, archivedAt: null }, status: SchemeVersionStatus.PUBLISHED, OR: [{ applicationOpenAt: null }, { applicationOpenAt: { lte: at } }], AND: [{ OR: [{ applicationCloseAt: null }, { applicationCloseAt: { gte: at } }] }] },
    orderBy: [{ publishedAt: "desc" }, { version: "desc" }],
    include: { scheme: true, ...versionDetail },
  });
}

export type PolicyDifference = { kind: "rule" | "document" | "stage" | "setting"; key: string; change: "added" | "removed" | "changed"; before?: unknown; after?: unknown };

export function comparePolicySnapshots(base: { policyReference: string | null; effectiveFrom: Date | null; effectiveTo: Date | null; applicationOpenAt: Date | null; applicationCloseAt: Date | null; eligibilityRules: Array<{ ruleKey: string; label: string; operator: RuleOperator; value: unknown; errorMessage: string; isMandatory: boolean }>; requiredDocuments: Array<{ code: string; name: string; description: string | null; isMandatory: boolean; maximumAgeDays: number | null; acceptedMimeTypes: string[] }>; workflowStages: Array<{ stage: AssignmentStage; label: string; slaHours: number }> }, candidate: { policyReference: string | null; effectiveFrom: Date | null; effectiveTo: Date | null; applicationOpenAt: Date | null; applicationCloseAt: Date | null; eligibilityRules: Array<{ ruleKey: string; label: string; operator: RuleOperator; value: unknown; errorMessage: string; isMandatory: boolean }>; requiredDocuments: Array<{ code: string; name: string; description: string | null; isMandatory: boolean; maximumAgeDays: number | null; acceptedMimeTypes: string[] }>; workflowStages: Array<{ stage: AssignmentStage; label: string; slaHours: number }> }): PolicyDifference[] {
  const changes: PolicyDifference[] = [];
  for (const key of ["policyReference", "effectiveFrom", "effectiveTo", "applicationOpenAt", "applicationCloseAt"] as const) {
    const before = base[key] instanceof Date ? base[key]?.toISOString() : base[key]; const after = candidate[key] instanceof Date ? candidate[key]?.toISOString() : candidate[key];
    if (JSON.stringify(before) !== JSON.stringify(after)) changes.push({ kind: "setting", key, change: "changed", before, after });
  }
  const compareCollection = <T extends Record<string, unknown>>(kind: PolicyDifference["kind"], keyField: keyof T, beforeItems: T[], afterItems: T[]) => {
    const beforeMap = new Map(beforeItems.map((item) => [String(item[keyField]), item])); const afterMap = new Map(afterItems.map((item) => [String(item[keyField]), item]));
    for (const [key, before] of beforeMap) { const after = afterMap.get(key); if (!after) changes.push({ kind, key, change: "removed", before }); else if (JSON.stringify(before) !== JSON.stringify(after)) changes.push({ kind, key, change: "changed", before, after }); }
    for (const [key, after] of afterMap) if (!beforeMap.has(key)) changes.push({ kind, key, change: "added", after });
  };
  compareCollection("rule", "ruleKey", base.eligibilityRules, candidate.eligibilityRules);
  compareCollection("document", "code", base.requiredDocuments, candidate.requiredDocuments);
  compareCollection("stage", "stage", base.workflowStages, candidate.workflowStages);
  return changes;
}

function policySummary(version: { policyReference: string | null; applicationOpenAt: Date | null; applicationCloseAt: Date | null; changeSummary: string | null; eligibilityRules: unknown[]; requiredDocuments: unknown[]; workflowStages: unknown[] }) {
  return { policyReference: version.policyReference, applicationOpenAt: version.applicationOpenAt, applicationCloseAt: version.applicationCloseAt, changeSummary: version.changeSummary, ruleCount: version.eligibilityRules.length, documentCount: version.requiredDocuments.length, stageCount: version.workflowStages.length };
}
