import { NextResponse } from "next/server";
import { policyError, requirePolicyAdminApi } from "@/lib/policy/api";
import { schemeUpdateSchema } from "@/lib/policy/schemas";
import { prisma } from "@/lib/db";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePolicyAdminApi("scheme-detail"); if (!auth.session) return auth.response!;
  const { id } = await params;
  const scheme = await prisma.scholarshipScheme.findUnique({
    where: { id },
    include: {
      versions: {
        include: {
          eligibilityRules: { orderBy: { displayOrder: "asc" } },
          requiredDocuments: { orderBy: { displayOrder: "asc" } },
          workflowStages: { orderBy: { displayOrder: "asc" } },
          approvals: { include: { actionedBy: { select: { firstName: true, lastName: true, email: true } } }, orderBy: { createdAt: "asc" } },
        },
        orderBy: { version: "desc" },
      },
    },
  });
  if (!scheme || scheme.archivedAt) return NextResponse.json({ error: "Scheme not found." }, { status: 404 });
  return NextResponse.json({ scheme });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePolicyAdminApi("scheme-update"); if (!auth.session) return auth.response!;
  const parsed = schemeUpdateSchema.safeParse(await request.json().catch(() => null)); if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the scheme changes." }, { status: 400 });
  const { id } = await params;
  try {
    const current = await prisma.scholarshipScheme.findUnique({ where: { id } }); if (!current) return NextResponse.json({ error: "Scheme not found." }, { status: 404 });
    const scheme = await prisma.scholarshipScheme.update({ where: { id }, data: { title: parsed.data.title, shortTitle: parsed.data.shortTitle, description: parsed.data.description, category: parsed.data.category, isActive: parsed.data.isActive, archivedAt: parsed.data.archived === true ? new Date() : parsed.data.archived === false ? null : undefined } });
    await prisma.auditLog.create({ data: { actorId: auth.session.id, entityType: "ScholarshipScheme", entityId: id, action: "POLICY.SCHEME_UPDATED", before: { title: current.title, category: current.category, isActive: current.isActive }, after: { title: scheme.title, category: scheme.category, isActive: scheme.isActive } } });
    return NextResponse.json({ scheme });
  } catch (error) { return policyError(error); }
}
