import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { prisma } from "../src/server/db/prisma";

async function main() {
  const email = process.env.BOOTSTRAP_STAFF_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_STAFF_PASSWORD;
  const name = process.env.BOOTSTRAP_STAFF_NAME?.trim();
  const roleCode = process.env.BOOTSTRAP_STAFF_ROLE?.trim();
  const branchCode = process.env.BOOTSTRAP_STAFF_BRANCH?.trim();
  const databaseUrl = process.env.DATABASE_URL;

  if (
    process.env.NODE_ENV === "production" ||
    !databaseUrl ||
    !["localhost", "127.0.0.1"].includes(new URL(databaseUrl).hostname)
  ) {
    throw new Error("Staff bootstrap is only available for a local database.");
  }
  if (!email?.endsWith("@example.invalid") || !name || !roleCode) {
    throw new Error(
      "Set BOOTSTRAP_STAFF_EMAIL (@example.invalid), NAME, ROLE and PASSWORD.",
    );
  }
  if (!password || password.length < 12) {
    throw new Error("BOOTSTRAP_STAFF_PASSWORD must be at least 12 characters.");
  }

  const role = await prisma.role.findUnique({ where: { code: roleCode } });
  if (!role?.active) throw new Error("Choose an active seeded role.");
  const branch = branchCode
    ? await prisma.branch.findUnique({ where: { code: branchCode } })
    : null;
  if (role.scope === "BRANCH" && !branch?.active) {
    throw new Error("A branch role needs an active BOOTSTRAP_STAFF_BRANCH.");
  }
  if (role.scope === "CENTRAL" && branchCode) {
    throw new Error("A central role cannot have a branch assignment.");
  }
  if (await prisma.user.findUnique({ where: { email } })) {
    throw new Error("That staff email already exists. No account was changed.");
  }

  const id = randomUUID();
  await prisma.user.create({
    data: {
      id,
      name,
      email,
      emailVerified: true,
      roleId: role.id,
      branchId: branch?.id ?? null,
      accounts: {
        create: {
          id: randomUUID(),
          providerId: "credential",
          accountId: id,
          password: await hashPassword(password),
        },
      },
    },
  });
  console.info(`Created local synthetic ${role.code} account: ${email}`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
