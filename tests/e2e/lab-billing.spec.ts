import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";
import { submitStaffSignIn } from "./support/staff-sign-in";

let db: Client;
const password = "SyntheticLabJourney!123456789";
const ids = { admin: randomUUID(), receptionist: randomUUID(), technician: randomUUID(), verifier: randomUUID(), dentist: randomUUID(), foreign: randomUUID() };
const patientId = randomUUID(), doctorProfileId = randomUUID(), visitId = randomUUID(), serviceId = randomUUID();
const patientName = `Synthetic lab journey ${randomUUID().slice(0, 8)}`;
const testName = `Synthetic lab browser ${randomUUID().slice(0, 8)}`;
const panelName = "Synthetic CBC " + patientId.slice(0, 8);
const requestId = randomUUID();
let branchId = "", foreignBranchId = "", orderId = "";

async function signIn(page: Page, userId: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Staff email").fill(`${userId}@example.invalid`);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await submitStaffSignIn(page);
  await page.goto("/app/live-lab");
  await expect(page.getByRole("heading", { name: "Lab", exact: true })).toBeVisible({ timeout: 20000 });
  await expect(page.getByRole("tab", { name: "Overview", exact: true })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: "All Workflows", exact: true }).click();
}

test.beforeEach(async () => {
  db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  branchId = (await db.query('SELECT id FROM "Branch" WHERE code=$1', ["ALE-BTL-01"])).rows[0].id;
  foreignBranchId = (await db.query('SELECT id FROM "Branch" WHERE code=$1', ["ALE-BTL-02"])).rows[0].id;
  const roles = { admin: "SUPER_ADMIN", receptionist: "RECEPTIONIST", technician: "LAB_TECH", verifier: "LAB_VERIFIER", dentist: "DENTIST", foreign: "RECEPTIONIST" } as const;
  for (const key of Object.keys(ids) as (keyof typeof ids)[]) {
    const roleId = (await db.query('SELECT id FROM "Role" WHERE code=$1', [roles[key]])).rows[0].id;
    const assignedBranch = key === "admin" ? null : key === "foreign" ? foreignBranchId : branchId;
    await db.query('INSERT INTO "User" (id,name,email,"roleId","branchId","updatedAt") VALUES ($1,$2,$3,$4,$5,NOW())', [ids[key], `Synthetic ${key}`, `${ids[key]}@example.invalid`, roleId, assignedBranch]);
    await db.query('INSERT INTO "Account" (id,"providerId","accountId","userId",password,"updatedAt") VALUES ($1,$2,$3,$4,$5,NOW())', [randomUUID(), "credential", ids[key], ids[key], await hashPassword(password)]);
  }
  await db.query('INSERT INTO "StaffProfile" (id,"userId","branchId",designation) VALUES ($1,$2,$3,$4)', [doctorProfileId, ids.dentist, branchId, "Dentist"]);
  await db.query('INSERT INTO "Patient" (id,"patientNumber",name,"updatedAt") VALUES ($1,$2,$3,NOW())', [patientId, `SYN-LAB-BR-${patientId.slice(0, 8)}`, patientName]);
  await db.query('INSERT INTO "BranchPatient" ("branchId","patientId") VALUES ($1,$2)', [branchId, patientId]);
  await db.query('INSERT INTO "Visit" (id,"branchId","patientId","doctorId","visitDate") VALUES ($1,$2,$3,$4,$5)', [visitId, branchId, patientId, doctorProfileId, "2036-12-14"]);
  await db.query('INSERT INTO "Service" (id,code,name) VALUES ($1,$2,$3)', [serviceId, `SYN-LAB-${serviceId.slice(0, 8)}`, "Synthetic dental service"]);
  await db.query('INSERT INTO "BranchPrice" ("branchId","serviceId","amountPaisa","updatedAt") VALUES ($1,$2,$3,NOW())', [branchId, serviceId, 75000]);
});

