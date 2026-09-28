import { Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { reassignApplication } from "@/lib/assignment/engine";

const reassignmentSchema = z.object({ newOfficerId: z.string().uuid("Choose an eligible officer."), reason: z.string().trim().min(10, "Give a reassignment reason of at least 10 characters.").max(2000) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Authentication is required." }, { status: 401 });
  const supervisor = session.role === Role.SUPERVISOR ? await prisma.user.findUnique({ where: { id: session.id }, select: { state: true } }) : null;
  if (!supervisor?.state) return NextResponse.json({ error: "Only an authorised regional supervisor can reassign cases." }, { status: 403 });
  const parsed = reassignmentSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the reassignment details." }, { status: 400 });
  const { id } = await params;
  const assignment = await prisma.officerAssignment.findUnique({ where: { id }, include: { application: { select: { id: true, student: { select: { state: true } } } } } });
  if (!assignment || assignment.application.student.state !== supervisor.state) return NextResponse.json({ error: "This case is outside your authorised regional queue." }, { status: 403 });
  try {
    const next = await reassignApplication({ applicationId: assignment.applicationId, assignmentId: assignment.id, newOfficerId: parsed.data.newOfficerId, supervisorId: session.id, reason: parsed.data.reason });
    return NextResponse.json({ message: "Case reassigned and recorded in the audit timeline.", assignmentId: next.id });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Reassignment could not be completed." }, { status: 409 });
  }
}
