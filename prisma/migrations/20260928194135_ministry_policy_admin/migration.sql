-- CreateEnum
CREATE TYPE "PolicyApprovalAction" AS ENUM ('SUBMITTED_FOR_REVIEW', 'AUTHORISED', 'PUBLISHED');

-- AlterEnum
ALTER TYPE "SchemeVersionStatus" ADD VALUE 'AUTHORISED';

-- CreateTable
CREATE TABLE "SchemeWorkflowStage" (
    "id" UUID NOT NULL,
    "schemeVersionId" UUID NOT NULL,
    "stage" "AssignmentStage" NOT NULL,
    "label" TEXT NOT NULL,
    "slaHours" INTEGER NOT NULL DEFAULT 72,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SchemeWorkflowStage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SchemeVersionApproval" (
    "id" UUID NOT NULL,
    "schemeVersionId" UUID NOT NULL,
    "action" "PolicyApprovalAction" NOT NULL,
    "actionedById" UUID NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SchemeVersionApproval_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SchemeWorkflowStage_schemeVersionId_displayOrder_idx" ON "SchemeWorkflowStage"("schemeVersionId", "displayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "SchemeWorkflowStage_schemeVersionId_stage_key" ON "SchemeWorkflowStage"("schemeVersionId", "stage");

-- CreateIndex
CREATE INDEX "SchemeVersionApproval_schemeVersionId_action_createdAt_idx" ON "SchemeVersionApproval"("schemeVersionId", "action", "createdAt");

-- CreateIndex
CREATE INDEX "SchemeVersionApproval_actionedById_createdAt_idx" ON "SchemeVersionApproval"("actionedById", "createdAt");

-- AddForeignKey
ALTER TABLE "SchemeWorkflowStage" ADD CONSTRAINT "SchemeWorkflowStage_schemeVersionId_fkey" FOREIGN KEY ("schemeVersionId") REFERENCES "SchemeVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchemeVersionApproval" ADD CONSTRAINT "SchemeVersionApproval_schemeVersionId_fkey" FOREIGN KEY ("schemeVersionId") REFERENCES "SchemeVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchemeVersionApproval" ADD CONSTRAINT "SchemeVersionApproval_actionedById_fkey" FOREIGN KEY ("actionedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