test.afterEach(async () => {
  const userIds = Object.values(ids);
  await db.query('DELETE FROM "ClinicalNote" WHERE "visitId"=$1', [visitId]);
  await db.query('DELETE FROM "FollowUp" WHERE "visitId"=$1', [visitId]);
  await db.query('DELETE FROM "Expense" WHERE description=$1', ["Synthetic supplies "+patientId]);
  const invoices = (await db.query('SELECT id FROM "Invoice" WHERE "patientId"=$1', [patientId])).rows.map(row => row.id);
  const payments = (await db.query('SELECT id FROM "Payment" WHERE "patientId"=$1', [patientId])).rows.map(row => row.id);
  await db.query('DELETE FROM "AuditEvent" WHERE "actorId"=ANY($1::text[])', [userIds]);
  await db.query('DELETE FROM "PaymentAllocation" WHERE "paymentId"=ANY($1::text[])', [payments]);
  await db.query('DELETE FROM "Payment" WHERE id=ANY($1::text[])', [payments]);
  await db.query('DELETE FROM "InvoiceLine" WHERE "invoiceId"=ANY($1::text[])', [invoices]);
  await db.query('DELETE FROM "Invoice" WHERE id=ANY($1::text[])', [invoices]);
  await db.query('DELETE FROM "LabResultEntry" WHERE "itemId" IN (SELECT id FROM "LabOrderItem" WHERE "orderId" IN (SELECT id FROM "LabOrder" WHERE "patientId"=$1))', [patientId]);
  await db.query('DELETE FROM "LabOrderEvent" WHERE "orderId" IN (SELECT id FROM "LabOrder" WHERE "patientId"=$1)', [patientId]);
  await db.query('DELETE FROM "LabOrderItem" WHERE "orderId" IN (SELECT id FROM "LabOrder" WHERE "patientId"=$1)', [patientId]);
  await db.query('DELETE FROM "LabOrder" WHERE "patientId"=$1', [patientId]);
  await db.query(`DELETE FROM "DispenseRecord" WHERE data->>'patientId'=$1`, [patientId]);
  await db.query('DELETE FROM "PrescriptionItem" WHERE "prescriptionId" IN (SELECT id FROM "Prescription" WHERE "patientId"=$1)', [patientId]);
  await db.query('DELETE FROM "Prescription" WHERE "patientId"=$1', [patientId]);
  await db.query('DELETE FROM "Visit" WHERE id=$1', [visitId]);
  await db.query('DELETE FROM "BranchPrice" WHERE "branchId"=$1 AND "serviceId"=$2', [branchId, serviceId]);
  await db.query('DELETE FROM "Service" WHERE id=$1', [serviceId]);
  await db.query('DELETE FROM "Appointment" WHERE "patientId"=$1', [patientId]);
  await db.query('DELETE FROM "AppointmentRequest" WHERE id=$1', [requestId]);
  await db.query('DELETE FROM "LabPanelTest" WHERE "panelId" IN (SELECT id FROM "LabPanel" WHERE name=$1 AND "branchId"=$2)', [panelName, branchId]);
  await db.query('DELETE FROM "LabPanel" WHERE name=$1 AND "branchId"=$2', [panelName, branchId]);
  await db.query('DELETE FROM "LabTest" WHERE name=$1', [testName]);
  await db.query('DELETE FROM "BranchPatient" WHERE "patientId"=$1', [patientId]);
  await db.query('DELETE FROM "Patient" WHERE id=$1', [patientId]);
  await db.query('DELETE FROM "StaffProfile" WHERE id=$1', [doctorProfileId]);
  await db.query('DELETE FROM "Session" WHERE "userId"=ANY($1::text[])', [userIds]);
  await db.query('DELETE FROM "Account" WHERE "userId"=ANY($1::text[])', [userIds]);
  await db.query('DELETE FROM "User" WHERE id=ANY($1::text[])', [userIds]);
  await db.end();
});

