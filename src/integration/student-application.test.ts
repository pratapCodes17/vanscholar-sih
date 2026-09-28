import { loadEnvConfig } from "@next/env";
import { ApplicationStatus, SchemeVersionStatus } from "@prisma/client";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { createPrismaClient } from "../lib/db";

loadEnvConfig(process.cwd());
const prisma = createPrismaClient();
let temporaryApplicationId: string | null = null;

afterEach(async () => {
  if (temporaryApplicationId) await prisma.application.delete({ where: { id: temporaryApplicationId } });
  temporaryApplicationId = null;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("student application database integration", () => {
  it("persists a student draft and its audit history", async () => {
    const student = await prisma.studentProfile.findFirstOrThrow({ where: { user: { email: "anjali.student@vanscholar.demo" } } });
    const version = await prisma.schemeVersion.findFirstOrThrow({ where: { status: SchemeVersionStatus.PUBLISHED }, orderBy: { createdAt: "asc" } });
    const application = await prisma.application.create({
      data: {
        applicationNumber: `VS-TEST-${Date.now()}`,
        studentId: student.id,
        schemeId: version.schemeId,
        schemeVersionId: version.id,
        status: ApplicationStatus.DRAFT,
        formData: { programme: "Integration test programme" },
        auditEvents: { create: { actorId: student.userId, entityType: "Application", entityId: "integration-draft", action: "APPLICATION.DRAFT_CREATED" } },
      },
      include: { auditEvents: true },
    });
    temporaryApplicationId = application.id;

    expect(application.status).toBe(ApplicationStatus.DRAFT);
    expect(application.auditEvents).toHaveLength(1);
    expect(application.auditEvents[0]?.action).toBe("APPLICATION.DRAFT_CREATED");
  });
});
