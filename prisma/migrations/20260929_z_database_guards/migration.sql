-- Prisma does not model these PostgreSQL checks and exclusion constraints.
-- Keep them in a versioned migration and exercise them in integration tests.

ALTER TABLE "BranchPrice"
  ADD CONSTRAINT "BranchPrice_amountPaisa_positive" CHECK ("amountPaisa" > 0);

ALTER TABLE "TreatmentItem"
  ADD CONSTRAINT "TreatmentItem_estimatedCostPaisa_nonnegative" CHECK ("estimatedCostPaisa" >= 0);

ALTER TABLE "Invoice"
  ADD CONSTRAINT "Invoice_amounts_valid" CHECK (
    "subtotalPaisa" >= 0 AND
    "discountPaisa" >= 0 AND
    "totalPaisa" >= 0 AND
    "totalPaisa" = "subtotalPaisa" - "discountPaisa"
  );

ALTER TABLE "InvoiceLine"
  ADD CONSTRAINT "InvoiceLine_amounts_valid" CHECK (
    "quantity" > 0 AND
    "unitPricePaisa" >= 0 AND
    "totalPaisa" = "quantity" * "unitPricePaisa"
  );

ALTER TABLE "Payment"
  ADD CONSTRAINT "Payment_amountPaisa_positive" CHECK ("amountPaisa" > 0);

ALTER TABLE "PaymentAllocation"
  ADD CONSTRAINT "PaymentAllocation_amountPaisa_positive" CHECK ("amountPaisa" > 0);

ALTER TABLE "Expense"
  ADD CONSTRAINT "Expense_amountPaisa_nonnegative" CHECK ("amountPaisa" >= 0);

ALTER TABLE "Appointment"
  ADD CONSTRAINT "Appointment_time_order" CHECK ("startTime" < "endTime");

ALTER TABLE "Patient"
  ADD CONSTRAINT "Patient_identity_nonblank" CHECK (
    length(btrim("name")) > 0 AND length(btrim("patientNumber")) > 0
  );

CREATE UNIQUE INDEX "User_email_lower_key" ON "User" (lower("email"));

CREATE OR REPLACE FUNCTION enforce_user_role_branch() RETURNS trigger AS $$
DECLARE
  role_scope "RoleScope";
BEGIN
  SELECT "scope" INTO role_scope FROM "Role" WHERE "id" = NEW."roleId";
  IF role_scope = 'CENTRAL' AND NEW."branchId" IS NOT NULL THEN
    RAISE EXCEPTION 'Central staff cannot have a branch assignment';
  ELSIF role_scope = 'BRANCH' AND NEW."branchId" IS NULL THEN
    RAISE EXCEPTION 'Branch staff must have one branch assignment';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "User_role_branch_guard"
  BEFORE INSERT OR UPDATE OF "roleId", "branchId" ON "User"
  FOR EACH ROW EXECUTE FUNCTION enforce_user_role_branch();

CREATE OR REPLACE FUNCTION prevent_active_role_scope_change() RETURNS trigger AS $$
BEGIN
  IF NEW."scope" <> OLD."scope" AND EXISTS (
    SELECT 1 FROM "User" WHERE "roleId" = OLD."id"
  ) THEN
    RAISE EXCEPTION 'Cannot change the scope of a role assigned to staff';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "Role_scope_guard"
  BEFORE UPDATE OF "scope" ON "Role"
  FOR EACH ROW EXECUTE FUNCTION prevent_active_role_scope_change();

-- An active dentist cannot be booked for overlapping time intervals.
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE "Appointment"
  ADD CONSTRAINT "Appointment_doctor_no_overlap"
  EXCLUDE USING gist (
    "doctorId" WITH =,
    tsrange("date" + "startTime", "date" + "endTime", '[)') WITH &&
  ) WHERE (
    "status" IN (
      'CONFIRMED'::"AppointmentStatus",
      'CHECKED_IN'::"AppointmentStatus",
      'IN_TREATMENT'::"AppointmentStatus"
    )
  );