test("lab order to released report and branch-safe dental/lab billing", async ({ page, context }) => {
  test.setTimeout(360000);
  page.setDefaultTimeout(30000);
  await signIn(page, ids.admin);
  await page.getByLabel("Test name").fill(testName);
  await page.getByRole("combobox", { name: /^Department/ }).selectOption("Other");
  await page.getByLabel("Price (NPR, optional)").fill("250.00");
  await page.getByRole("button", { name: "Save lab test" }).click();
  await expect(page.getByRole("status")).toHaveText("Lab test saved.");
  const panelForm = page.locator("form").filter({ has: page.getByRole("button", {name:"Save panel"}) });
  await panelForm.getByLabel("Panel name / report heading").fill(panelName);
  await panelForm.getByLabel("Filter tests to include").fill(testName);
  await panelForm.getByRole("checkbox", {name:testName}).check();
  await panelForm.getByPlaceholder("Subheading (optional)").fill("RBC Indices");
  await panelForm.getByRole("button", {name:"Save panel"}).click();
  await expect(panelForm.getByRole("button", {name:"Save panel"})).toBeDisabled();
  const orderForm = page.getByRole("heading", { name: "New lab order" }).locator("..").locator("form");
  await expect(orderForm.getByRole("checkbox", { name: new RegExp(testName) })).toBeVisible({ timeout: 10000 });
  await orderForm.getByLabel("Registered patient").selectOption(patientId);
  await orderForm.getByLabel("Referring dentist").selectOption(doctorProfileId);
  await orderForm.getByLabel("Filter panels").fill(panelName);
  await orderForm.getByRole("checkbox", { name: new RegExp(panelName) }).check();
  await orderForm.getByRole("button", { name: "Save lab order" }).click();
  await expect(page.getByText(/Lab order LAB-.* saved\./)).toBeVisible({timeout:45000});
  orderId = (await db.query('SELECT id FROM "LabOrder" WHERE "patientId"=$1', [patientId])).rows[0].id;
  const itemId = (await db.query('SELECT id FROM "LabOrderItem" WHERE "orderId"=$1', [orderId])).rows[0].id;

  await signIn(page, ids.receptionist);
  await page.getByRole("tab", { name: /^Sample Collection \d/ }).click();
  await page.getByRole("row").filter({ hasText: patientName }).getByRole("button", { name: "Collect Sample" }).click();
  await expect(page.getByRole("status")).toContainText("updated to sample collected", { timeout: 15000 });

  await signIn(page, ids.technician);
  await page.getByRole("tab", { name: /^Result Entry/ }).click();
  await page.getByRole("button", { name: new RegExp(patientName) }).click();
  await expect(page.locator(".worksheet-table .panel-heading")).toHaveText(panelName);
  await expect(page.locator(".worksheet-table .panel-subheading")).toHaveText("RBC Indices");
  await page.getByPlaceholder(/Type finding/).fill("Synthetic textual result");
  await page.getByRole("button",{name:"Finalize & Print Lab Report"}).click();
  await expect(page).toHaveURL(new RegExp(`/app/live-lab/reports/${orderId}`), { timeout: 20000 });
  await expect(page.locator(".official-lab-report-sheet")).toContainText(patientName);
  await expect(page.getByText("Synthetic textual result")).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".official-lab-report-sheet")).toBeVisible();
  await expect(page.getByRole("button", { name: "Print released report" })).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  const token = (await db.query('SELECT "qrToken" FROM "LabOrder" WHERE id=$1', [orderId])).rows[0].qrToken as string;
  expect(token).toMatch(/^[a-f0-9]{64}$/);
  await context.clearCookies();
  await page.goto(`/lab/reports/scan/${token}`);
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByLabel("Staff email").fill(`${ids.dentist}@example.invalid`);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await submitStaffSignIn(page);
  await expect(page).toHaveURL(new RegExp(`/app/live-lab/reports/${orderId}`), { timeout: 20000 });
  await expect(page.getByText("Synthetic textual result")).toBeVisible();
  await context.clearCookies();
  await page.goto("/login");
  await page.getByLabel("Staff email").fill(`${ids.foreign}@example.invalid`);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await submitStaffSignIn(page);
  const foreignResponse = await page.goto(`/lab/reports/scan/${token}`);
  expect(foreignResponse?.status()).toBe(403);

  await signIn(page, ids.receptionist);
  const billing = "/app/live-billing?" + new URLSearchParams({ branchId, patientId });
  await page.goto(billing + "&category=LAB");
  await page.getByRole("checkbox", { name: new RegExp(testName) }).check();
  await page.locator(".tendered-input").fill("100");
  await page.getByRole("button", {name:"Issue & print"}).click();
  await expect(page.locator(".official-invoice-sheet")).toContainText("NPR 250.00", {timeout:30000});
  await expect(page.locator(".official-lab-report-sheet")).toHaveCount(0);
  await page.getByLabel("Invoice header").selectOption("Ale Medical Hall");
  await expect(page.locator(".official-invoice-sheet h1")).toHaveText("Ale Medical Hall");
  await page.emulateMedia({media:"print"});
  await expect(page.locator(".official-invoice-sheet")).toBeVisible();
  await expect(page.locator(".official-lab-report-sheet")).toHaveCount(0);
  await page.pdf({path:test.info().outputPath("invoice-a4.pdf"), preferCSSPageSize:true});
  await page.emulateMedia({media:"screen"});
  await page.goto(billing);
  await expect(page.locator(".tendered-input")).toBeDisabled();
  await page.locator(".procedure-select").selectOption(serviceId);
  await page.locator(".add-procedure-btn").click();
  await page.getByRole("button",{name:"Credit / Due"}).click();
  await page.getByRole("button",{name:"Save & Issue Bill"}).click();
  await expect(page.locator(".invoice-detail-modal")).toContainText("NPR 750.00", {timeout:30000});
  const savedStatement = await context.request.get("/api/billing/statement?" + new URLSearchParams({branchId,patientId}));
  expect((await savedStatement.json()).statement).toMatchObject({totalPaisa:"100000",paidPaisa:"10000",outstandingPaisa:"90000"});
  const finances = await db.query('SELECT COUNT(DISTINCT i.id)::int AS invoices, SUM(i."totalPaisa")::text AS total, COALESCE((SELECT SUM("amountPaisa") FROM "Payment" WHERE "patientId"=$1),0)::text AS paid FROM "Invoice" i WHERE i."patientId"=$1', [patientId]);
  expect(finances.rows[0]).toMatchObject({ invoices: 2, total: "100000", paid: "10000" });
  expect((await db.query('SELECT COUNT(*)::int AS count FROM "InvoiceLine" WHERE "labOrderItemId"=$1', [itemId])).rows[0].count).toBe(1);
  expect((await db.query('SELECT COUNT(*)::int AS count FROM "PaymentAllocation" WHERE "invoiceId" IN (SELECT id FROM "Invoice" WHERE "patientId"=$1)', [patientId])).rows[0].count).toBe(1);
  expect((await context.request.post("/api/invoices", { data: { category: "LAB", branchId, patientId, labOrderItemIds: [itemId], idempotencyKey: randomUUID() } })).status()).toBe(409);
});
test("saved visit, released lab finding and partial payment reconcile", async ({ page, context }) => {
  test.setTimeout(240000);
  const api = context.request;
  async function staff(key: keyof typeof ids) {
    await context.clearCookies();
    const signInRequest = () => api.post("/api/auth/sign-in/email", { headers: { origin: new URL(test.info().project.use.baseURL!).origin }, data: { email: ids[key] + "@example.invalid", password } });
    let login = await signInRequest();
    if (login.status() === 429) {
      const seconds = Number(login.headers()["retry-after"]) || 60;
      await new Promise(resolve => setTimeout(resolve, (seconds + 1) * 1000));
      login = await signInRequest();
    }
    expect(login.status()).toBe(200);
  }
  await staff("dentist");
  const started = await api.patch("/api/visits/" + visitId, { data: { action: "start" } });
  expect(started.ok(), await started.text()).toBeTruthy();
  const consult = await api.post("/api/prescriptions/dispense", {data:{visitId,branchId,patientId,patientName,patientNumber:"Synthetic",medicines:[{name:"Training item", dosage:"Demo",frequency:"Demo",duration:"Demo",quantity:1}]}});
  expect(consult.ok(), await consult.text()).toBeTruthy();
  const item = (await consult.json()).item;
  const history = await api.get("/api/prescriptions?visitId=" + visitId);
  expect((await history.json()).prescriptions.map((rx:{id:string})=>rx.id)).toContain(item.prescriptionId);
  await staff("admin");
  const created = await api.post("/api/lab-tests", { data: { branchId, name: testName, department: "Other", price: "250.00", unit: "", referenceRange: "", method: "", active: true } });
  expect(created.ok(), await created.text()).toBeTruthy();
  const testId = (await db.query('SELECT id FROM "LabTest" WHERE name=$1',[testName])).rows[0].id;
  const order = await api.post("/api/lab/orders", { data: { idempotencyKey: randomUUID(), branchId, patientId, referringDoctorId: doctorProfileId, visitId, testIds: [testId] } });
  expect(order.ok(), await order.text()).toBeTruthy();
  const saved = (await order.json()).order;
  const path = "/api/lab/orders/" + saved.id;
  await staff("receptionist");
  expect((await api.patch(path, { data: { status: "SAMPLE_COLLECTED", sampleType: "Synthetic specimen" } })).ok()).toBeTruthy();
  await staff("technician");
  const result = await api.post(path + "/results", { data: { itemId: saved.items[0].id, value: "Synthetic result", flag: "HIGH" } });
  expect(result.ok(), await result.text()).toBeTruthy();
  expect((await api.patch(path,{ data:{ status:"RESULTS_ENTERED" } })).ok()).toBeTruthy();
  await staff("verifier");
  for (const status of ["VERIFIED","RELEASED"]) expect((await api.patch(path,{data:{status}})).ok()).toBeTruthy();
  await page.goto("/app/live-lab/reports/" + saved.id);
  await expect(page.locator(".flagged-row")).toContainText("Synthetic result");
  await expect(page.locator(".sig-meta-verified")).toContainText("Synthetic verifier");
  await staff("receptionist");
  await page.goto("/app/live-billing?" + new URLSearchParams({ branchId, patientId, category:"LAB" }));
  await page.getByRole("checkbox",{name:new RegExp(testName)}).check();
  await page.locator(".tendered-input").fill("100.00");
  await page.getByRole("button",{name:"Save & Issue Bill"}).click();
  await expect(page.locator(".invoice-detail-modal")).toContainText(patientName, {timeout:30000});
  const statement = await api.get("/api/billing/statement?" + new URLSearchParams({branchId, patientId}));
  expect((await statement.json()).statement).toMatchObject({totalPaisa:"25000",paidPaisa:"10000",outstandingPaisa:"15000"});
});

