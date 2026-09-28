import { notFound, redirect } from "next/navigation";
import { ApplicationEditor } from "@/components/student/application-editor";
import { prisma } from "@/lib/db";
import { requireStudentPage } from "@/lib/student/access";

export default async function EditStudentApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const { session, messages } = await requireStudentPage();
  const { id } = await params;
  const application = await prisma.application.findFirst({ where: { id, archivedAt: null, student: { userId: session.id } }, include: { schemeVersion: { include: { requiredDocuments: { orderBy: { displayOrder: "asc" } } } }, uploadedDocuments: { where: { archivedAt: null }, orderBy: { uploadedAt: "desc" } } } });
  if (!application) notFound();
  if (application.status !== "DRAFT") redirect(`/student/applications/${application.id}`);
  return <ApplicationEditor messages={messages} application={{ id: application.id, applicationNumber: application.applicationNumber, status: application.status, formData: application.formData, requiredDocuments: application.schemeVersion.requiredDocuments.map((document) => ({ id: document.id, code: document.code, name: document.name, description: document.description, isMandatory: document.isMandatory })), uploadedDocuments: application.uploadedDocuments.map((document) => ({ id: document.id, requiredDocumentId: document.requiredDocumentId, originalFileName: document.originalFileName, status: document.status, archivedAt: document.archivedAt?.toISOString() ?? null })) }} />;
}
