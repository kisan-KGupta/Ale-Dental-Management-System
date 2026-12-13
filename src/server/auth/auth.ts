import { prismaAdapter } from "better-auth/adapters/prisma";
import { betterAuth } from "better-auth/minimal";
import { APIError } from "better-auth/api";
import { bearer } from "better-auth/plugins";
import { prisma } from "@/server/db/prisma";
import { staffBranchScope } from "@/server/access/staff-scope";

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  plugins: [bearer()],
  disabledPaths: ["/two-factor/disable", "/two-factor/get-totp-uri"],

  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 12,
  },
  session: {
    additionalFields: { verifiedFactor: { type: "boolean", input: false, defaultValue: false } },
    expiresIn: 60 * 60 * 8,
    updateAge: 60 * 30,
  },
  rateLimit: {
    // Better Auth enables this in production. A shared proxy limit is still
    // required when the app runs on more than one server instance.
    customRules: { "/sign-in/email": { window: 60, max: 5 } },
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const user = await prisma.user.findUnique({
            where: { id: session.userId },
            select: { id: true, active: true, branchId: true, role: { select: { active: true, scope: true, code: true } }, branch: { select: { active: true } } },
          });
          if (!user?.active || !user.role.active || user.branch?.active === false) {
            throw new APIError("FORBIDDEN", { message: "This account is inactive." });
          }
          try {
            staffBranchScope(user);
          } catch {
            throw new APIError("FORBIDDEN", { message: "Ask the clinic administrator to confirm your branch assignment." });
          }
          const verifiedFactor = false;
          return { data: { ...session, verifiedFactor } };
        },
      },
    },
  },
});
