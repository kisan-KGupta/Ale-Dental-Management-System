-- Additive foundation; global patient IDs and clinical/financial history remain intact.
CREATE FUNCTION patient_lookup_token() RETURNS text LANGUAGE sql VOLATILE AS $$
  SELECT replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
$$;
ALTER TABLE "Branch" ADD COLUMN "isHead" boolean NOT NULL DEFAULT false,
 ADD COLUMN "publicListed" boolean NOT NULL DEFAULT false, ADD COLUMN "phone" text,
 ADD COLUMN "registerCounter" integer NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX "Branch_one_head" ON "Branch" ("isHead") WHERE "isHead";
ALTER TABLE "Patient" ADD COLUMN "active" boolean NOT NULL DEFAULT true,
 ADD COLUMN "qrToken" text NOT NULL DEFAULT patient_lookup_token();
CREATE UNIQUE INDEX "Patient_qrToken_key" ON "Patient"("qrToken");
ALTER TABLE "BranchPatient" ADD COLUMN "registerNumber" text;
WITH numbered AS (
 SELECT bp."branchId", bp."patientId", b."code" || '-P-' || lpad(row_number() OVER (PARTITION BY bp."branchId" ORDER BY bp."registeredAt", bp."patientId")::text, 6, '0') AS number
 FROM "BranchPatient" bp JOIN "Branch" b ON b.id=bp."branchId"
) UPDATE "BranchPatient" bp SET "registerNumber"=n.number FROM numbered n WHERE bp."branchId"=n."branchId" AND bp."patientId"=n."patientId";
UPDATE "Branch" b SET "registerCounter"=(SELECT count(*) FROM "BranchPatient" bp WHERE bp."branchId"=b.id);
ALTER TABLE "BranchPatient" ALTER COLUMN "registerNumber" SET NOT NULL;
CREATE UNIQUE INDEX "BranchPatient_registerNumber_key" ON "BranchPatient"("registerNumber");
CREATE FUNCTION assign_branch_register_number() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE next_number integer; branch_code text;
BEGIN
 UPDATE "Branch" SET "registerCounter"="registerCounter"+1 WHERE id=NEW."branchId" RETURNING "registerCounter",code INTO next_number,branch_code;
 IF branch_code IS NULL THEN RAISE EXCEPTION 'Unknown registration branch'; END IF;
 NEW."registerNumber" := branch_code || '-P-' || lpad(next_number::text, greatest(6,length(next_number::text)), '0');
 RETURN NEW;
END; $$;
CREATE TRIGGER branch_register_number BEFORE INSERT ON "BranchPatient" FOR EACH ROW EXECUTE FUNCTION assign_branch_register_number();
ALTER TABLE "Prescription" ADD COLUMN "qrToken" text NOT NULL DEFAULT patient_lookup_token();
CREATE UNIQUE INDEX "Prescription_qrToken_key" ON "Prescription"("qrToken");
ALTER TABLE "TestRequest" ADD COLUMN "qrToken" text NOT NULL DEFAULT patient_lookup_token();
CREATE UNIQUE INDEX "TestRequest_qrToken_key" ON "TestRequest"("qrToken");
CREATE TYPE "InvoiceCategory" AS ENUM ('DENTAL', 'LAB', 'COMBINED');
ALTER TABLE "Invoice" ADD COLUMN "category" "InvoiceCategory" NOT NULL DEFAULT 'DENTAL', ADD COLUMN "qrToken" text NOT NULL DEFAULT patient_lookup_token();
CREATE UNIQUE INDEX "Invoice_qrToken_key" ON "Invoice"("qrToken");
ALTER TABLE "Payment" ADD COLUMN "qrToken" text NOT NULL DEFAULT patient_lookup_token();
CREATE UNIQUE INDEX "Payment_qrToken_key" ON "Payment"("qrToken");
CREATE TABLE "LabTest" (
 id text PRIMARY KEY, "branchId" text NOT NULL REFERENCES "Branch"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 name text NOT NULL, department text NOT NULL, unit text, "referenceRange" text, method text,
 "pricePaisa" bigint CHECK ("pricePaisa" >= 0), active boolean NOT NULL DEFAULT true,
 "updatedAt" timestamptz(3) NOT NULL,
 CONSTRAINT "LabTest_branchId_name_key" UNIQUE ("branchId",name)
);
