import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { prisma } from "../../src/server/db/prisma";
import { auth } from "../../src/server/auth/auth";
import { requireAccess } from "../../src/server/access/access";
import { registerPatient } from "../../src/server/patients/register-patient";
import { attachPatient } from "../../src/server/patients/attach-patient";
import { patientSummary, resolvePatientQr } from "../../src/server/patients/summary";
import { GET as scan } from "../../src/app/patients/scan/[token]/route";
import { POST as saveLab, GET as listLab } from "../../src/app/api/lab-tests/route";
import { POST as saveBranch } from "../../src/app/api/branches/route";
import { createStaff } from "../../src/server/auth/staff-setup";
import { staffReturnPath } from "../../src/lib/staff-return-path";
import { POST as importRows } from "../../src/app/api/import/route";
import { GET as exportRows } from "../../src/app/api/export/route";

const base = process.env.BETTER_AUTH_URL!;
const users: string[] = [], patients: string[] = [], tests: string[] = [], branches: string[] = [];
function request(path: string, headers = new Headers(), body?: object) { return new Request(`${base}${path}`, { method: body ? "POST" : "GET", headers: { ...Object.fromEntries(headers), "content-type": "application/json", origin: base }, ...(body ? { body: JSON.stringify(body) } : {}) }); }
async function staff(code: string, branchId: string | null) {
  const id = randomUUID(); users.push(id); const role = await prisma.role.findUniqueOrThrow({ where: { code } });
  const password = "SyntheticFoundation!123456789";
  await prisma.user.create({ data: { id, name: "Synthetic foundation staff", email: `${id}@example.invalid`, roleId: role.id, branchId, accounts: { create: { id: randomUUID(), providerId: "credential", accountId: id, password: await hashPassword(password) } } } });
  const response = await auth.handler(request("/api/auth/sign-in/email", new Headers(), { email: `${id}@example.invalid`, password }));
  assert.equal(response.status,200); return { id, headers: new Headers({ cookie: response.headers.getSetCookie().map(item=>item.split(";")[0]).join("; ") }) };
}

