import { NextResponse } from "next/server";
import { comparePolicySnapshots } from "@/lib/policy/admin-policy";
import { requirePolicyAdminApi } from "@/lib/policy/api";
import { prisma } from "@/lib/db";

const detail = { eligibilityRules: { orderBy: { displayOrder: "asc" as const } }, requiredDocuments: { orderBy: { displayOrder: "asc" as const } }, workflowStages: { orderBy: { displayOrder: "asc" as const } } };
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePolicyAdminApi("policy-version-compare"); if (!auth.session) return auth.response!;
  const { id } = await params; const candidate = await prisma.schemeVersion.findUnique({ where: { id }, include: detail });
  if (!candidate) return NextResponse.json({ error: "Policy version not found." }, { status: 404 });
  const baseId = new URL(request.url).searchParams.get("baseId");
  const base = baseId ? await prisma.schemeVersion.findUnique({ where: { id: baseId }, include: detail }) : await prisma.schemeVersion.findFirst({ where: { schemeId: candidate.schemeId, version: { lt: candidate.version } }, include: detail, orderBy: { version: "desc" } });
  if (!base) return NextResponse.json({ base: null, candidate: { id: candidate.id, version: candidate.version }, changes: [] });
  return NextResponse.json({ base: { id: base.id, version: base.version }, candidate: { id: candidate.id, version: candidate.version }, changes: comparePolicySnapshots(base, candidate) });
}
