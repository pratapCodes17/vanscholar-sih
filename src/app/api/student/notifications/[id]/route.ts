import { NotificationStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getStudentApiSession } from "@/lib/student/access";
import { notificationReadSchema } from "@/lib/student/schemas";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getStudentApiSession();
  if (!session) return NextResponse.json({ error: "Sign in as a student to update notifications." }, { status: 401 });
  const parsed = notificationReadSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid notification state." }, { status: 400 });
  const { id } = await params;
  const notification = await prisma.notification.findFirst({ where: { id, recipientId: session.id } });
  if (!notification) return NextResponse.json({ error: "Notification not found." }, { status: 404 });
  const updated = await prisma.notification.update({ where: { id }, data: parsed.data.read ? { status: NotificationStatus.READ, readAt: new Date() } : { status: NotificationStatus.SENT, readAt: null } });
  await prisma.auditLog.create({ data: { actorId: session.id, entityType: "Notification", entityId: id, action: "NOTIFICATION.READ_STATE_UPDATED", after: { status: updated.status } } });
  return NextResponse.json({ notification: updated });
}
