-- AlterTable
-- Existing finance rows require a reviewed visit/actor backfill before this
-- migration can be applied; never assign fabricated ownership.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM "Invoice") OR EXISTS (SELECT 1 FROM "Payment") THEN
    RAISE EXCEPTION 'Billing migration requires a reviewed backfill for existing invoice/payment rows';
  END IF;
END $$;

ALTER TABLE "Invoice" ADD COLUMN     "createdById" TEXT NOT NULL,
ADD COLUMN     "visitId" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "InvoiceLine" ADD COLUMN     "treatmentItemId" TEXT;

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "receivedById" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "InvoiceLine_treatmentItemId_key" ON "InvoiceLine"("treatmentItemId");

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_visitId_branchId_patientId_fkey" FOREIGN KEY ("visitId", "branchId", "patientId") REFERENCES "Visit"("id", "branchId", "patientId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceLine" ADD CONSTRAINT "InvoiceLine_treatmentItemId_fkey" FOREIGN KEY ("treatmentItemId") REFERENCES "TreatmentItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_receivedById_fkey" FOREIGN KEY ("receivedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
