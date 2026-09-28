import { NextResponse } from "next/server";
import { requirePolicyAdminApi } from "@/lib/policy/api";
import { prisma } from "@/lib/db";

function auditWhere(url: URL) {
  const q = url.searchParams.get("q")?.trim(); const action = url.searchParams.get("action")?.trim(); const entityType = url.searchParams.get("entityType")?.trim();
  return { ...(action ? { action: { contains: action, mode: "insensitive" as const } } : {}), ...(entityType ? { entityType } : {}), ...(q ? { OR: [{ action: { contains: q, mode: "insensitive" as const } }, { entityType: { contains: q, mode: "insensitive" as const } }, { entityId: { contains: q, mode: "insensitive" as const } }, { actor: { is: { email: { contains: q, mode: "insensitive" as const } } } }] } : {}) };
}
export async function GET(request: Request) {
  const auth = await requirePolicyAdminApi("audit-explorer"); if (!auth.session) return auth.response!;
  const url = new URL(request.url); const take = Math.min(Math.max(Number(url.searchParams.get("take") ?? 100), 1), 500);
  const logs = await prisma.auditLog.findMany({ where: auditWhere(url), include: { actor: { select: { firstName: true, lastName: true, email: true, role: true } } }, orderBy: { createdAt: "desc" }, take });
  return NextResponse.json({ logs });
}