test("reception confirms a website request and reloads the saved appointment", async ({ page }) => {
  test.setTimeout(120000);
  await db.query('UPDATE "Patient" SET phone=$1 WHERE id=$2', ["9800001234", patientId]);
  await db.query('INSERT INTO "AppointmentRequest" (id,reference,"idempotencyKey","branchId","preferredDate","timePreference","patientName","patientPhone") VALUES ($1,$1,$1,$2,$3,$4,$5,$6)',
    [requestId, branchId, "2036-12-15", "morning", patientName, "9800001234"]);
  await signIn(page, ids.receptionist);
  await page.goto("/app/live-appointments?branchId=" + branchId);
  await page.locator(".request-cards article").filter({hasText:patientName}).getByRole("button", {name:"Review and book"}).click();
  await expect(page.locator(".apt-selected-patient-name-row")).toContainText(patientName);
  await page.getByLabel("Attending Doctor / Dentist").selectOption(doctorProfileId);
  const confirm = page.getByRole("button", {name:"Confirm & Book"});
  await expect(confirm).toBeDisabled();
  const verification = page.locator("#apt-match-verified-checkbox");
  await verification.check();
  expect((await verification.boundingBox())!.width).toBeLessThan(30);
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(page.getByText("Website request confirmed and appointment booked.")).toBeVisible();
  await page.reload();
  expect((await db.query('SELECT status FROM "AppointmentRequest" WHERE id=$1',[requestId])).rows[0].status).toBe("CONFIRMED");
  expect((await db.query('SELECT id FROM "Appointment" WHERE "patientId"=$1',[patientId])).rowCount).toBe(1);
});

