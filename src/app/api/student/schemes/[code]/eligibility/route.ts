import { SchemeVersionStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getStudentApiSession } from "@/lib/student/access";
import { evaluatePreliminaryEligibility } from "@/lib/student/eligibility";
import { preliminaryEligibilitySchema } from "@/lib/student/schemas";

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const session = await getStudentApiSession();
  if (!session) return NextResponse.json({ error: "Sign in as a student to check a scheme." }, { status: 401 });
  const parsed = preliminaryEligibilitySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Answer all three questions before checking." }, { status: 400 });
  const { code } = await params;
  const scheme = await prisma.scholarshipScheme.findUnique({
    where: { code },
    include: { versions: { where: { status: SchemeVersionStatus.PUBLISHED }, include: { eligibilityRules: { orderBy: { displayOrder: "asc" } } }, orderBy: { version: "desc" }, take: 1 } },
  });
  const version = scheme?.versions[0];
  if (!scheme || !version) return NextResponse.json({ error: "This scheme is not currently available." }, { status: 404 });
  const result = evaluatePreliminaryEligibility(version.eligibilityRules, parsed.data);
  await prisma.auditLog.create({ data: { actorId: session.id, entityType: "ScholarshipScheme", entityId: scheme.id, action: "STUDENT.PRELIMINARY_ELIGIBILITY_CHECKED", metadata: { schemeVersionId: version.id, answers: parsed.data, mayProceed: result.mayProceed, finalDecision: "OFFICER_REQUIRED" } } });
  return NextResponse.json({ ...result, schemeCode: scheme.code, schemeVersionId: version.id, finalDecision: "An authorised officer makes the final eligibility decision." });
}
