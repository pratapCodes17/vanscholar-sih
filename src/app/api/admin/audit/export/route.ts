import { requirePolicyAdminApi } from "@/lib/policy/api";
import { prisma } from "@/lib/db";

function csv(value: unknown) { const text = value === null || value === undefined ? "" : typeof value === "string" ? value : JSON.stringify(value); return `"${text.replaceAll('"', '""')}"`; }
export async function GET(request: Request) {
  const auth = await requirePolicyAdminApi("audit-export"); if (!auth.session) return auth.response!;
  const url = new URL(request.url); const q = url.searchParams.get("q")?.trim(); const action = url.searchParams.get("action")?.trim(); const entityType = url.searchParams.get("entityType")?.trim();
  const where = { ...(action ? { action: { contains: action, mode: "insensitive" as const } } : {}), ...(entityType ? { entityType } : {}), ...(q ? { OR: [{ action: { contains: q, mode: "insensitive" as const } }, { entityType: { contains: q, mode: "insensitive" as const } }, { entityId: { contains: q, mode: "insensitive" as const } }, { actor: { is: { email: { contains: q, mode: "insensitive" as const } } } }] } : {}) };
  const logs = await prisma.auditLog.findMany({ where, include: { actor: { select: { email: true } } }, orderBy: { createdAt: "desc" }, take: 5000 });
  await prisma.auditLog.create({ data: { actorId: auth.session.id, entityType: "AuditLog", entityId: "csv-export", action: "AUDIT.EXPORTED", metadata: { count: logs.length, q: q ?? null, action: action ?? null, entityType: entityType ?? null } } });
  const rows = [["Created at", "Actor", "Entity type", "Entity id", "Action", "Before", "After", "Metadata"], ...logs.map((log) => [log.createdAt.toISOString(), log.actor?.email ?? "System", log.entityType, log.entityId, log.action, log.before, log.after, log.metadata])];
  return new Response(rows.map((row) => row.map(csv).join(",")).join("\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=vanscholar-audit-log.csv" } });
}