test("super admin expense register, single-note entry, full CBC and patient PDF", async ({ page }) => {
  test.setTimeout(240000);
  async function login(role: keyof typeof ids) {
    await page.context().clearCookies();
    const response = await page.request.post("/api/auth/sign-in/email", { data: { email: ids[role]+"@example.invalid", password }, headers: {origin: test.info().project.use.baseURL!} });
    expect(response.ok(),await response.text()).toBeTruthy();
  }
  await login("admin");
  await page.goto("/app/live-expenses");
  const form = page.locator("form").filter({has:page.getByLabel("Description / receipt reference")});
  const description = "Synthetic supplies " + patientId;
  try {
    await form.getByLabel("Description / receipt reference").fill(description);
    await form.getByLabel("Amount (NPR)").fill("32.15");
    await form.getByRole("button",{name:"Save expense"}).click();
    const row = page.getByRole("row").filter({hasText:description});
    await expect(row).toContainText("32.15");
    await row.getByText("Edit",{exact:true}).click();
    await form.getByLabel("Amount (NPR)").fill("40.01");
    await form.getByRole("button",{name:"Save expense"}).click();
    await expect(row).toContainText("40.01");
    await page.reload();
    await expect(row).toContainText("40.01");
    const panel = await db.query('SELECT id FROM "LabPanel" WHERE name=$1 AND "branchId"=$2',["CBC",branchId]);
    const order = await page.request.post("/api/lab/orders",{data:{branchId,patientId,referringDoctorId:doctorProfileId,panelIds:[panel.rows[0].id],idempotencyKey:randomUUID()}});
    expect(order.ok(),await order.text()).toBeTruthy();
    const savedOrder = (await order.json()).order;
    const items = savedOrder.items;
    expect(items).toHaveLength(13);
    expect(items[7].testName).toBe("Total RBC Count");
    expect(items[9].subheading).toBe("RBC Indices");
    expect(items[12].testName).toBe("Platelets Count");
    for (const item of items) {
      const result = await page.request.post("/api/lab/orders/"+savedOrder.id+"/results",{ data:{ itemId:item.id, value:"15", referenceRange:"10 - 12" } });
      expect(result.ok(),await result.text()).toBeTruthy();
    }
    await login("technician");
    const submitted = await page.request.patch("/api/lab/orders/"+savedOrder.id,{data:{status:"RESULTS_ENTERED"}});
    expect(submitted.ok(),await submitted.text()).toBeTruthy();
    await login("receptionist");
    await page.goto("/app/live-lab/reports?"+new URLSearchParams({branchId,q:savedOrder.reference}));
    await expect(page.getByRole("row").filter({hasText:savedOrder.reference})).toContainText("Print lab report");
    expect((await page.request.patch("/api/lab/orders/"+savedOrder.id,{data:{status:"RELEASED"}})).status()).toBe(403);
    await login("technician");
    const release = await page.request.patch("/api/lab/orders/"+savedOrder.id,{data:{status:"RELEASED"}});
    expect(release.ok(),await release.text()).toBeTruthy();
    await page.goto("/app/live-lab/reports/"+savedOrder.id);
    await expect(page.locator(".flagged-row")).toHaveCount(13);
    await expect(page.getByRole("button",{name:"Print report / Save PDF"})).toBeVisible();
    await page.locator(".reference-letterhead img").evaluate(async image => (image as HTMLImageElement).decode());
    await page.pdf({path:test.info().outputPath("cbc.pdf"),preferCSSPageSize:true});
    await login("receptionist");
    await page.goto("/app/live-lab");
    await expect(page.getByRole("tab",{name:/Verification/})).toHaveCount(0);
    await page.getByRole("link",{name:"Lab Report Print",exact:true}).first().click();
    await page.getByRole("searchbox").fill(savedOrder.reference);
    await page.getByRole("button",{name:"Search reports"}).click();
    await page.getByRole("row").filter({hasText:savedOrder.reference}).getByRole("link",{name:"Print lab report"}).click();
    await expect(page.locator(".flagged-row")).toHaveCount(13);
    await expect(page.locator(".official-invoice-sheet")).toHaveCount(0);
    const billOpts = await page.request.get("/api/billing/options?branchId="+branchId);
    const charges = (await billOpts.json()).labItems.filter((item:{orderId:string})=>item.orderId===savedOrder.id);
    expect(charges).toHaveLength(1);
    expect(charges[0].testName).toBe("CBC");
    const bill = await page.request.post("/api/invoices",{data:{category:"LAB",branchId,patientId,labOrderItemIds:[charges[0].id],idempotencyKey:randomUUID()}});
    expect(bill.ok(),await bill.text()).toBeTruthy();
    const invoice = (await bill.json()).invoice;
    await page.goto("/app/live-billing/"+invoice.id+"/print");
    await page.getByLabel("Invoice header").selectOption("Bhupusainik Dental Pvt. Ltd.");
    await expect(page.locator(".official-invoice-sheet h1")).toHaveText("Bhupusainik Dental Pvt. Ltd.");
    await page.pdf({path:test.info().outputPath("bill.pdf"),preferCSSPageSize:true});
    await expect(page.locator(".official-lab-report-sheet")).toHaveCount(0);
    await login("admin");
    const note = await page.request.post("/api/clinical-notes",{data:{visitId,noteText:"Synthetic single field note"}});
    expect(note.ok(),await note.text()).toBeTruthy();
    const target = await db.query('SELECT s.id FROM "StaffProfile" s JOIN "User" u ON u.id=s."userId" JOIN "Role" r ON r.id=u."roleId" WHERE s.active AND u.active AND r.code=ANY($3::text[]) AND s."branchId"=$1 AND s.id<>$2 LIMIT 1',[branchId,doctorProfileId,["DENTIST","DOCTOR"]]);
    if (target.rowCount) {
      const moved = await page.request.patch("/api/visits/"+visitId,{data:{action:"transfer",targetDoctorId:target.rows[0].id,notes:"Synthetic handover"}});
      expect(moved.ok(),await moved.text()).toBeTruthy();
      const handover = await db.query('SELECT "noteText" FROM "ClinicalNote" WHERE "visitId"=$1 AND title=$2',[visitId,"Doctor handover"]);
      expect(handover.rows[0].noteText).toContain("Synthetic handover");
    }
    await page.goto("/app/live-patients/"+patientId);
    const pending = page.waitForEvent("download");
    await page.getByRole("button",{name:"Download profile PDF"}).click();
    const file = await pending;
    expect(file.suggestedFilename()).toMatch(/\.pdf$/);
    await file.saveAs(test.info().outputPath("synthetic-profile.pdf"));
    await db.query('INSERT INTO "FollowUp" (id,"branchId","patientId","doctorId","visitId","authorId",reason,date,"updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,CURRENT_DATE,NOW())',[randomUUID(),branchId,patientId,doctorProfileId,visitId,ids.admin,"Synthetic review"]);
    await page.goto("/app/live-follow-ups?branchId="+branchId);
    await page.getByLabel("Patient",{exact:true}).selectOption(patientId);
    await page.getByRole("link",{name:"Prepare reminder"}).click();
    await page.waitForURL("**/live-notify?**", { timeout:60000 });
    await expect(page.getByLabel("Template",{exact:true})).toHaveValue("FOLLOW_UP");
    await expect(page.getByRole("checkbox",{name:"Select "+patientName})).toBeChecked();
    await page.goto("/app/live-settings");
    await page.getByRole("tab",{name:"Laboratory Settings"}).click();
    await page.getByLabel("Report signature image",{exact:false}).setInputFiles({
      name:"synthetic.png", mimeType:"image/png", buffer:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j1uoAAAAASUVORK5CYII=","base64"),
    });
    await expect(page.getByAltText("Saved report signature")).toBeVisible();
    await page.getByRole("button",{name:"Remove signature"}).click();
    await expect(page.getByAltText("Saved report signature")).toHaveCount(0);
    const excluded = await page.request.get("/api/invoices?"+new URLSearchParams({branchId,patientId,through:"2000-01-01"}));
    expect((await excluded.json()).invoices).toEqual([]);
    await login("receptionist");
    expect((await page.request.post("/api/expenses",{data:{}})).status()).toBe(403);
    await page.goto("/app/live-billing?branchId="+branchId);
    await page.getByRole("tab",{name:"Invoices Register & Ledger"}).click();
    await page.getByLabel("From date").fill(invoice.invoiceDate);
    await page.getByLabel("Through date").fill(invoice.invoiceDate);
    await expect(page.locator(".register-data-table")).toContainText(invoice.reference);
    await page.getByLabel("From date").fill("2000-01-01");
    await page.getByLabel("Through date").fill("2000-01-01");
    await expect(page.locator(".register-data-table")).not.toContainText(invoice.reference);
  } finally {
    await db.query('DELETE FROM "FollowUp" WHERE "visitId"=$1',[visitId]);
    await db.query('DELETE FROM "Expense" WHERE description=$1',[description]);
    await db.query('DELETE FROM "ClinicalNote" WHERE "visitId"=$1',[visitId]);
  }
});

