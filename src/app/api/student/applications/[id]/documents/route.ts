import { DocumentStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { deletePrivateDocument, sha256Hex, storePrivateDocument } from "@/lib/documents/private-storage";
import { getOwnedStudentApplication, getStudentApiSession } from "@/lib/student/access";
import { canUploadStudentDocuments } from "@/lib/student/status";
import { hasValidUploadSignature, maximumUploadBytes, supportedUploadTypes } from "@/lib/student/upload";

function safeExtension(fileName: string, contentType: string) {
  const extension = fileName.slice(fileName.lastIndexOf(".")).toLowerCase();
  if ([".pdf", ".jpg", ".jpeg", ".png"].includes(extension)) return extension;
  return contentType === "application/pdf" ? ".pdf" : contentType === "image/png" ? ".png" : ".jpg";
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getStudentApiSession();
  if (!session) return NextResponse.json({ error: "Sign in as a student to upload a document." }, { status: 401 });
  const { id } = await params;
  const application = await getOwnedStudentApplication(session.id, id);
  if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  if (!canUploadStudentDocuments(application.status)) return NextResponse.json({ error: "Documents cannot be changed at this application stage." }, { status: 409 });

  const formData = await request.formData().catch(() => null);
  const requiredDocumentId = formData?.get("requiredDocumentId");
  const file = formData?.get("file");
  if (typeof requiredDocumentId !== "string" || !(file instanceof File)) return NextResponse.json({ error: "Choose a checklist document and a file to upload." }, { status: 400 });
  if (!supportedUploadTypes.has(file.type) || file.size === 0 || file.size > maximumUploadBytes) return NextResponse.json({ error: "Choose a PDF, JPG, or PNG file no larger than 5 MB." }, { status: 400 });

  const requiredDocument = await prisma.requiredDocument.findFirst({ where: { id: requiredDocumentId, schemeVersionId: application.schemeVersionId } });
  if (!requiredDocument || !requiredDocument.acceptedMimeTypes.includes(file.type)) return NextResponse.json({ error: "This file type is not accepted for the selected checklist document." }, { status: 400 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!hasValidUploadSignature(file.type, bytes)) return NextResponse.json({ error: "The file content does not match a valid PDF, JPG, or PNG document." }, { status: 400 });

  const storageKey = `private/${application.id}/${crypto.randomUUID()}${safeExtension(file.name, file.type)}`;
  await storePrivateDocument(storageKey, bytes, file.type);
  try {
    const checksum = await sha256Hex(bytes);
    const document = await prisma.$transaction(async (transaction) => {
      await transaction.uploadedDocument.updateMany({ where: { applicationId: application.id, requiredDocumentId, archivedAt: null }, data: { archivedAt: new Date() } });
      const uploaded = await transaction.uploadedDocument.create({
        data: { applicationId: application.id, requiredDocumentId, documentType: requiredDocument.code, originalFileName: file.name.slice(0, 255), storageKey, contentType: file.type, sizeBytes: file.size, checksum, status: DocumentStatus.UPLOADED },
      });
      await transaction.auditLog.create({ data: { actorId: session.id, applicationId: application.id, entityType: "UploadedDocument", entityId: uploaded.id, action: "DOCUMENT.UPLOADED", after: { requiredDocumentId, originalFileName: uploaded.originalFileName, sizeBytes: file.size, contentType: file.type } } });
      return uploaded;
    });
    return NextResponse.json({ document: { id: document.id, requiredDocumentId: document.requiredDocumentId, status: document.status, originalFileName: document.originalFileName } }, { status: 201 });
  } catch (error) {
    await deletePrivateDocument(storageKey);
    throw error;
  }
}
