-- An administrative home does not grant or restrict branch record access.
-- Keep the existing CENTRAL/BRANCH assignment trigger unchanged.
ALTER TABLE "User" ADD COLUMN "homeBranchId" text;
ALTER TABLE "User" ADD CONSTRAINT "User_homeBranchId_fkey" FOREIGN KEY ("homeBranchId") REFERENCES "Branch"(id) ON DELETE RESTRICT ON UPDATE CASCADE;
