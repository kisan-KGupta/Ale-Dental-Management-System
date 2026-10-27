ALTER TABLE "Branch" ADD COLUMN "branchHeadName" text, ADD COLUMN "legalName" text;
ALTER TABLE "User" ADD COLUMN phone text, ADD COLUMN "isTraining" boolean NOT NULL DEFAULT false;

CREATE TABLE "DoctorDirectory" (
  id text PRIMARY KEY,
  "fullName" text NOT NULL UNIQUE,
  specialty text,
  qualifications text,
  "licenseNumber" text,
  contact text,
  active boolean NOT NULL DEFAULT true,
  "consultationAvailable" boolean NOT NULL DEFAULT false,
  "appointmentEligible" boolean NOT NULL DEFAULT false,
  "staffProfileId" text UNIQUE REFERENCES "StaffProfile"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  "updatedAt" timestamptz(3) NOT NULL,
  CONSTRAINT "DoctorDirectory_booking_link" CHECK (NOT "appointmentEligible" OR "staffProfileId" IS NOT NULL)
);

CREATE TABLE "DoctorAffiliation" (
  "doctorId" text NOT NULL REFERENCES "DoctorDirectory"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  "branchId" text NOT NULL REFERENCES "Branch"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  PRIMARY KEY ("doctorId", "branchId")
);

CREATE TABLE IF NOT EXISTS "PendingClinicIdentity" (
  id text PRIMARY KEY,
  name text NOT NULL UNIQUE,
  "branchId" text,
  note text NOT NULL
);
