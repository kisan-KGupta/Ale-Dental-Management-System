import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

// Read-only lookup. The configured ID stays fixed even if an email is reassigned.
async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || !email?.includes("@")) throw new Error("Provide the owner email and configure DATABASE_URL.");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const rows = await db.user.findMany({
      where: { email: { equals: email, mode: "insensitive" } },
      select: {
        id: true, active: true, role: { select: { code: true, active: true, scope: true } },
        accounts: { where: { providerId: "credential", password: { not: null } }, select: { id: true } },
      },
      take: 2,
    });
    const owner = rows[0];
    if (rows.length !== 1 || !owner.active || !owner.role.active || owner.role.code !== "SUPER_ADMIN" ||
        owner.role.scope !== "CENTRAL" || owner.accounts.length !== 1) {
      throw new Error("Expected exactly one active Super Admin with a password. No access was changed.");
    }
    if (process.env.ALE_OWNER_USER_ID?.trim() && process.env.ALE_OWNER_USER_ID.trim() !== owner.id) {
      throw new Error("The configured owner and the supplied email do not match. Review the account before deployment.");
    }
    console.info("ALE_OWNER_USER_ID=" + owner.id);
  } finally {
    await db.$disconnect();
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
