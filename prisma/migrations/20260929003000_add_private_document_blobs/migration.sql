CREATE TABLE "PrivateDocumentBlob" (
    "storageKey" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "contentType" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PrivateDocumentBlob_pkey" PRIMARY KEY ("storageKey")
);
