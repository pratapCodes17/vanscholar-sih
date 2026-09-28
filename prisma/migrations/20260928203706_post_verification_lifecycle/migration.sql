-- CreateEnum
CREATE TYPE "SelectionFieldType" AS ENUM ('TEXT', 'NUMBER', 'BOOLEAN', 'CHOICE');

-- AlterTable
ALTER TABLE "SelectionDecision" ADD COLUMN     "selectionData" JSONB NOT NULL DEFAULT '{}';

-- CreateTable
CREATE TABLE "SelectionField" (
    "id" UUID NOT NULL,
    "schemeVersionId" UUID NOT NULL,
    "fieldKey" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "type" "SelectionFieldType" NOT NULL DEFAULT 'TEXT',
    "isRequired" BOOLEAN NOT NULL DEFAULT false,
    "options" JSONB NOT NULL DEFAULT '[]',
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SelectionField_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SelectionField_schemeVersionId_displayOrder_idx" ON "SelectionField"("schemeVersionId", "displayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "SelectionField_schemeVersionId_fieldKey_key" ON "SelectionField"("schemeVersionId", "fieldKey");

-- AddForeignKey
ALTER TABLE "SelectionField" ADD CONSTRAINT "SelectionField_schemeVersionId_fkey" FOREIGN KEY ("schemeVersionId") REFERENCES "SchemeVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