test("laboratory and reception can print submitted findings before billing", async ({page}) => {
  test.setTimeout(240000);
  const signInAs = async (role: "admin" | "technician" | "receptionist") => {
    await page.context().clearCookies();
    const result = await page.request.post("/api/auth/sign-in/email", {headers:{origin:test.info().project.use.baseURL!},data:{email:ids[role]+"@example.invalid",password}});
    expect(result.ok(),await result.text()).toBeTruthy();
  };
  await signInAs("admin");
  const analyte = await db.query('SELECT id FROM "LabTest" WHERE active AND "branchId"=$1 AND name=$2',[branchId,"Total RBC Count"]);
  const created = await page.request.post("/api/lab/orders",{data:{branchId,patientId,referringDoctorId:doctorProfileId,testIds:[analyte.rows[0].id],idempotencyKey:randomUUID()}});
  expect(created.ok(),await created.text()).toBeTruthy();
  const order = (await created.json()).order;
  const path = "/api/lab/orders/"+order.id;
  await signInAs("technician");
  const finding = await page.request.post(path+"/results",{data:{itemId:order.items[0].id,value:"4.8"}});
  expect(finding.ok(),await finding.text()).toBeTruthy();
  const submitted = await page.request.patch(path,{data:{status:"RESULTS_ENTERED"}});
  expect(submitted.ok(),await submitted.text()).toBeTruthy();
  await signInAs("receptionist");
  await page.goto("/app/live-lab/reports?"+new URLSearchParams({branchId,q:order.reference}));
  await page.getByRole("row").filter({hasText:order.reference}).getByRole("link",{name:"Print lab report"}).click();
  await expect(page.locator(".official-lab-report-sheet")).toContainText("Total RBC Count",{timeout:45000});
  for (const media of ["screen", "print"] as const) {
    await page.emulateMedia({ media });
    const header = page.locator(".reference-letterhead");
    const bounds = await header.boundingBox();
    const identity = await page.locator(".investigation-identity").boundingBox();
    const bars = await header.locator("svg").boundingBox();
    expect(identity!.y - (bounds!.y + bounds!.height)).toBeGreaterThanOrEqual(10);
    expect(bounds!.y + bounds!.height - (bars!.y + bars!.height)).toBeGreaterThan(4);
  }
  await page.emulateMedia({ media: "screen" });
  await expect(page.locator(".official-invoice-sheet")).toHaveCount(0);
  expect((await page.request.patch(path,{data:{status:"RELEASED"}})).status()).toBe(403);
  await signInAs("technician");
  const finalized = await page.request.patch(path,{data:{status:"RELEASED"}});
  expect(finalized.ok(),await finalized.text()).toBeTruthy();
  expect((await finalized.json()).order.verifiedAt).toBeNull();
  await page.goto("/app/live-lab/reports/"+order.id);
  await expect(page.getByRole("button",{name:"Print report / Save PDF"})).toBeVisible({timeout:45000});
  await expect(page.locator(".sig-meta-verified")).toContainText("Synthetic technician");
  expect((await db.query('SELECT id FROM "Invoice" WHERE "patientId"=$1',[patientId])).rowCount).toBe(0);
});