test("client foundation preserves identities, scopes lab and protects QR lookup", async t => {
  const head = await prisma.branch.findUniqueOrThrow({ where: { code: "ALE-BTL-01" } });
  const otherBranch = await prisma.branch.findUniqueOrThrow({ where: { code: "ALE-PAL-01" } });
  const admin = await staff("SUPER_ADMIN", null), reception = await staff("RECEPTIONIST", head.id), dentist = await staff("DENTIST", head.id), other = await staff("RECEPTIONIST", otherBranch.id), tech = await staff("LAB_TECH", head.id);
  const adminAccess = await requireAccess(admin.headers,"patients.read");
  const receptionAccess = await requireAccess(reception.headers,"patients.write");
  try {
    await t.test("five public branches and receptionist billing permission", async () => {
      assert.equal(await prisma.branch.count({ where: { publicListed: true, code: { in: ["ALE-BTL-01", "ALE-BTL-02", "ALE-BTL-03", "ALE-PAL-01", "ALE-PAL-02"] } } }),5);
      assert.equal(head.isHead,true);
      assert.equal((await requireAccess(reception.headers,"billing.write")).branchId,head.id);
      await assert.rejects(()=>requireAccess(reception.headers,"clinical.write"));
      await assert.rejects(()=>requireAccess(tech.headers,"billing.write"));
    });
    const created = await Promise.all([0,1].map(async index => {
      const patient = await registerPatient(receptionAccess, { name: `Synthetic QR ${randomUUID()} ${index}`, phone:null, confirmPossibleDuplicate:false }); patients.push(patient.id); return prisma.patient.findUniqueOrThrow({ where: { id: patient.id }, include:{registrations:true} });
    }));
    const patient = created[0];
    await t.test("bulk updates respect registration membership and scoped exports omit other registers", async () => {
      const form = new FormData();
      form.set("conflictMode", "update");
      form.set("file", new File([JSON.stringify([{ patientNumber: patient.patientNumber, name: "Synthetic update" }])], "patients.json"));
      const imported = await importRows(new Request(base + "/api/import", { method: "POST", headers: other.headers, body: form }));
      assert.equal(imported.status, 200);
      assert.equal((await imported.json()).skipped, 1);
      assert.equal((await prisma.patient.findUniqueOrThrow({ where: { id: patient.id } })).name, patient.name);
      const secondRegistration = await prisma.branchPatient.create({ data: { branchId: otherBranch.id, patientId: created[1].id } });
      const exported = await exportRows(request("/api/export?entity=patients&format=json", reception.headers));
      assert.equal(exported.status, 200);
      const rows = await exported.json() as Record<string, string>[];
      const row = rows.find(item => item["Patient ID"] === created[1].patientNumber);
      assert.ok(row);
      assert.ok(row["Branch Registers"].includes(created[1].registrations[0].registerNumber));
      assert.ok(!row["Branch Registers"].includes(secondRegistration.registerNumber));
    });
    await t.test("concurrent branch numbers and opaque QR tokens are unique", async () => {
      assert.notEqual(created[0].registrations[0].registerNumber,created[1].registrations[0].registerNumber);
      for (const item of created) { assert.match(item.registrations[0].registerNumber,/^ALE-BTL-01-P-\d{6,}$/); assert.match(item.qrToken,/^[a-f0-9]{64}$/); assert.ok(!item.qrToken.includes(item.patientNumber)); }
      assert.notEqual(created[0].qrToken,created[1].qrToken);
      await assert.rejects(()=>prisma.patient.update({ where:{id:created[1].id},data:{qrToken:patient.qrToken} }));
    });
    await t.test("QR sign-in redirect retains only an allowlisted lookup path", async () => {
      const response = await scan(request(`/patients/scan/${patient.qrToken}`),{params:Promise.resolve({token:patient.qrToken})});
      assert.equal(response.status,303); assert.equal(response.headers.get("location"),`/login?next=${encodeURIComponent(`/patients/scan/${patient.qrToken}`)}`);
      assert.equal(staffReturnPath("https://outside.invalid"),"/app/live-dashboard"); assert.equal(staffReturnPath("//outside.invalid"),"/app/live-dashboard");
      assert.equal(staffReturnPath(`/lab/reports/scan/${"a".repeat(64)}`), `/lab/reports/scan/${"a".repeat(64)}`);
      assert.equal(staffReturnPath("/lab/reports/scan/not-a-token"), "/app/live-dashboard");
    });
    await t.test("authorized staff scan audits and other branches receive no patient details", async () => {
      for (const actor of [reception,dentist]) {
        const response = await scan(request(`/patients/scan/${patient.qrToken}`,actor.headers),{params:Promise.resolve({token:patient.qrToken})}); assert.equal(response.status,303); assert.equal(response.headers.get("location"),`/app/live-patients/${patient.id}`);
      }
      const denied = await scan(request(`/patients/scan/${patient.qrToken}`,other.headers),{params:Promise.resolve({token:patient.qrToken})}); assert.equal(denied.status,404); assert.ok(!(await denied.text()).includes(patient.name));
      assert.equal(await prisma.auditEvent.count({where:{subjectId:patient.id,action:"patient.qr_scanned"}}),2);
      assert.deepEqual((await patientSummary(receptionAccess,patient.id)).visits,[]);
      await prisma.patient.update({where:{id:patient.id},data:{active:false}}); await assert.rejects(()=>resolvePatientQr(adminAccess,patient.qrToken)); await prisma.patient.update({where:{id:patient.id},data:{active:true}});
    });
    await t.test("cross-branch registration retains global identity and gets local number",async()=>{
      await attachPatient({...adminAccess,branchId:otherBranch.id},{patientNumber:patient.patientNumber,name:patient.name,identityConfirmed:true});
      const second = await prisma.branchPatient.findUniqueOrThrow({where:{branchId_patientId:{branchId:otherBranch.id,patientId:patient.id}}}); assert.match(second.registerNumber,/^ALE-PAL-01-P-/);
      assert.equal((await prisma.patient.findUniqueOrThrow({where:{id:patient.id}})).qrToken,patient.qrToken);
    });
    await t.test("lab catalogue validates prices and enforces branch permissions",async()=>{
      const input={branchId:head.id,name:`Synthetic Lab ${randomUUID()}`,department:"Other",unit:"",referenceRange:"",method:"",price:"125.50",active:true};
      assert.equal((await saveLab(request("/api/lab-tests",new Headers(),input))).status,401);
      assert.equal((await saveLab(request("/api/lab-tests",reception.headers,input))).status,403);
      assert.equal((await saveLab(request("/api/lab-tests",other.headers,input))).status,403);
      assert.equal((await saveLab(request("/api/lab-tests",tech.headers,{...input,price:"-1"}))).status,400);
      const response=await saveLab(request("/api/lab-tests",tech.headers,input)); assert.equal(response.status,200,await response.clone().text()); const {id}=await response.json(); tests.push(id);
      const row=await prisma.labTest.findUniqueOrThrow({where:{id}}); assert.equal(row.pricePaisa,BigInt(12550));
      const edit=await saveLab(request("/api/lab-tests",tech.headers,{...input,id,expectedUpdatedAt:row.updatedAt.toISOString(),price:"200.25",active:false})); assert.equal(edit.status,200);
      assert.equal((await prisma.labTest.findUniqueOrThrow({where:{id}})).active,false);
      assert.equal((await listLab(request(`/api/lab-tests?branchId=${head.id}`,other.headers))).status,403);
    });
    await t.test("central branch controls and head protection",async()=>{
      const input={code:`SYN-${randomUUID().slice(0,8).toUpperCase()}`,name:"Synthetic foundation branch",district:"",address:"",phone:"",active:true,publicListed:false};
      assert.equal((await saveBranch(request("/api/branches",reception.headers,input))).status,403);
      const response=await saveBranch(request("/api/branches",admin.headers,input)); assert.equal(response.status,200); const {branch}=await response.json(); branches.push(branch.id);
      assert.equal((await saveBranch(request("/api/branches",admin.headers,{...input,id:branch.id,expectedUpdatedAt:branch.updatedAt,active:false}))).status,200);
      assert.equal((await saveBranch(request("/api/branches",admin.headers,{...input,id:head.id,code:head.code,expectedUpdatedAt:head.updatedAt.toISOString(),active:false}))).status,400);
    });
    await t.test("new central staff get head affiliation without branch scope",async()=>{
      const result=await createStaff(adminAccess,{name:"Synthetic assistant",email:`${randomUUID()}@example.invalid`,roleCode:"ADMIN_ASSISTANT"}); users.push(result.staff.id);
      const saved=await prisma.user.findUniqueOrThrow({where:{id:result.staff.id}}); assert.equal(saved.homeBranchId,head.id); assert.equal(saved.branchId,null);
      await assert.rejects(()=>createStaff(adminAccess,{name:"Synthetic legacy cashier",email:`${randomUUID()}@example.invalid`,roleCode:"CASHIER",branchId:head.id}));
    });
  } finally {
    await prisma.auditEvent.deleteMany({where:{actorId:{in:users}}});
    await prisma.labTest.deleteMany({where:{OR:[{id:{in:tests}},{branchId:{in:branches}}]}});
    await prisma.branchPatient.deleteMany({where:{patientId:{in:patients}}}); await prisma.patient.deleteMany({where:{id:{in:patients}}});
    await prisma.staffSetupToken.deleteMany({where:{userId:{in:users}}}); await prisma.session.deleteMany({where:{userId:{in:users}}}); await prisma.account.deleteMany({where:{userId:{in:users}}}); await prisma.user.deleteMany({where:{id:{in:users}}}); await prisma.branch.deleteMany({where:{id:{in:branches}}}); await prisma.$disconnect();
  }
});
