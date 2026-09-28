import { Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { scanOverdueAssignments } from "@/lib/assignment/engine";
import { prisma } from "@/lib/db";

export async function POST() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Authentication is required." }, { status: 401 });
  const supervisor = session.role === Role.SUPERVISOR ? await prisma.user.findUnique({ where: { id: session.id }, select: { state: true } }) : null;
  if (!supervisor?.state) return NextResponse.json({ error: "Only an authorised regional supervisor can monitor SLAs." }, { status: 403 });
  const result = await scanOverdueAssignments(session.id, supervisor.state);
  return NextResponse.json({ message: `${result.createdCount} new SLA escalation${result.createdCount === 1 ? "" : "s"} created.`, ...result });
}
