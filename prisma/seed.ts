import { addMissingLabTests } from "../src/server/lab/branch-price-list";
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { seedClientFoundation, seedDoctorRoster } from "./client-foundation-seed";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required to seed the local database.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const permissions = [
  "patients.read",
  "patients.write",
  "appointments.read",
  "appointments.write",
  "clinical.read",
  "clinical.write",
  "prescriptions.write",
  "billing.read",
  "billing.write",
  "prices.write",
  "reports.read",
  "staff.manage",
  "settings.manage",
  "lab.read",
  "lab.write",
  "lab.order",
  "lab.collect",
] as const;

const verifierPermissions = ["lab.result", "lab.verify"] as const;

const roles = [
  {
    code: "SUPER_ADMIN",
    name: "Super Admin",
    scope: "CENTRAL" as const,
    permissions,
  },
  {
    code: "ADMIN_ASSISTANT",
    name: "Admin Assistant",
    scope: "CENTRAL" as const,
    permissions,
  },
  {
    code: "BRANCH_ADMIN",
    name: "Branch Admin",
    scope: "BRANCH" as const,
    permissions: permissions.filter((code) => code !== "settings.manage"),
  },
  {
    code: "RECEPTIONIST",
    name: "Receptionist",
    scope: "BRANCH" as const,
    permissions: [
      "patients.read",
      "patients.write",
      "appointments.read",
      "appointments.write",
      "billing.read",
      "billing.write",
      "lab.read",
      "lab.order",
      "lab.collect",
    ],
  },
  {
    code: "DENTIST",
    name: "Dentist",
    scope: "BRANCH" as const,
    permissions: [
      "patients.read",
      "appointments.read",
      "lab.read",
      "lab.order",
      "clinical.read",
      "clinical.write",
      "prescriptions.write",
    ],
  },
  {
    code: "LAB_TECH",
    name: "Lab technician",
    scope: "BRANCH" as const,
    permissions: ["patients.read", "lab.read", "lab.write", "lab.order", "lab.collect", "lab.result"],
  },
  {
    code: "LAB_VERIFIER",
    name: "Lab verifier",
    scope: "BRANCH" as const,
    permissions: ["patients.read", "lab.read", "lab.collect", "lab.result", "lab.verify"],
  },
  {
    // Legacy role retained only for compatibility with existing accounts/tests.
    code: "CASHIER",
    name: "Cashier",
    scope: "BRANCH" as const,
    permissions: [
      "patients.read",
      "billing.read",
      "billing.write",
      "reports.read",
    ],
  },
] as const;

async function main() {
  if (process.argv.includes("--doctor-roster-only")) {
    await seedDoctorRoster(prisma);
    return;
  }
  for (const code of [...permissions, ...verifierPermissions]) {
    await prisma.permission.upsert({
      where: { code },
      update: {},
      create: { code },
    });
  }

  for (const definition of roles) {
    const role = await prisma.role.upsert({
      where: { code: definition.code },
      update: { name: definition.name, scope: definition.scope },
      create: {
        code: definition.code,
        name: definition.name,
        scope: definition.scope,
      },
    });
    for (const code of definition.permissions) {
      const permission = await prisma.permission.findUniqueOrThrow({
        where: { code },
      });
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId: role.id, permissionId: permission.id },
        },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      });
    }
  }

  if (process.env.NODE_ENV !== "production" && !process.argv.includes("--foundation-only")) {
    await seedSyntheticFixtures();
  }
  await seedClientFoundation(prisma);
  for (const branch of await prisma.branch.findMany({ select: { id: true } })) {
    await addMissingLabTests(prisma, branch.id);
  }
}

async function seedSyntheticFixtures() {
  for (const branch of [
    { code: "B1", name: "Synthetic Branch One", district: "Demo district" },
    { code: "B2", name: "Synthetic Branch Two", district: "Demo district" },
  ]) {
    await prisma.branch.upsert({
      where: { code: branch.code },
      update: {},
      create: branch,
    });
  }

  const [firstBranch, secondBranch] = await Promise.all([
    prisma.branch.findUniqueOrThrow({ where: { code: "B1" } }),
    prisma.branch.findUniqueOrThrow({ where: { code: "B2" } }),
  ]);

  const dentistRole = await prisma.role.findUniqueOrThrow({
    where: { code: "DENTIST" },
  });
  for (const [branch, code, name] of [
    [firstBranch, "B1", "Synthetic Dentist One"],
    [secondBranch, "B2", "Synthetic Dentist Two"],
  ] as const) {
    const user = await prisma.user.upsert({
      where: { email: `synthetic.dentist.${code.toLowerCase()}@example.invalid` },
      update: {},
      create: {
        id: `synthetic-dentist-${code.toLowerCase()}`,
        name,
        email: `synthetic.dentist.${code.toLowerCase()}@example.invalid`,
        roleId: dentistRole.id,
        branchId: branch.id,
      },
    });
    await prisma.staffProfile.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        branchId: branch.id,
        designation: "Dentist",
      },
    });
  }

  const patient = await prisma.patient.upsert({
    where: { patientNumber: "SYN-0001" },
    update: {},
    create: { patientNumber: "SYN-0001", name: "Synthetic Patient One" },
  });

  for (const branch of [firstBranch, secondBranch]) {
    await prisma.branchPatient.upsert({
      where: {
        branchId_patientId: { branchId: branch.id, patientId: patient.id },
      },
      update: {},
      create: { branchId: branch.id, patientId: patient.id },
    });
  }

  const branchOnlyPatient = await prisma.patient.upsert({
    where: { patientNumber: "SYN-0002" },
    update: {},
    create: { patientNumber: "SYN-0002", name: "Synthetic Patient Two" },
  });
  await prisma.branchPatient.upsert({
    where: {
      branchId_patientId: {
        branchId: firstBranch.id,
        patientId: branchOnlyPatient.id,
      },
    },
    update: {},
    create: { branchId: firstBranch.id, patientId: branchOnlyPatient.id },
  });

  const category = await prisma.serviceCategory.upsert({
    where: { code: "DEMO_CARE" },
    update: {},
    create: { code: "DEMO_CARE", name: "Synthetic care" },
  });
  const service = await prisma.service.upsert({
    where: { code: "DEMO_CONSULT" },
    update: {},
    create: {
      code: "DEMO_CONSULT",
      name: "Synthetic consultation",
      categoryId: category.id,
    },
  });

  for (const [branch, amountPaisa] of [
    [firstBranch, 100_000n],
    [secondBranch, 120_000n],
  ] as const) {
    await prisma.branchPrice.upsert({
      where: {
        branchId_serviceId: { branchId: branch.id, serviceId: service.id },
      },
      update: {},
      create: { branchId: branch.id, serviceId: service.id, amountPaisa },
    });
  }

  console.info(
    "Seeded synthetic branches, dentists, patients, roles, and prices.",
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
