import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { canAccessApplication } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Authentication is required." }, { status: 401 });

  const { id } = await params;
  const access = await canAccessApplication(session, id);
  if (!access.application) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  if (!access.allowed) {
    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        applicationId: id,
        entityType: "Application",
        entityId: id,
        action: "AUTH.ACCESS_DENIED",
        metadata: { resource: "application" },
      },
    });
    return NextResponse.json({ error: "You do not have access to this application." }, { status: 403 });
  }

  const application = await prisma.application.findUnique({
    where: { id },
    select: { id: true, applicationNumber: true, status: true, submittedAt: true, scheme: { select: { title: true } } },
  });
  return NextResponse.json({ application });
}
