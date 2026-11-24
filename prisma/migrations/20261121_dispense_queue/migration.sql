CREATE TABLE "DispenseRecord" ("id" TEXT PRIMARY KEY, "branchId" TEXT NOT NULL, "data" JSONB NOT NULL);
CREATE INDEX "DispenseRecord_branchId_idx" ON "DispenseRecord" ("branchId");
