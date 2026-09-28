import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

const availabilitySchema = z.object({ isAvailable: z.boolean(), capacity: z.coerce.number().int().min(1).max(500).optional(), leaveFrom: z.string().datetime().nullable().optional(), leaveTo: z.string().datetime().nullable().optional() }).superRefine((value, context) => {
  if (value.leaveFrom && value.leaveTo && new Date(value.leaveTo) < new Date(value.leaveFrom)) context.addIssue({ code: z.ZodIssueCode.custom, path: ["leaveTo"], message: "Leave end must be after leave start." });
});

export async function PATCH(request: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Authentication is required." }, { status: 401 });
  if (session.role !== Role.VERIFICATION_OFFICER) return NextResponse.json({ error: "Only verification officers can update availability." }, { status: 403 });
  const parsed = availabilitySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check your availability details." }, { status: 400 });
  const leaveFrom = parsed.data.leaveFrom ? new Date(parsed.data.leaveFrom) : null;
  const leaveTo = parsed.data.leaveTo ? new Date(parsed.data.leaveTo) : null;
  const result = await prisma.officerAvailability.updateMany({ where: { officerId: session.id }, data: { isAvailable: parsed.data.isAvailable, ...(parsed.data.capacity ? { capacity: parsed.data.capacity } : {}), leaveFrom, leaveTo } });
  await prisma.auditLog.create({ data: { actorId: session.id, entityType: "OfficerAvailability", entityId: session.id, action: "OFFICER.AVAILABILITY_UPDATED", metadata: { isAvailable: parsed.data.isAvailable, capacity: parsed.data.capacity ?? null, leaveFrom, leaveTo, updatedRecords: result.count } } });
  return NextResponse.json({ message: "Availability was updated.", updatedRecords: result.count });
}
