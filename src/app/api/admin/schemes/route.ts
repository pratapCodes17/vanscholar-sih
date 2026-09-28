import { NextResponse } from "next/server";
import { createSchemeWithDraft } from "@/lib/policy/admin-policy";
import { requirePolicyAdminApi, policyError } from "@/lib/policy/api";
import { schemeCreateSchema, toPolicyVersionInput } from "@/lib/policy/schemas";
import { prisma } from "@/lib/db";

export async function GET() {
  const auth = await requirePolicyAdminApi("scheme-list"); if (!auth.session) return auth.response!;
  const schemes = await prisma.scholarshipScheme.findMany({ where: { archivedAt: null }, include: { versions: { orderBy: { version: "desc" }, select: { id: true, version: true, status: true, publishedAt: true, changeSummary: true } }, _count: { select: { applications: true } } }, orderBy: { title: "asc" } });
  return NextResponse.json({ schemes });
}

export async function POST(request: Request) {
  const auth = await requirePolicyAdminApi("scheme-create"); if (!auth.session) return auth.response!;
  const parsed = schemeCreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the scheme details." }, { status: 400 });
  try { const created = await createSchemeWithDraft(auth.session, parsed.data, toPolicyVersionInput(parsed.data.policy)); return NextResponse.json({ scheme: created.scheme, version: created.version }, { status: 201 }); } catch (error) { return policyError(error); }
}
