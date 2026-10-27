import { prisma } from "../src/server/db/prisma";
import { suppliedDoctors, clinicBranches } from "../prisma/client-foundation-seed";

async function main() {
  console.log("Seeding real doctors as active DENTIST staff profiles...");

  const dentistRole = await prisma.role.findFirstOrThrow({
    where: { code: "DENTIST" },
  });

  const branches = await prisma.branch.findMany({
    where: { code: { in: clinicBranches.map((b) => b.code) } },
  });

  const headBranch = branches.find((b) => b.code === "ALE-BTL-01")!;
  const bhupuBranch = branches.find((b) => b.code === "ALE-BTL-02")!;
  const bhupuBranch2 = branches.find((b) => b.code === "ALE-BTL-03");

  const targetBranches = [headBranch, bhupuBranch, bhupuBranch2].filter(Boolean) as typeof branches;

  for (const docName of suppliedDoctors) {
    const slug = docName.toLowerCase().replace(/[^a-z0-9]/g, "");

    for (const branch of targetBranches) {
      const userId = `usr-${slug}-${branch.code.toLowerCase()}`;
      const staffProfileId = `stf-${slug}-${branch.code.toLowerCase()}`;
      const email = `${slug}.${branch.code.toLowerCase()}@aledental.invalid`;

      // 1. Upsert User
      const user = await prisma.user.upsert({
        where: { id: userId },
        update: {
          name: docName,
          active: true,
          roleId: dentistRole.id,
          branchId: branch.id,
          homeBranchId: branch.id,
        },
        create: {
          id: userId,
          name: docName,
          email,
          active: true,
          roleId: dentistRole.id,
          branchId: branch.id,
          homeBranchId: branch.id,
        },
      });

      // 2. Upsert StaffProfile
      const staff = await prisma.staffProfile.upsert({
        where: { id: staffProfileId },
        update: {
          active: true,
          designation: "Consultant Dental Surgeon",
          branchId: branch.id,
        },
        create: {
          id: staffProfileId,
          userId: user.id,
          branchId: branch.id,
          designation: "Consultant Dental Surgeon",
          active: true,
        },
      });

      // 3. Link to DoctorDirectory if this is primary branch
      if (branch.code === "ALE-BTL-02" || (branch.code === "ALE-BTL-01" && docName.includes("Manoj"))) {
        await prisma.doctorDirectory.updateMany({
          where: { fullName: docName },
          data: {
            staffProfileId: staff.id,
            appointmentEligible: true,
            consultationAvailable: true,
          },
        });
      }
    }
  }

  console.log("Successfully seeded staff profiles for all real doctors across Butwal branches!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
