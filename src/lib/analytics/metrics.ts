import { AssignmentStatus, Prisma } from "@/generated/prisma/client";
import { prisma } from "../db";

export type AnalyticsFilters = { scheme?: string; state?: string; district?: string; status?: string; from?: string; to?: string };
export type MetricRow = { label: string; value: number; secondary?: number };

function value(input: string | string[] | undefined) { const raw = Array.isArray(input) ? input[0] : input; return raw?.trim() || undefined; }
function dateAtStart(raw?: string) { if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return undefined; const date = new Date(`${raw}T00:00:00.000Z`); return Number.isNaN(date.getTime()) ? undefined : date; }
function dateAtEnd(raw?: string) { const date = dateAtStart(raw); return date ? new Date(date.getTime() + 24 * 60 * 60 * 1000 - 1) : undefined; }
function asRecord(input: unknown) { return input && typeof input === "object" && !Array.isArray(input) ? input as Record<string, unknown> : {}; }
function label(value: string) { return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()); }
function average(values: number[]) { return values.length ? Math.round((values.reduce((sum, item) => sum + item, 0) / values.length) * 10) / 10 : 0; }
function group(rows: Array<{ label: string; value?: number }>) { const map = new Map<string, number>(); for (const row of rows) map.set(row.label, (map.get(row.label) ?? 0) + (row.value ?? 1)); return [...map.entries()].map(([groupLabel, groupValue]) => ({ label: groupLabel, value: groupValue })).sort((left, right) => right.value - left.value || left.label.localeCompare(right.label)); }

export function parseAnalyticsFilters(input: Record<string, string | string[] | undefined>): AnalyticsFilters {
  return { scheme: value(input.scheme), state: value(input.state), district: value(input.district), status: value(input.status), from: dateAtStart(value(input.from)) ? value(input.from) : undefined, to: dateAtEnd(value(input.to)) ? value(input.to) : undefined };
}

