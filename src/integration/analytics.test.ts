import { loadEnvConfig } from "@next/env";
import { afterAll, describe, expect, it } from "vitest";
import { analyticsCsv, getMinistryAnalytics, getOfficerAnalytics, parseAnalyticsFilters } from "../lib/analytics/metrics";
import { createPrismaClient } from "../lib/db";

loadEnvConfig(process.cwd());
const prisma = createPrismaClient();

afterAll(async () => { await prisma.$disconnect(); });

describe.sequential("aggregated operational analytics", () => {
  it("matches the known seeded portfolio without returning student-level application data", async () => {
    const analytics = await getMinistryAnalytics({});
    expect(analytics.summary.applications).toBe(2);
    expect(analytics.applicationsByScheme.reduce((total, row) => total + row.value, 0)).toBe(2);
    expect(analytics.applicationsByState).toEqual(expect.arrayContaining([{ label: "Jharkhand", value: 1 }, { label: "Sikkim", value: 1 }]));
    expect(analytics.applicationsByCourseLevel).toEqual(expect.arrayContaining([{ label: "Doctoral", value: 1 }, { label: "Postgraduate", value: 1 }]));
    expect(analytics.topDeficiencyReasons).toEqual([{ label: "Current income certificate required", value: 1 }]);
    expect(analytics.selectionOutcomes).toEqual([{ label: "Selected", value: 1 }]);
    expect(analytics.paymentStatuses).toEqual([{ label: "Paid", value: 1 }]);
    expect(analytics.paymentDelays.averagePaidDays).toBe(6);
    expect(JSON.stringify(analytics)).not.toContain("Anjali Soren");
    expect(JSON.stringify(analytics)).not.toContain("tashi.student");
  });

  it("applies filters, date ranges, and produces a privacy-safe CSV", async () => {
    const filtered = await getMinistryAnalytics(parseAnalyticsFilters({ state: "Jharkhand", scheme: "NFST" }));
    expect(filtered.summary.applications).toBe(1);
    expect(filtered.applicationsByScheme).toHaveLength(1);
    expect((await getMinistryAnalytics(parseAnalyticsFilters({ from: "2099-01-01" }))).summary.applications).toBe(0);
    const csv = analyticsCsv(filtered);
    expect(csv).toContain("Applications by scheme");
    expect(csv).not.toContain("VS-NFST-2026-0001");
    expect(csv).not.toContain("Anjali");
  });

  it("calculates an officer's own performance from their assignments only", async () => {
    const officer = await prisma.user.findUniqueOrThrow({ where: { email: "officer.od@vanscholar.demo" } });
    const analytics = await getOfficerAnalytics(officer.id);
    expect(analytics.summary.completed).toBe(1);
    expect(analytics.summary.averageVerificationHours).toBe(96);
    expect(analytics.summary.assigned).toBe(1);
  });
});
