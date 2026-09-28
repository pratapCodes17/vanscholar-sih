import { loadEnvConfig } from "@next/env";
import { ApplicationStatus, Role, SchemeVersionStatus } from "@prisma/client";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { authorisePolicyVersion, createDraftVersion, getPublishedVersionForNewApplication, publishPolicyVersion, submitPolicyForReview } from "../lib/policy/admin-policy";
import { createPrismaClient } from "../lib/db";

loadEnvConfig(process.cwd());
const prisma = createPrismaClient();
let createdVersionId: string | null = null;
let createdApplicationId: string | null = null;

async function fixtures() {
  const [admin, nfst, existingApplication, student] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { email: "policy.admin@vanscholar.demo" } }),
    prisma.scholarshipScheme.findUniqueOrThrow({ where: { code: "NFST" }, include: { versions: { orderBy: { version: "asc" } } } }),
    prisma.application.findUniqueOrThrow({ where: { applicationNumber: "VS-NFST-2026-0001" } }),
    prisma.studentProfile.findFirstOrThrow({ where: { user: { email: "tashi.student@vanscholar.demo" } } }),
  ]);
  return { admin: { id: admin.id, role: admin.role }, nfst, existingApplication, student };
}

describe.sequential("ministry policy workflow", () => {
  it("creates a draft policy version and records the sensitive audit action", async () => {
    const { admin, nfst } = await fixtures();
    const draft = await createDraftVersion(admin, nfst.id);
    createdVersionId = draft.id;
    expect(draft.status).toBe(SchemeVersionStatus.DRAFT);
    expect(draft.version).toBe(2);
    expect(draft.eligibilityRules.length).toBeGreaterThan(0);
    const audit = await prisma.auditLog.findFirst({ where: { entityId: draft.id, action: "POLICY.VERSION_DRAFT_CREATED" } });
    expect(audit?.actorId).toBe(admin.id);
  });

  it("requires review and authorisation before publication", async () => {
    const { admin } = await fixtures();
    await expect(publishPolicyVersion(admin, createdVersionId!)).rejects.toThrow("must be authorised");
    await submitPolicyForReview(admin, createdVersionId!, "Reviewed against the updated fellowship guidance.");
    await authorisePolicyVersion(admin, createdVersionId!, "Authorised by the Ministry policy administrator.");
    const published = await publishPolicyVersion(admin, createdVersionId!, "Published for the next application intake.");
    expect(published.status).toBe(SchemeVersionStatus.PUBLISHED);
    const approvals = await prisma.schemeVersionApproval.findMany({ where: { schemeVersionId: createdVersionId! }, select: { action: true } });
    expect(approvals.map((approval) => approval.action)).toEqual(expect.arrayContaining(["SUBMITTED_FOR_REVIEW", "AUTHORISED", "PUBLISHED"]));
  });

  it("preserves a submitted application version while new applications use the newly published version", async () => {
    const { nfst, existingApplication, student } = await fixtures();
    const oldVersionId = nfst.versions.find((version) => version.version === 1)!.id;
    const unchanged = await prisma.application.findUniqueOrThrow({ where: { id: existingApplication.id } });
    expect(unchanged.schemeVersionId).toBe(oldVersionId);
    const current = await getPublishedVersionForNewApplication("NFST", new Date("2026-09-29T12:00:00.000Z"));
    expect(current?.id).toBe(createdVersionId);
    const fresh = await prisma.application.create({ data: { applicationNumber: `VS-POLICY-TEST-${Date.now()}`, studentId: student.id, schemeId: nfst.id, schemeVersionId: current!.id, status: ApplicationStatus.DRAFT, formData: {}, eligibilitySnapshot: {}, submittedPolicySnapshot: { version: current!.version } } });
    createdApplicationId = fresh.id;
    expect(fresh.schemeVersionId).toBe(createdVersionId);
    const originalAgain = await prisma.application.findUniqueOrThrow({ where: { id: existingApplication.id } });
    expect(originalAgain.schemeVersionId).toBe(oldVersionId);
  });

  it("rejects a verification officer attempting to create official policy", async () => {
    const officer = await prisma.user.findUniqueOrThrow({ where: { email: "officer.jh@vanscholar.demo" } });
    const { nfst } = await fixtures();
    await expect(createDraftVersion({ id: officer.id, role: Role.VERIFICATION_OFFICER }, nfst.id)).rejects.toThrow("Only Ministry policy administrators");
  });
});

afterEach(async () => {
  if (createdApplicationId) { await prisma.application.delete({ where: { id: createdApplicationId } }).catch(() => undefined); createdApplicationId = null; }
});
afterAll(async () => {
  if (createdVersionId) {
    const version = await prisma.schemeVersion.findUnique({ where: { id: createdVersionId } });
    if (version) {
      await prisma.application.deleteMany({ where: { schemeVersionId: createdVersionId } });
      await prisma.auditLog.deleteMany({ where: { entityId: createdVersionId } });
      await prisma.schemeVersion.delete({ where: { id: createdVersionId } });
      await prisma.schemeVersion.updateMany({ where: { schemeId: version.schemeId, version: 1 }, data: { status: SchemeVersionStatus.PUBLISHED } });
    }
  }
  await prisma.$disconnect();
});
