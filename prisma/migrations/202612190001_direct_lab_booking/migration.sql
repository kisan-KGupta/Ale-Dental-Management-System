ALTER TABLE "AppointmentRequest" ADD COLUMN "age" INTEGER, ADD COLUMN "address" TEXT;
CREATE TABLE "DirectLabReport" (
 "id" TEXT PRIMARY KEY, "branchId" TEXT NOT NULL REFERENCES "Branch"("id"),
 "actorId" TEXT NOT NULL REFERENCES "User"("id"), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "payload" JSONB NOT NULL
);
CREATE INDEX "DirectLabReport_branchId_createdAt_idx" ON "DirectLabReport"("branchId","createdAt");
