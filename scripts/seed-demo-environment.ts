import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { prisma } from "../src/server/db/prisma";
import { nepalToday } from "../src/lib/dates";

/**
 * Isolated Demo / Training Environment Provisioning Script
 * 
 * Creates isolated demo users for client walkthroughs across all 6 roles:
 * - SUPER_ADMIN (Central Super Admin)
 * - RECEPTIONIST (Branch Receptionist)
 * - DENTIST (Branch Doctor)
 * - LAB_TECH (Lab Technician)
 * - LAB_VERIFIER (Lab Verifier / Pathologist)
 * - BRANCH_ADMIN (Branch Administrator)
 * 
 * All accounts use real Better Auth authentication and real PostgreSQL database models.
 * Operates only when ALLOW_DEMO_SEED="true" is provided.
 */

async function main() {
  const allowSeed = process.env.ALLOW_DEMO_SEED === "true";
  const databaseUrl = process.env.DATABASE_URL;

  if (!allowSeed) {
    throw new Error(
      "Safety guard: Demo seeding requires ALLOW_DEMO_SEED=true environment variable.\n" +
      "This prevents accidental execution in production environments."
    );
  }

  if (
    process.env.NODE_ENV === "production" ||
    !databaseUrl ||
    !["localhost", "127.0.0.1"].includes(new URL(databaseUrl).hostname)
  ) {
    throw new Error("Demo seeding is restricted to isolated local/training databases.");
  }

  const demoPassword = process.env.DEMO_PASSWORD?.trim() || "AleDemoPractice!2026";
  if (demoPassword.length < 12) {
    throw new Error("DEMO_PASSWORD must be at least 12 characters.");
  }

  console.log("----------------------------------------------------------------");
  console.log("ALE DENTAL ERP — ISOLATED DEMO / TRAINING ENVIRONMENT SETUP");
  console.log("----------------------------------------------------------------");

  // 1. Fetch available branches and roles
  const branches = await prisma.branch.findMany({
    where: { active: true },
    orderBy: { code: "asc" },
  });

  if (branches.length === 0) {
    throw new Error("Database has no active branches. Run database migrations and seed first.");
  }

  const primaryBranch = branches[0];
  const secondBranch = branches[1] ?? branches[0];

  const roles = await prisma.role.findMany({
    where: { active: true },
  });

  const roleMap = new Map(roles.map((r) => [r.code, r.id]));

  const requiredRoles = [
    "SUPER_ADMIN",
    "RECEPTIONIST",
    "DENTIST",
    "LAB_TECH",
    "LAB_VERIFIER",
    "BRANCH_ADMIN",
  ];

  for (const code of requiredRoles) {
    if (!roleMap.has(code)) {
      throw new Error(`Required role ${code} is missing from the database.`);
    }
  }

  // 2. Clean previous demo records (matching @demo.ale-dental.local)
  const existingDemoUsers = await prisma.user.findMany({
    where: { email: { endsWith: "@demo.ale-dental.local" } },
    select: { id: true, email: true },
  });

  if (existingDemoUsers.length > 0) {
    const demoUserIds = existingDemoUsers.map((u) => u.id);
    console.log(`Cleaning ${demoUserIds.length} existing demo accounts and associated data...`);

    // Clean audit events
    await prisma.auditEvent.deleteMany({
      where: {
        OR: [
          { actorId: { in: demoUserIds } },
          { subjectId: { in: demoUserIds } },
        ],
      },
    });

    // Clean sessions and accounts
    await prisma.session.deleteMany({
      where: { userId: { in: demoUserIds } },
    });

    await prisma.account.deleteMany({
      where: { userId: { in: demoUserIds } },
    });

    // Clean staff profiles
    await prisma.staffProfile.deleteMany({
      where: { userId: { in: demoUserIds } },
    });

    // Clean users
    await prisma.user.deleteMany({
      where: { id: { in: demoUserIds } },
    });
  }

  // 3. Define Demo Personas
  const demoUsers = [
    {
      name: "Dr. Manoj Ale (Demo Central Admin)",
      email: "demo-admin@demo.ale-dental.local",
      roleCode: "SUPER_ADMIN",
      branchId: null,
      description: "Super Admin with full 5-branch oversight and administrative access",
    },
    {
      name: "Sita Sharma (Demo Receptionist)",
      email: "demo-reception@demo.ale-dental.local",
      roleCode: "RECEPTIONIST",
      branchId: primaryBranch.id,
      description: "Front-desk receptionist for patient intake, bookings, and billing",
    },
    {
      name: "Dr. Rajesh Thapa (Demo Dental Surgeon)",
      email: "demo-doctor@demo.ale-dental.local",
      roleCode: "DENTIST",
      branchId: primaryBranch.id,
      isDentist: true,
      description: "Consulting dentist for clinical notes, treatment plans & prescriptions",
    },
    {
      name: "Prakash KC (Demo Lab Tech)",
      email: "demo-labtech@demo.ale-dental.local",
      roleCode: "LAB_TECH",
      branchId: primaryBranch.id,
      description: "Laboratory technician for sample collection and result entry",
    },
    {
      name: "Dr. Sunita Gurung (Demo Lab Verifier)",
      email: "demo-verifier@demo.ale-dental.local",
      roleCode: "LAB_VERIFIER",
      branchId: primaryBranch.id,
      description: "Authorized clinical pathologist for report verification and release",
    },
    {
      name: "Bikash Pandey (Demo Branch Admin)",
      email: "demo-branchadmin@demo.ale-dental.local",
      roleCode: "BRANCH_ADMIN",
      branchId: secondBranch.id,
      description: "Branch administrator for local team and operational reporting",
    },
  ];

  const hashedPassword = await hashPassword(demoPassword);
  const createdProfiles = [];

  for (const persona of demoUsers) {
    const userId = randomUUID();
    const user = await prisma.user.create({
      data: {
        id: userId,
        name: persona.name,
        email: persona.email,
        emailVerified: true,
        roleId: roleMap.get(persona.roleCode)!,
        branchId: persona.branchId,
        accounts: {
          create: {
            id: randomUUID(),
            providerId: "credential",
            accountId: userId,
            password: hashedPassword,
          },
        },
      },
    });

    if (persona.isDentist) {
      await prisma.staffProfile.create({
        data: {
          id: randomUUID(),
          userId: user.id,
          branchId: persona.branchId!,
          designation: "Consultant Dental Surgeon",
          active: true,
        },
      });
    }

    createdProfiles.push({
      role: persona.roleCode,
      name: persona.name,
      email: persona.email,
      description: persona.description,
    });
  }

  // 4. Create synthetic training patient record
  const demoPatientId = randomUUID();
  const demoPatientNumber = `DEMO-PAT-${Math.floor(1000 + Math.random() * 9000)}`;
  const demoPatient = await prisma.patient.create({
    data: {
      id: demoPatientId,
      patientNumber: demoPatientNumber,
      name: "Training Patient (Demo Dataset)",
      phone: "+977-9800000000",
      birthDate: "1994-06-15",
      gender: "FEMALE",
      address: "Butwal-04, Traffic Chowk",
      branchRegistrations: {
        create: {
          branchId: primaryBranch.id,
          registerNumber: `B1-${demoPatientNumber}`,
        },
      },
    },
  });

  console.log(`Created synthetic demo patient: ${demoPatient.name} (${demoPatient.patientNumber})`);

  console.log("\nDEMO ACCOUNTS PROVISIONED SUCCESSFULLY:");
  console.log("================================================================");
  for (const prof of createdProfiles) {
    console.log(`Role:        ${prof.role.padEnd(14)} (${prof.description})`);
    console.log(`Name:        ${prof.name}`);
    console.log(`Login Email: ${prof.email}`);
    console.log(`Password:    [CONFIGURED AS SPECIFIED IN ENVIRONMENT]`);
    console.log("----------------------------------------------------------------");
  }
  console.log("All accounts use real authentication with isolated synthetic data.");
  console.log("----------------------------------------------------------------\n");
}

main()
  .catch((err) => {
    console.error("Demo seeding failed:", err.message);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
