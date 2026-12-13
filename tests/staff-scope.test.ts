import test from "node:test";
import assert from "node:assert/strict";
import { staffBranchScope } from "../src/server/access/staff-scope";

test("only the configured owner with the active Super Admin role can cross branches", () => {
  const original = process.env.ALE_OWNER_USER_ID;
  const owner = { id: "owner", branchId: null, role: { code: "SUPER_ADMIN", scope: "CENTRAL" } };
  const doctor = { id: "dentist", branchId: "tansen", role: { code: "DENTIST", scope: "BRANCH" } };
  try {
    delete process.env.ALE_OWNER_USER_ID;
    assert.throws(() => staffBranchScope(owner));
    process.env.ALE_OWNER_USER_ID = owner.id;
    assert.equal(staffBranchScope(owner).isCentral, true);
    assert.throws(() => staffBranchScope({ ...owner, id: "second-admin" }));
    assert.throws(() => staffBranchScope({ ...owner, role: { code: "ADMIN_ASSISTANT", scope: "CENTRAL" } }));
    assert.deepEqual(staffBranchScope(doctor), { isCentral: false, branchId: "tansen" });
    assert.throws(() => staffBranchScope(doctor, "butwal"));
    assert.throws(() => staffBranchScope({ ...doctor, branchId: null }));
  } finally {
    if (original === undefined) delete process.env.ALE_OWNER_USER_ID;
    else process.env.ALE_OWNER_USER_ID = original;
  }
});
