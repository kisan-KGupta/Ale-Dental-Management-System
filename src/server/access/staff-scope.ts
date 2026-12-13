import { AccessError } from "@/data/contracts/access";

export function staffBranchScope(user: {
  id: string; branchId: string | null; role: { scope: string; code: string };
}, requestedBranchId?: string) {
  const isCentral = user.role.scope === "CENTRAL" && user.role.code === "SUPER_ADMIN"
    && user.id === process.env.ALE_OWNER_USER_ID?.trim();
  if (isCentral) return { isCentral, branchId: requestedBranchId ?? null };
  if (user.role.scope !== "BRANCH" || !user.branchId) {
    throw new AccessError(403, "Ask the clinic administrator to confirm your branch assignment.");
  }
  if (requestedBranchId && requestedBranchId !== user.branchId) {
    throw new AccessError(403, "This branch is outside your access.");
  }
  return { isCentral, branchId: user.branchId };
}