test("doctor submits appointment photo directly and reception receives the handoff", async ({page}) => {
  test.setTimeout(180000);
  const appointmentId = randomUUID();
  await db.query('INSERT INTO "Appointment" (id,"branchId","patientId","doctorId",date,"startTime","endTime","updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,NOW())',
    [appointmentId,branchId,patientId,doctorProfileId,"2036-12-15","09:00","09:30"]);
  const login = async (role: "dentist" | "receptionist") => {
    await page.context().clearCookies();
    const response = await page.request.post("/api/auth/sign-in/email",{headers:{origin:test.info().project.use.baseURL!},data:{email:ids[role]+"@example.invalid",password}});
    expect(response.ok(),await response.text()).toBeTruthy();
  };
  try {
    await login("dentist");
    const response = await page.request.post("/api/prescriptions/dispense",{data:{
      appointmentId,branchId,patientId,patientName,cardPhotoUrl:"data:image/png;base64,iVBORw0KGgo=",medicines:[],
    }});
    expect(response.ok(),await response.text()).toBeTruthy();
    const item = (await response.json()).item;
    const repeated = await page.request.post("/api/prescriptions/dispense",{data:{
      appointmentId,branchId,patientId,patientName,cardPhotoUrl:"data:image/png;base64,iVBORw0KGgo=",medicines:[],
    }});
    expect(repeated.ok(),await repeated.text()).toBeTruthy();
    expect((await repeated.json()).item.id).toBe(item.id);
    const visit = (await db.query('SELECT * FROM "Visit" WHERE "appointmentId"=$1',[appointmentId])).rows[0];
    expect(visit.completedAt).toBeTruthy();
    expect((await db.query('SELECT status FROM "Appointment" WHERE id=$1',[appointmentId])).rows[0].status).toBe("COMPLETED");
    await login("receptionist");
    const queue = await page.request.get("/api/prescriptions/dispense?branchId="+branchId);
    expect((await queue.json()).items.some((row:{id:string})=>row.id===item.id)).toBeTruthy();
    await page.goto("/app/live-patients?branchId="+branchId);
    const bell = page.getByRole("button", { name: /Prescriptions & Pharmacy Dispense/ });
    await bell.click({ timeout: 45000 });
    await page.locator(".dispense-popover-item").filter({ hasText: patientName }).getByRole("button", { name: "Dispense", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Dispense Prescription Medicines" });
    for (const viewport of [{ width: 1440, height: 800 }, { width: 390, height: 700 }]) {
      await page.setViewportSize(viewport);
      await expect(dialog.getByRole("heading", { name: "Dispense Prescription Medicines" })).toBeInViewport({ ratio: 1 });
      await expect(dialog.getByRole("button", { name: /Confirm & Hand/ })).toBeInViewport({ ratio: 1 });
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await page.goto("/app/live-appointments?branchId=" + branchId);
    await expect(page.getByRole("heading", { name: "Daily schedule" })).toBeVisible();
    await page.getByRole("link", { name: "Book appointment", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Book Appointment", exact: true })).toBeInViewport();
  } finally {
    await db.query('DELETE FROM "Visit" WHERE "appointmentId"=$1',[appointmentId]);
  }
});

test("all workflows can order a MediMaster test and open its saved details", async ({ page }) => {
  const login = await page.request.post("/api/auth/sign-in/email", {
    headers: { origin: test.info().project.use.baseURL! },
    data: { email: ids.admin + "@example.invalid", password },
  });
  expect(login.ok()).toBeTruthy();
  await page.goto("/app/live-lab?branchId=" + branchId);
  await page.getByRole("tab", { name: "All Workflows" }).click();
  const form = page.locator("form.lab-orders-form").first();
  await form.getByLabel("Registered patient").selectOption(patientId);
  await form.getByLabel("Referring dentist").selectOption(doctorProfileId);
  await form.getByRole("button", { name: "Immunology", exact: true }).click();
  await form.getByPlaceholder("Search tests by name or department...").fill("IMMUNOGLOBULIN M");
  await form.getByRole("checkbox", { name: /^IMMUNOGLOBULIN M ·/i }).check();
  await form.locator("button").filter({ hasText: /save|create/i }).last().click();
  const dialog = page.getByRole("dialog", { name: "Order details" });
  await expect(dialog).toContainText(patientName);
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("row").filter({ hasText: patientName }).getByRole("button", { name: "Open", exact: true }).click();
  await expect(dialog.getByRole("cell", { name: "IMMUNOGLOBULIN M", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});
