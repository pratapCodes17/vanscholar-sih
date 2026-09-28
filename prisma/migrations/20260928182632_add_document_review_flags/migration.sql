-- CreateEnum
CREATE TYPE "DocumentFlagStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DISMISSED', 'RESOLVED');

-- CreateTable
CREATE TABLE "DocumentReviewFlag" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "uploadedDocumentId" UUID,
    "verificationResultId" UUID,
    "fingerprint" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "field" TEXT,
    "severity" TEXT NOT NULL DEFAULT 'MEDIUM',
    "message" TEXT NOT NULL,
    "evidence" JSONB NOT NULL DEFAULT '{}',
    "status" "DocumentFlagStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" UUID,
    "reviewerNote" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocumentReviewFlag_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DocumentReviewFlag_applicationId_status_severity_idx" ON "DocumentReviewFlag"("applicationId", "status", "severity");

-- CreateIndex
CREATE INDEX "DocumentReviewFlag_uploadedDocumentId_status_idx" ON "DocumentReviewFlag"("uploadedDocumentId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentReviewFlag_applicationId_fingerprint_key" ON "DocumentReviewFlag"("applicationId", "fingerprint");

-- AddForeignKey
ALTER TABLE "DocumentReviewFlag" ADD CONSTRAINT "DocumentReviewFlag_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentReviewFlag" ADD CONSTRAINT "DocumentReviewFlag_uploadedDocumentId_fkey" FOREIGN KEY ("uploadedDocumentId") REFERENCES "UploadedDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentReviewFlag" ADD CONSTRAINT "DocumentReviewFlag_verificationResultId_fkey" FOREIGN KEY ("verificationResultId") REFERENCES "DocumentVerificationResult"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentReviewFlag" ADD CONSTRAINT "DocumentReviewFlag_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
