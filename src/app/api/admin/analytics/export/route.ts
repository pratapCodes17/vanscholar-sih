import { analyticsCsv, getMinistryAnalytics, parseAnalyticsFilters } from "@/lib/analytics/metrics";
import { prisma } from "@/lib/db";
import { requirePolicyAdminApi } from "@/lib/policy/api";

export async function GET(request: Request) {
  const auth = await requirePolicyAdminApi("analytics-export"); if (!auth.session) return auth.response!;
  const url = new URL(request.url); const filters = parseAnalyticsFilters(Object.fromEntries(url.searchParams.entries())); const analytics = await getMinistryAnalytics(filters); const csv = analyticsCsv(analytics);
  await prisma.auditLog.create({ data: { actorId: auth.session.id, entityType: "Analytics", entityId: "aggregated-csv-export", action: "ANALYTICS.EXPORTED", metadata: { filters, applicationsInScope: analytics.summary.applications } } });
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=vanscholar-aggregated-analytics.csv" } });
}
