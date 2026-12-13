import { auth } from "@/server/auth/auth";
import { prisma } from "@/server/db/prisma";
import { staffBranchScope } from "./staff-scope";
import { AccessError, type AccessContext } from "@/data/contracts/access";

export { AccessError, type AccessContext };

export async function requireAccess(
  requestHeaders: Headers,
  permission: string | string[],
  requestedBranchId?: string,
): Promise<AccessContext> {
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) throw new AccessError(401, "Sign in is required.");

  if (!session.session.verifiedFactor || !session.user.twoFactorEnabled) {
    throw new AccessError(401, "Complete authenticator verification to access the clinic.");
  }

  // Always read role, active state, and branch from the database. Neither a
  // client-supplied branch nor a cached session claim is an access boundary.
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: {
      branch: { select: { active: true } },
      role: {
        include: { permissions: { include: { permission: true } } },
      },
    },
  });
  if (!user?.active || !user.role.active || user.branch?.active === false) {
    throw new AccessError(403, "This account is inactive.");
  }

  const permissions = new Set(
    user.role.permissions.map(({ permission: item }) => item.code),
  );
  const required = Array.isArray(permission) ? permission : [permission];
  if (!required.some((p) => permissions.has(p))) {
    throw new AccessError(403, "This action is not permitted.");
  }

  return {
    userId: user.id,
    roleCode: user.role.code,
    ...staffBranchScope(user, requestedBranchId),
    permissions,
  };
}
