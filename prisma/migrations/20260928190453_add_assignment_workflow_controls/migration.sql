-- CreateEnum
CREATE TYPE "AssignmentExceptionType" AS ENUM ('NO_ELIGIBLE_OFFICER', 'SLA_OVERDUE', 'ESCALATION');

-- CreateEnum
CREATE TYPE "AssignmentExceptionStatus" AS ENUM ('OPEN', 'RESOLVED');

-- CreateTable
CREATE TABLE "ConflictOfInterest" (
    "id" UUID NOT NULL,
    "officerId" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "declaredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "ConflictOfInterest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssignmentException" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "assignmentId" UUID,
    "type" "AssignmentExceptionType" NOT NULL,
    "stage" "AssignmentStage" NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "AssignmentExceptionStatus" NOT NULL DEFAULT 'OPEN',
    "resolvedById" UUID,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssignmentException_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ConflictOfInterest_applicationId_isActive_idx" ON "ConflictOfInterest"("applicationId", "isActive");

-- CreateIndex
CREATE INDEX "ConflictOfInterest_officerId_isActive_idx" ON "ConflictOfInterest"("officerId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "ConflictOfInterest_officerId_applicationId_key" ON "ConflictOfInterest"("officerId", "applicationId");

-- CreateIndex
CREATE INDEX "AssignmentException_applicationId_status_createdAt_idx" ON "AssignmentException"("applicationId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "AssignmentException_type_status_createdAt_idx" ON "AssignmentException"("type", "status", "createdAt");

-- CreateIndex
CREATE INDEX "AssignmentException_assignmentId_idx" ON "AssignmentException"("assignmentId");

-- AddForeignKey
ALTER TABLE "ConflictOfInterest" ADD CONSTRAINT "ConflictOfInterest_officerId_fkey" FOREIGN KEY ("officerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConflictOfInterest" ADD CONSTRAINT "ConflictOfInterest_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignmentException" ADD CONSTRAINT "AssignmentException_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignmentException" ADD CONSTRAINT "AssignmentException_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "OfficerAssignment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignmentException" ADD CONSTRAINT "AssignmentException_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
