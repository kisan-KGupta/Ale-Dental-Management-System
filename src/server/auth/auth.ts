import { prismaAdapter } from "@better-auth/prisma-adapter";
import { betterAuth } from "better-auth/minimal";
import { APIError } from "better-auth/api";
import { prisma } from "@/server/db/prisma";

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 12,
  },
  session: {
    expiresIn: 60 * 60 * 8,
    updateAge: 60 * 30,
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const user = await prisma.user.findUnique({
            where: { id: session.userId },
            select: { active: true, role: { select: { active: true } }, branch: { select: { active: true } } },
          });
          if (!user?.active || !user.role.active || user.branch?.active === false) {
            throw new APIError("FORBIDDEN", { message: "This account is inactive." });
          }
        },
      },
    },
  },
});
