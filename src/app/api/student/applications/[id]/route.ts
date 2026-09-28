import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getOwnedStudentApplication, getStudentApiSession } from "@/lib/student/access";
import { applicationDraftSchema } from "@/lib/student/schemas";
import { canEditStudentApplication } from "@/lib/student/status";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getStudentApiSession();
  if (!session) return NextResponse.json({ error: "Sign in as a student to view this application." }, { status: 401 });
  const { id } = await params;
  const application = await prisma.application.findFirst({
    where: { id, archivedAt: null, student: { userId: session.id } },
    include: {
      scheme: { select: { code: true, title: true, description: true } },
      schemeVersion: { include: { requiredDocuments: { orderBy: { displayOrder: "asc" } }, eligibilityRules: { orderBy: { displayOrder: "asc" } } } },
      uploadedDocuments: { where: { archivedAt: null }, orderBy: { uploadedAt: "desc" } },
      statusHistory: { orderBy: { createdAt: "asc" } },
      deficiencies: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  return NextResponse.json({ application });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getStudentApiSession();
  if (!session) return NextResponse.json({ error: "Sign in as a student to save this application." }, { status: 401 });
  const { id } = await params;
  const application = await getOwnedStudentApplication(session.id, id);
  if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  if (!canEditStudentApplication(application.status)) return NextResponse.json({ error: "This application can no longer be edited. Respond to a deficiency request if one is open." }, { status: 409 });
  const parsed = applicationDraftSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the application details and try again." }, { status: 400 });
  const currentFormData = typeof application.formData === "object" && application.formData && !Array.isArray(application.formData) ? application.formData : {};
  const updatedFormData = { ...currentFormData, ...parsed.data };
  const updated = await prisma.application.update({ where: { id }, data: { formData: updatedFormData } });
  await prisma.auditLog.create({ data: { actorId: session.id, applicationId: id, entityType: "Application", entityId: id, action: "APPLICATION.DRAFT_SAVED", before: { formData: currentFormData }, after: { formData: updatedFormData } } });
  return NextResponse.json({ application: updated });
}
