ALTER TABLE "PendingClinicIdentity"
  ADD CONSTRAINT "PendingClinicIdentity_branchId_fkey"
  FOREIGN KEY ("branchId") REFERENCES "Branch"(id) ON DELETE RESTRICT ON UPDATE CASCADE;

UPDATE "PendingClinicIdentity"
SET "branchId" = (SELECT id FROM "Branch" WHERE code = 'ALE-BTL-02'),
    note = 'Client-confirmed association with Butwal Branch 2. Legal/trading/display-name classification remains unconfirmed.'
WHERE name = 'Bhupu Sainik Dental Pvt Ltd' AND "branchId" IS NULL;
