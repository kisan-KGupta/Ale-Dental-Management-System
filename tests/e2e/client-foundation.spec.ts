import { submitStaffSignIn } from "./support/staff-sign-in";
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { expect, test } from "@playwright/test";
import { Client } from "pg";

test.use({ actionTimeout: 15000 });
const db = new Client({ connectionString: process.env.DATABASE_URL });
const adminId=randomUUID(), receptionId=randomUUID(), foreignId=randomUUID();
const password="SyntheticFoundationBrowser!123456789";
const patientName=`Synthetic QR browser ${randomUUID().slice(0,8)}`;
const labName=`Synthetic browser test ${randomUUID().slice(0,8)}`;
let headId="";
test.beforeAll(async()=>{
  await db.connect(); headId=(await db.query('SELECT id FROM "Branch" WHERE code=$1',["ALE-BTL-01"])).rows[0].id;
  const foreignBranch=(await db.query('SELECT id FROM "Branch" WHERE code=$1', ["ALE-PAL-01"])).rows[0].id;
  for (const [id,code,branchId] of [[adminId,"SUPER_ADMIN",null],[receptionId,"RECEPTIONIST",headId],[foreignId,"RECEPTIONIST",foreignBranch]]) {
    const role=(await db.query('SELECT id FROM "Role" WHERE code=$1',[code])).rows[0].id;
    await db.query('INSERT INTO "User" (id,name,email,"roleId","branchId","updatedAt") VALUES ($1,$2,$3,$4,$5,NOW())',[id,"Synthetic foundation browser",`${id}@example.invalid`,role,branchId]);
    await db.query('INSERT INTO "Account" (id,"providerId","accountId","userId",password,"updatedAt") VALUES ($1,$2,$3,$4,$5,NOW())',[randomUUID(),"credential",id,id,await hashPassword(password)]);
  }
});
test.afterAll(async()=>{
  const ids=[adminId,receptionId,foreignId];
  await db.query('DELETE FROM "AuditEvent" WHERE "actorId"=ANY($1::text[])',[ids]);
  await db.query('DELETE FROM "LabTest" WHERE name=$1',[labName]);
  await db.query('DELETE FROM "BranchPatient" WHERE "patientId" IN (SELECT id FROM "Patient" WHERE name=$1)',[patientName]);
  await db.query('DELETE FROM "Patient" WHERE name=$1',[patientName]);
  await db.query('DELETE FROM "Session" WHERE "userId"=ANY($1::text[])',[ids]);
  await db.query('DELETE FROM "Account" WHERE "userId"=ANY($1::text[])',[ids]);
  await db.query('DELETE FROM "User" WHERE id=ANY($1::text[])',[ids]); await db.end();
});

