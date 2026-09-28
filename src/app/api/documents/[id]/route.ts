import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { canAccessDocument } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { id } = await params;
  const { document, allowed } = await canAccessDocument(session, id);
  if (!document) return NextResponse.json({ error: "Document not found." }, { status: 404 });
  if (!allowed) {
    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        entityType: "UploadedDocument",
        entityId: id,
        action: "AUTH.ACCESS_DENIED",
        metadata: { resource: "document" },
      },
    });
    return NextResponse.json({ error: "You are not authorised to access this document." }, { status: 403 });
  }
  const response = NextResponse.json({ document });
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}