function applicationWhere(filters: AnalyticsFilters): Prisma.ApplicationWhereInput {
  const from = dateAtStart(filters.from); const to = dateAtEnd(filters.to);
  return {
    archivedAt: null,
    ...(filters.scheme ? { scheme: { code: filters.scheme } } : {}),
    ...(filters.state ? { student: { state: filters.state } } : {}),
    ...(filters.district ? { student: { district: filters.district } } : {}),
    ...(filters.status ? { status: filters.status as Prisma.EnumApplicationStatusFilter["equals"] } : {}),
    ...(from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
  };
}

export async function getAnalyticsFilterOptions() {
  const applications = await prisma.application.findMany({ where: { archivedAt: null }, select: { status: true, scheme: { select: { code: true, shortTitle: true, title: true } }, student: { select: { state: true, district: true } } } });
  return {
    schemes: [...new Map(applications.map((application) => [application.scheme.code, application.scheme.shortTitle ?? application.scheme.title])).entries()].map(([code, title]) => ({ code, title })).sort((left, right) => left.title.localeCompare(right.title)),
    states: [...new Set(applications.map((application) => application.student.state).filter(Boolean))].sort(),
    districts: [...new Set(applications.map((application) => application.student.district).filter((district): district is string => Boolean(district)))].sort(),
    statuses: [...new Set(applications.map((application) => application.status))].sort(),
  };
}

export async function getMinistryAnalytics(filters: AnalyticsFilters) {
  const where = applicationWhere(filters); const now = new Date();
  const applications = await prisma.application.findMany({
    where,
    select: {
      id: true, status: true, createdAt: true, submittedAt: true, formData: true,
      scheme: { select: { code: true, shortTitle: true, title: true } },
      student: { select: { state: true, district: true } },
      selectionDecision: { select: { outcome: true } },
      assignments: { select: { assignedAt: true, completedAt: true, dueAt: true, status: true } },
    },
  });
  const applicationIds = applications.map((application) => application.id);
  const [deficiencies, payments, activeOfficers] = await Promise.all([
    prisma.deficiencyRequest.findMany({ where: { applicationId: { in: applicationIds } }, select: { title: true } }),
    prisma.paymentRecord.findMany({ where: { applicationId: { in: applicationIds } }, select: { status: true, initiatedAt: true, paidAt: true } }),
    prisma.user.findMany({ where: { role: "VERIFICATION_OFFICER", isActive: true, deletedAt: null }, select: { state: true } }),
  ]);
  const assignmentRows = applications.flatMap((application) => application.assignments.map((assignment) => ({ state: application.student.state, ...assignment })));
  const completedDurations = assignmentRows.filter((assignment) => assignment.completedAt).map((assignment) => (assignment.completedAt!.getTime() - assignment.assignedAt.getTime()) / 3600000).filter((duration) => duration >= 0);
  const onTimeCompleted = assignmentRows.filter((assignment) => assignment.status === AssignmentStatus.COMPLETED && assignment.completedAt && assignment.dueAt).filter((assignment) => assignment.completedAt! <= assignment.dueAt!).length;
  const completedWithSla = assignmentRows.filter((assignment) => assignment.status === AssignmentStatus.COMPLETED && assignment.completedAt && assignment.dueAt).length;
  const processingByMonth = new Map<string, number[]>();
  for (const assignment of assignmentRows) if (assignment.completedAt) { const key = assignment.completedAt.toISOString().slice(0, 7); const hours = (assignment.completedAt.getTime() - assignment.assignedAt.getTime()) / 3600000; if (hours >= 0) processingByMonth.set(key, [...(processingByMonth.get(key) ?? []), hours]); }
  const officerWorkload = [...new Set([...assignmentRows.map((assignment) => assignment.state), ...activeOfficers.map((officer) => officer.state).filter((state): state is string => Boolean(state))])].map((state) => {
    const assignments = assignmentRows.filter((assignment) => assignment.state === state); const active = assignments.filter((assignment) => assignment.status === AssignmentStatus.ACTIVE).length; const overdue = assignments.filter((assignment) => assignment.status === AssignmentStatus.ACTIVE && assignment.dueAt && assignment.dueAt < now).length;
    return { label: state, value: active, secondary: overdue };
  }).sort((left, right) => right.value - left.value || left.label.localeCompare(right.label));
  const draft = applications.filter((application) => application.status === "DRAFT").length;
  const submitted = applications.filter((application) => Boolean(application.submittedAt)).length;
  const inWorkflow = applications.filter((application) => !["DRAFT", "SELECTED", "WAITLISTED", "REJECTED", "CLOSED"].includes(application.status)).length;
  const decisions = applications.filter((application) => application.selectionDecision).length;
  const paymentDelays = payments.filter((payment) => payment.paidAt).map((payment) => (payment.paidAt!.getTime() - payment.initiatedAt.getTime()) / (24 * 60 * 60 * 1000)).filter((delay) => delay >= 0);
  const pendingPaymentAges = payments.filter((payment) => !payment.paidAt).map((payment) => (now.getTime() - payment.initiatedAt.getTime()) / (24 * 60 * 60 * 1000)).filter((delay) => delay >= 0);
  return {
    filters,
    summary: { applications: applications.length, submitted, decisions, averageVerificationHours: average(completedDurations), slaOnTimePercent: completedWithSla ? Math.round((onTimeCompleted / completedWithSla) * 100) : 0 },
    applicationsByScheme: group(applications.map((application) => ({ label: application.scheme.shortTitle ?? application.scheme.title }))),
    applicationsByState: group(applications.map((application) => ({ label: application.student.state }))),
    applicationsByDistrict: group(applications.map((application) => ({ label: application.student.district ?? "Not specified" }))),
    applicationsByCourseLevel: group(applications.map((application) => ({ label: typeof asRecord(application.formData).studyLevel === "string" ? asRecord(application.formData).studyLevel as string : "Not specified" }))),
    applicationsByStatus: group(applications.map((application) => ({ label: label(application.status) }))),
    processingTimeTrend: [...processingByMonth.entries()].map(([month, values]) => ({ label: month, value: average(values) })).sort((left, right) => left.label.localeCompare(right.label)),
    officerWorkload,
    topDeficiencyReasons: group(deficiencies.map((deficiency) => ({ label: deficiency.title }))).slice(0, 8),
    funnel: [{ label: "Created", value: applications.length }, { label: "Draft", value: draft }, { label: "Submitted", value: submitted }, { label: "In workflow", value: inWorkflow }, { label: "Decision recorded", value: decisions }],
    selectionOutcomes: group(applications.filter((application) => application.selectionDecision).map((application) => ({ label: label(application.selectionDecision!.outcome) }))),
    paymentStatuses: group(payments.map((payment) => ({ label: label(payment.status) }))),
    paymentDelays: { paidCount: paymentDelays.length, averagePaidDays: average(paymentDelays), pendingCount: pendingPaymentAges.length, averagePendingDays: average(pendingPaymentAges) },
  };
}

export async function getOfficerAnalytics(officerId: string, filters: Pick<AnalyticsFilters, "from" | "to"> = {}) {
  const from = dateAtStart(filters.from); const to = dateAtEnd(filters.to);
  const assignments = await prisma.officerAssignment.findMany({ where: { officerId, ...(from || to ? { assignedAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}) }, select: { stage: true, status: true, assignedAt: true, dueAt: true, completedAt: true } });
  const now = new Date(); const completed = assignments.filter((assignment) => assignment.status === AssignmentStatus.COMPLETED && assignment.completedAt);
  const durations = completed.map((assignment) => (assignment.completedAt!.getTime() - assignment.assignedAt.getTime()) / 3600000).filter((duration) => duration >= 0);
  const withSla = completed.filter((assignment) => assignment.dueAt); const onTime = withSla.filter((assignment) => assignment.completedAt! <= assignment.dueAt!).length;
  return {
    summary: { assigned: assignments.length, active: assignments.filter((assignment) => assignment.status === AssignmentStatus.ACTIVE).length, overdue: assignments.filter((assignment) => assignment.status === AssignmentStatus.ACTIVE && assignment.dueAt && assignment.dueAt < now).length, completed: completed.length, averageVerificationHours: average(durations), slaOnTimePercent: withSla.length ? Math.round((onTime / withSla.length) * 100) : 0 },
    byStage: group(assignments.map((assignment) => ({ label: label(assignment.stage) }))),
    completionTrend: group(completed.map((assignment) => ({ label: assignment.completedAt!.toISOString().slice(0, 7) }))),
  };
}

export function analyticsCsv(data: Awaited<ReturnType<typeof getMinistryAnalytics>>) {
  const rows: Array<[string, string, number, number?]> = [];
  const add = (metric: string, values: MetricRow[]) => values.forEach((row) => rows.push([metric, row.label, row.value, row.secondary]));
  add("Applications by scheme", data.applicationsByScheme); add("Applications by state", data.applicationsByState); add("Applications by district", data.applicationsByDistrict); add("Applications by course level", data.applicationsByCourseLevel); add("Applications by status", data.applicationsByStatus); add("Processing time hours by month", data.processingTimeTrend); add("Officer active workload by state", data.officerWorkload); add("Top deficiency reasons", data.topDeficiencyReasons); add("Draft-to-submission funnel", data.funnel); add("Selection outcomes", data.selectionOutcomes); add("Payment statuses", data.paymentStatuses);
  rows.push(["Payment delays", "Average days until paid", data.paymentDelays.averagePaidDays]); rows.push(["Payment delays", "Average pending days", data.paymentDelays.averagePendingDays]);
  const escape = (cell: string | number | undefined) => `"${String(cell ?? "").replaceAll('"', '""')}"`;
  return [["Metric", "Dimension", "Value", "Secondary value"], ...rows].map((row) => row.map(escape).join(",")).join("\n");
}
