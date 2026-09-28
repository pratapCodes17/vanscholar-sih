import { Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export async function requirePolicyAdminApi(resource = "policy-admin") {
  const session = await getCurrentSession();
  if (!session) return { session: null, response: NextResponse.json({ error: "Authentication is required." }, { status: 401 }) };
  if (session.role !== Role.MINISTRY_POLICY_ADMIN) {
    await prisma.auditLog.create({ data: { actorId: session.id, entityType: "PolicyAccess", entityId: resource, action: "AUTH.PERMISSION_DENIED", metadata: { resource, role: session.role } } });
    return { session: null, response: NextResponse.json({ error: "Only Ministry policy administrators can change official scheme rules." }, { status: 403 }) };
  }
  return { session, response: null };
}

export function policyError(error: unknown) {
  const message = error instanceof Error ? error.message : "The policy change could not be completed.";
  return NextResponse.json({ error: message }, { status: 400 });
}
