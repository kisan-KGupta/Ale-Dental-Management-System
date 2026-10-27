-- CreateEnum
CREATE TYPE "LabOrderStatus" AS ENUM ('REQUESTED', 'SAMPLE_COLLECTED', 'IN_PROGRESS', 'RESULTS_ENTERED', 'VERIFIED', 'RELEASED', 'CANCELLED');

-- AlterTable
ALTER TABLE "Invoice" ALTER COLUMN "visitId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "InvoiceLine" ADD COLUMN     "labOrderItemId" TEXT;

-- AlterTable
ALTER TABLE "LabTest" ADD COLUMN     "code" TEXT,
ADD COLUMN     "sampleType" TEXT;

-- CreateTable
CREATE TABLE "LabPanel" (
    "id" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "LabPanel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabPanelTest" (
    "branchId" TEXT NOT NULL,
    "panelId" TEXT NOT NULL,
    "labTestId" TEXT NOT NULL,

    CONSTRAINT "LabPanelTest_pkey" PRIMARY KEY ("panelId","labTestId")
);

-- CreateTable
CREATE TABLE "LabOrder" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "qrToken" TEXT NOT NULL DEFAULT patient_lookup_token(),
    "branchId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "referringDoctorId" TEXT NOT NULL,
    "visitId" TEXT,
    "requestedById" TEXT NOT NULL,
    "sampleType" TEXT,
    "collectedAt" TIMESTAMPTZ(3),
    "collectedById" TEXT,
    "notes" TEXT,
    "reportNotes" TEXT,
    "status" "LabOrderStatus" NOT NULL DEFAULT 'REQUESTED',
    "verifierId" TEXT,
    "verifiedAt" TIMESTAMPTZ(3),
    "releasedAt" TIMESTAMPTZ(3),
    "requestedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "LabOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabOrderItem" (
    "id" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "labTestId" TEXT NOT NULL,
    "testCode" TEXT,
    "testName" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "sampleType" TEXT,
    "unit" TEXT,
    "method" TEXT,
    "referenceRange" TEXT,

    CONSTRAINT "LabOrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabResultEntry" (
    "id" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "value" TEXT NOT NULL,
    "unit" TEXT,
    "referenceRange" TEXT,
    "flag" TEXT,
    "method" TEXT,
    "notes" TEXT,
    "enteredById" TEXT NOT NULL,
    "enteredAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LabResultEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabOrderEvent" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "fromStatus" "LabOrderStatus",
    "toStatus" "LabOrderStatus" NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LabOrderEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LabPanel_branchId_name_key" ON "LabPanel"("branchId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "LabPanel_branchId_code_key" ON "LabPanel"("branchId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "LabPanel_id_branchId_key" ON "LabPanel"("id", "branchId");

-- CreateIndex
CREATE UNIQUE INDEX "LabOrder_reference_key" ON "LabOrder"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "LabOrder_idempotencyKey_key" ON "LabOrder"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "LabOrder_qrToken_key" ON "LabOrder"("qrToken");

-- CreateIndex
CREATE INDEX "LabOrder_branchId_status_requestedAt_idx" ON "LabOrder"("branchId", "status", "requestedAt");

-- CreateIndex
CREATE INDEX "LabOrder_branchId_patientId_requestedAt_idx" ON "LabOrder"("branchId", "patientId", "requestedAt");

-- CreateIndex
CREATE UNIQUE INDEX "LabOrder_id_branchId_key" ON "LabOrder"("id", "branchId");

-- CreateIndex
CREATE INDEX "LabOrderItem_branchId_orderId_idx" ON "LabOrderItem"("branchId", "orderId");

-- CreateIndex
CREATE UNIQUE INDEX "LabOrderItem_orderId_labTestId_key" ON "LabOrderItem"("orderId", "labTestId");

-- CreateIndex
CREATE UNIQUE INDEX "LabResultEntry_itemId_revision_key" ON "LabResultEntry"("itemId", "revision");

-- CreateIndex
CREATE INDEX "LabOrderEvent_orderId_createdAt_idx" ON "LabOrderEvent"("orderId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "InvoiceLine_labOrderItemId_key" ON "InvoiceLine"("labOrderItemId");

-- CreateIndex
CREATE UNIQUE INDEX "LabTest_branchId_code_key" ON "LabTest"("branchId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "LabTest_id_branchId_key" ON "LabTest"("id", "branchId");

-- AddForeignKey
ALTER TABLE "LabPanel" ADD CONSTRAINT "LabPanel_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabPanelTest" ADD CONSTRAINT "LabPanelTest_panelId_branchId_fkey" FOREIGN KEY ("panelId", "branchId") REFERENCES "LabPanel"("id", "branchId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabPanelTest" ADD CONSTRAINT "LabPanelTest_labTestId_branchId_fkey" FOREIGN KEY ("labTestId", "branchId") REFERENCES "LabTest"("id", "branchId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabOrder" ADD CONSTRAINT "LabOrder_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabOrder" ADD CONSTRAINT "LabOrder_branchId_patientId_fkey" FOREIGN KEY ("branchId", "patientId") REFERENCES "BranchPatient"("branchId", "patientId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabOrder" ADD CONSTRAINT "LabOrder_referringDoctorId_branchId_fkey" FOREIGN KEY ("referringDoctorId", "branchId") REFERENCES "StaffProfile"("id", "branchId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabOrder" ADD CONSTRAINT "LabOrder_visitId_branchId_patientId_fkey" FOREIGN KEY ("visitId", "branchId", "patientId") REFERENCES "Visit"("id", "branchId", "patientId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabOrder" ADD CONSTRAINT "LabOrder_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabOrder" ADD CONSTRAINT "LabOrder_collectedById_fkey" FOREIGN KEY ("collectedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabOrder" ADD CONSTRAINT "LabOrder_verifierId_fkey" FOREIGN KEY ("verifierId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabOrderItem" ADD CONSTRAINT "LabOrderItem_orderId_branchId_fkey" FOREIGN KEY ("orderId", "branchId") REFERENCES "LabOrder"("id", "branchId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabOrderItem" ADD CONSTRAINT "LabOrderItem_labTestId_branchId_fkey" FOREIGN KEY ("labTestId", "branchId") REFERENCES "LabTest"("id", "branchId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabResultEntry" ADD CONSTRAINT "LabResultEntry_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "LabOrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabResultEntry" ADD CONSTRAINT "LabResultEntry_enteredById_fkey" FOREIGN KEY ("enteredById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabOrderEvent" ADD CONSTRAINT "LabOrderEvent_orderId_branchId_fkey" FOREIGN KEY ("orderId", "branchId") REFERENCES "LabOrder"("id", "branchId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabOrderEvent" ADD CONSTRAINT "LabOrderEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceLine" ADD CONSTRAINT "InvoiceLine_labOrderItemId_fkey" FOREIGN KEY ("labOrderItemId") REFERENCES "LabOrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Keep financial and result sources unambiguous. Existing dental lines remain valid.
ALTER TABLE "InvoiceLine" ADD CONSTRAINT "InvoiceLine_single_source" CHECK
  ("labOrderItemId" IS NULL OR ("serviceId" IS NULL AND "treatmentItemId" IS NULL));
ALTER TABLE "LabResultEntry" ADD CONSTRAINT "LabResultEntry_positive_revision" CHECK ("revision" > 0);
ALTER TABLE "LabOrder" ADD CONSTRAINT "LabOrder_release_timestamp" CHECK ("status" <> 'RELEASED' OR "releasedAt" IS NOT NULL);

-- Result verification is never inherited by central administration. It is
-- granted only to the dedicated branch-scoped verifier role.
INSERT INTO "Permission" (id, code)
SELECT gen_random_uuid()::text, code FROM (VALUES
  ('lab.order'), ('lab.collect'), ('lab.result'), ('lab.verify')
) AS requested(code)
ON CONFLICT (code) DO NOTHING;

INSERT INTO "Role" (id, code, name, scope, active)
VALUES (gen_random_uuid()::text, 'LAB_VERIFIER', 'Lab verifier', 'BRANCH', true)
ON CONFLICT (code) DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT role.id, permission.id FROM (VALUES
  ('SUPER_ADMIN', 'lab.order'), ('SUPER_ADMIN', 'lab.collect'),
  ('ADMIN_ASSISTANT', 'lab.order'), ('ADMIN_ASSISTANT', 'lab.collect'),
  ('BRANCH_ADMIN', 'lab.order'), ('BRANCH_ADMIN', 'lab.collect'),
  ('RECEPTIONIST', 'lab.order'), ('RECEPTIONIST', 'lab.collect'),
  ('DENTIST', 'lab.read'), ('DENTIST', 'lab.order'),
  ('LAB_TECH', 'lab.order'), ('LAB_TECH', 'lab.collect'), ('LAB_TECH', 'lab.result'),
  ('LAB_VERIFIER', 'patients.read'), ('LAB_VERIFIER', 'lab.read'),
  ('LAB_VERIFIER', 'lab.collect'), ('LAB_VERIFIER', 'lab.result'), ('LAB_VERIFIER', 'lab.verify')
) AS grant_list(role_code, permission_code)
JOIN "Role" role ON role.code = grant_list.role_code
JOIN "Permission" permission ON permission.code = grant_list.permission_code
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

-- Ensure plannedCollectionDate exists regardless of migration execution order
ALTER TABLE "LabOrder" ADD COLUMN IF NOT EXISTS "plannedCollectionDate" date;
