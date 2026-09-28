import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getStudentApiSession } from "@/lib/student/access";
import { grievanceSchema } from "@/lib/student/schemas";

export async function GET() {
  const session = await getStudentApiSession();
  if (!session) return NextResponse.json({ error: "Sign in as a student to view support tickets." }, { status: 401 });
  const tickets = await prisma.grievanceTicket.findMany({ where: { application: { student: { userId: session.id } } }, include: { application: { select: { applicationNumber: true, scheme: { select: { shortTitle: true, title: true } } } } }, orderBy: { createdAt: "desc" } });
  return NextResponse.json({ tickets });
}

export async function POST(request: Request) {
  const session = await getStudentApiSession();
  if (!session) return NextResponse.json({ error: "Sign in as a student to create a support ticket." }, { status: 401 });
  const parsed = grievanceSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the ticket details and try again." }, { status: 400 });
  const application = await prisma.application.findFirst({ where: { id: parsed.data.applicationId, student: { userId: session.id }, archivedAt: null }, include: { student: { select: { state: true } } } });
  if (!application) return NextResponse.json({ error: "Choose one of your own applications for this ticket." }, { status: 403 });
  const ticket = await prisma.$transaction(async (tx) => { const created = await tx.grievanceTicket.create({ data: { applicationId: application.id, subject: parsed.data.subject, description: parsed.data.description, priority: parsed.data.priority } }); await tx.auditLog.create({ data: { actorId: session.id, applicationId: application.id, entityType: "GrievanceTicket", entityId: created.id, action: "GRIEVANCE.CREATED", after: { subject: created.subject, priority: created.priority } } }); return created; });
  const supervisors = await prisma.user.findMany({ where: { role: Role.SUPERVISOR, state: application.student.state, isActive: true }, select: { id: true } });
  if (supervisors.length) await prisma.notification.createMany({ data: supervisors.map((supervisor) => ({ recipientId: supervisor.id, applicationId: application.id, title: "New grievance ticket", body: `${ticket.subject} needs triage.`, status: "SENT", sentAt: new Date() })) });
  return NextResponse.json({ ticket }, { status: 201 });
}
