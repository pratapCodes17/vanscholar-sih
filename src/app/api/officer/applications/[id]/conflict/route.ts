import { Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth/session";
import { canAccessApplication } from "@/lib/auth/permissions";
import { declareConflictAndReassign } from "@/lib/assignment/engine";

const conflictSchema = z.object({ reason: z.string().trim().min(10, "Explain the conflict in at least 10 characters.").max(2000) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Authentication is required." }, { status: 401 });
  if (session.role !== Role.VERIFICATION_OFFICER) return NextResponse.json({ error: "Only an assigned officer can declare a conflict." }, { status: 403 });
  const parsed = conflictSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Enter a conflict reason." }, { status: 400 });
  const { id } = await params;
  const access = await canAccessApplication(session, id);
  if (!access.application || !access.allowed) return NextResponse.json({ error: "This application is not assigned to you." }, { status: 403 });
  try {
    const result = await declareConflictAndReassign({ applicationId: id, officerId: session.id, reason: parsed.data.reason });
    return NextResponse.json({ message: result.outcome === "ASSIGNED" ? "Conflict declared. The case was reassigned to another eligible officer." : "Conflict declared. No alternate eligible officer is currently available; a supervisor exception was created." });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "The conflict declaration could not be saved." }, { status: 409 });
  }
}
