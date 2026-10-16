import "dotenv/config";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { prisma } from "../src/server/db/prisma";

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (process.env.NODE_ENV === "production" || !databaseUrl || !["localhost", "127.0.0.1"].includes(new URL(databaseUrl).hostname)) {
    throw new Error("Initial Super Admin setup is restricted to local PostgreSQL.");
  }
  if (await prisma.user.count({ where: { role: { code: "SUPER_ADMIN" }, active: true } })) {
    console.info("An active Super Admin already exists. Sign in with that account or use an approved recovery procedure. No account was created.");
    return;
  }
  const role = await prisma.role.findUniqueOrThrow({ where: { code: "SUPER_ADMIN" } });
  const head = await prisma.branch.findFirstOrThrow({ where: { isHead: true, active: true } });
  const prompt = createInterface({ input: stdin, output: stdout });
  let name: string, email: string;
  try {
    name = (await prompt.question("Administrator full name: ")).trim();
    email = (await prompt.question("Administrator email: ")).trim().toLowerCase();
  } finally { prompt.close(); }
  if (name.length < 2 || name.length > 80 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid name and email.");
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const id = randomUUID();
  await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(78112026)`;
    if (await tx.user.count({ where: { role: { code: "SUPER_ADMIN" }, active: true } })) throw new Error("An active Super Admin now exists. No duplicate was created.");
    if (await tx.user.findUnique({ where: { email } })) throw new Error("This email already belongs to a staff account.");
    await tx.user.create({ data: { id, name, email, roleId: role.id, homeBranchId: head.id, setupTokens: { create: { tokenHash, expiresAt: new Date(Date.now() + 30 * 60 * 1000) } } } });
    await tx.auditEvent.create({ data: { action: "staff.local_admin_initialized", subject: "user", subjectId: id, branchId: head.id } });
  });
  console.info("Local Super Admin created. Open this single-use setup path in the local app within 30 minutes:");
  console.info(`/setup-password?token=${token}`);
  console.info("Choose a personal password there. This link will not be shown again.");
}

main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; }).finally(async () => prisma.$disconnect());