test("client foundation: lab catalogue, calendar, patient QR and login return remain scoped",async({page,context})=>{
  test.setTimeout(180000);
  await page.goto("/branches"); await expect(page.locator(".branch-card")).toHaveCount(5);
  await page.goto("/login"); await expect(page.getByRole("button",{name:"Enter demo workspace"})).toHaveCount(0);
  await page.getByLabel("Staff email").fill(`${adminId}@example.invalid`); await page.getByLabel("Password",{exact:true}).fill(password); await submitStaffSignIn(page);
  await expect(page).toHaveURL(/live-dashboard/,{timeout:20000});
  await page.getByRole("navigation",{name:"Persistent workspace navigation"}).getByRole("link",{name:"Doctors",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Clinic doctors"})).toBeVisible();
  await expect(page.getByRole("row").filter({hasText:"Dr. Birat Thapa"})).toContainText("Awaiting confirmation");
  await expect(page.getByRole("row").filter({hasText:"Dr. Pratikshya Neupane"})).toContainText("Not linked");
  await expect(page.getByRole("row").filter({hasText:"Dr. Birat Thapa"})).toContainText("Not available");
  for (const width of [820,390]) { await page.setViewportSize({width,height:900}); expect(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(2); }
  await page.setViewportSize({width:1366,height:900});
  await page.getByRole("navigation",{name:"Persistent workspace navigation"}).getByRole("link",{name:"Lab",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Lab",exact:true})).toBeVisible();
  await page.getByRole("tab",{name:"Catalogue",exact:true}).click();
  await page.getByLabel("Test name").fill(labName); await page.getByRole("combobox",{name:/^Department/}).selectOption("Other"); await page.getByLabel("Price (NPR, optional)").fill("150.25"); await page.getByRole("button",{name:"Save lab test"}).click();
  await expect(page.getByRole("status")).toHaveText("Lab test saved.");
  const row=page.getByRole("row").filter({hasText:labName}); await expect(row).toContainText("150.25");
  await row.getByRole("button",{name:`Edit ${labName}`}).click(); await page.getByLabel("Price (NPR, optional)").fill("175.50"); await page.getByRole("button",{name:"Save lab test"}).click(); await expect(row).toContainText("175.50");
  await page.reload(); await page.getByRole("tab",{name:"Catalogue",exact:true}).click(); await expect(row).toContainText("175.50");
  await page.getByRole("link",{name:"Review lab report layout"}).click(); await expect(page.getByText(/NOT A PATIENT REPORT/)).toBeVisible();
  await page.goto("/app/live-branches"); await expect(page.getByRole("row").filter({hasText:"ALE-BTL-01"})).toContainText("Head branch");
  await expect(page.getByText("Manoj Ale",{exact:false})).toBeVisible();
  await expect(page.getByText("Bhupu Sainik Dental Pvt Ltd",{exact:false})).toBeVisible();
  await page.goto("/app/live-calendar"); await expect(page.locator(".calendar-day")).toHaveCount(7);
  for (const width of [1366,820,390]) { await page.setViewportSize({width,height:900}); expect(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(2); }
  await page.setViewportSize({width:1366,height:900}); await page.goto("/app/live-patients");
  const registration=page.getByRole("region",{name:"Register a patient",exact:true}); await registration.getByRole("combobox",{name:/^Branch/}).selectOption(headId); await registration.getByLabel("Full name").fill(patientName); await registration.getByRole("button",{name:"Save patient"}).click();
  await expect(page.getByRole("row").filter({hasText:patientName})).toContainText("ALE-BTL-01-P-"); await page.getByRole("link",{name:patientName,exact:true}).click();
  await expect(page).toHaveURL(/\/app\/live-patients\/[^/]+$/,{timeout:20000});
  await expect(page.getByRole("heading",{name:"Patient QR",exact:true})).toBeVisible({timeout:20000});
  const qr=page.getByRole("img",{name:/Patient lookup QR code/}); await expect(qr).toBeVisible(); expect(await qr.evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  const scanPath=await page.getByRole("link",{name:"Open secure patient lookup"}).getAttribute("href"); expect(scanPath).toMatch(/^\/patients\/scan\/[a-f0-9]{64}$/);
  for (const width of [820,390]) { await page.setViewportSize({width,height:900}); expect(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(2); await page.screenshot({path:`test-results/foundation-patient-${width}.png`,fullPage:true}); }
  const download=page.waitForEvent("download"); await page.getByRole("link",{name:"Download QR"}).click(); expect((await download).suggestedFilename()).toBe("ale-patient-qr.svg");
  await page.emulateMedia({media:"print"}); await expect(qr).toBeVisible(); await expect(page.getByRole("navigation",{name:"Persistent workspace navigation"})).toBeHidden(); await page.emulateMedia({media:"screen"});
  await context.clearCookies(); await page.goto(scanPath!); await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByLabel("Staff email").fill(`${receptionId}@example.invalid`); await page.getByLabel("Password",{exact:true}).fill(password); await submitStaffSignIn(page);
  await expect(page.getByRole("heading",{name:patientName,exact:true})).toBeVisible({timeout:20000}); await expect(page.getByRole("heading",{name:"Visits and clinical history"})).toHaveCount(0);
  await page.getByRole("button",{name:"Open workspace navigation"}).click();
  await expect(page.getByRole("navigation",{name:"Persistent workspace navigation"}).getByRole("link",{name:"Billing",exact:true})).toBeVisible();
  await context.clearCookies(); await page.goto("/login");
  await page.getByLabel("Staff email").fill(`${foreignId}@example.invalid`); await page.getByLabel("Password",{exact:true}).fill(password); await submitStaffSignIn(page);
  await expect(page).toHaveURL(/live-dashboard/,{timeout:20000});
  const denied = await page.goto(scanPath!); expect(denied?.status()).toBe(404); await expect(page.locator("body")).not.toContainText(patientName);
});
