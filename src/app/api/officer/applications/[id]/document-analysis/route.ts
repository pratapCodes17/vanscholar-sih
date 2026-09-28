import { Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { canAccessApplication } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { analyzeApplicationDocuments } from "@/lib/document-processing/analyze-application";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Authentication is required." }, { status: 401 });
  if (session.role !== Role.VERIFICATION_OFFICER) return NextResponse.json({ error: "Only an assigned verification officer can run document analysis." }, { status: 403 });
  const { id } = await params;
  const access = await canAccessApplication(session, id);
  if (!access.application) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  if (!access.allowed) return NextResponse.json({ error: "This application is not assigned to you." }, { status: 403 });
  try {
    const analysis = await analyzeApplicationDocuments(id);
    await prisma.auditLog.create({ data: { actorId: session.id, applicationId: id, entityType: "Application", entityId: id, action: "DOCUMENT_ANALYSIS.RUN", metadata: { provider: analysis.provider.id, providerIsDemo: analysis.provider.isDemo, processedDocumentCount: analysis.processedDocumentCount, detectedFlagCount: analysis.detectedFlagCount } } });
    return NextResponse.json({ analysis });
  } catch {
    return NextResponse.json({ error: "Document analysis could not be completed. Please try again." }, { status: 500 });
  }
}
