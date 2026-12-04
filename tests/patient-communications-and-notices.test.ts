import test, { before, after } from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import type { AccessContext } from "../src/data/contracts/access";
import { AccessError } from "../src/data/contracts/access";
import {
  sendPatientNotification,
  listPatientNotifications,
} from "../src/server/notifications/patient-notification-store";
import {
  createNotice,
  listAdminNotices,
  listPublicNotices,
  updateNotice,
  deleteNotice,
} from "../src/server/notices/notice-store";

let storeDir: string;
before(async () => {
  storeDir = await mkdtemp(path.join(tmpdir(), "ale-communications-test-"));
  process.env.ALE_NOTIFICATIONS_PATH = path.join(storeDir, "notifications.json");
  process.env.ALE_NOTICES_PATH = path.join(storeDir, "notices.json");
});
after(async () => {
  await rm(storeDir, { recursive: true, force: true });
});

function makeAccess(overrides: Partial<AccessContext> = {}): AccessContext {
  return {
    userId: "test-user-1",
    roleCode: "SUPER_ADMIN",
    branchId: "B1",
    isCentral: true,
    permissions: new Set([
      "patients.read",
      "patients.write",
      "appointments.read",
      "appointments.write",
      "settings.manage",
      "staff.manage",
      "lab.read",
      "lab.order",
      "billing.read",
      "billing.write",
    ]),
    ...overrides,
  };
}

test("Patient Notifications: Successfully send SMS, WhatsApp and Email", async () => {
  const access = makeAccess();

  // 1. Send SMS
  const sms = await sendPatientNotification(access, {
    patientId: "test-patient-101",
    patientName: "Hari Bahadur",
    channel: "SMS",
    recipient: "9857012345",
    templateType: "APPOINTMENT_REMINDER",
    subject: "Appointment Reminder",
    message: "Your dental visit is confirmed at Ale Dental.",
    branchId: "B1",
  });

  assert.equal(sms.status, "SENT");
  assert.equal(sms.channel, "SMS");
  assert.equal(sms.recipient, "9857012345");
  assert.equal(sms.patientName, "Hari Bahadur");

  // 2. Send WhatsApp
  const wa = await sendPatientNotification(access, {
    patientId: "test-patient-101",
    patientName: "Hari Bahadur",
    channel: "WHATSAPP",
    recipient: "+977-9857012345",
    templateType: "LAB_READY",
    subject: "Lab Reports",
    message: "Your blood test reports are ready for collection.",
    branchId: "B1",
  });

  assert.equal(wa.status, "SENT");
  assert.equal(wa.channel, "WHATSAPP");

  // 3. Send Email
  const email = await sendPatientNotification(access, {
    patientId: "test-patient-101",
    patientName: "Hari Bahadur",
    channel: "EMAIL",
    recipient: "haribahadur@example.com",
    templateType: "BILL_RECEIPT",
    subject: "Ale Dental Invoice Settlement",
    message: "Receipt for your dental cleaning is attached.",
    branchId: "B1",
  });

  assert.equal(email.status, "SENT");
  assert.equal(email.channel, "EMAIL");

  // 4. Verify log listing
  const history = await listPatientNotifications(access, {
    patientId: "test-patient-101",
  });
  assert.ok(history.length >= 3);
  assert.ok(history.some((h) => h.channel === "SMS"));
  assert.ok(history.some((h) => h.channel === "WHATSAPP"));
  assert.ok(history.some((h) => h.channel === "EMAIL"));
});

test("Patient Notifications: Handles simulated failures and invalid recipient formats", async () => {
  const access = makeAccess();

  // Simulated gateway failure
  const failedSim = await sendPatientNotification(access, {
    patientId: "test-patient-fail",
    patientName: "Shyam Thapa",
    channel: "SMS",
    recipient: "9847000000",
    templateType: "GENERAL",
    message: "Test message",
    branchId: "B1",
    simulateFailure: true,
  });

  assert.equal(failedSim.status, "FAILED");
  assert.ok(failedSim.failedReason?.includes("Simulated"));

  // Invalid email address format
  const invalidEmail = await sendPatientNotification(access, {
    patientId: "test-patient-fail",
    patientName: "Shyam Thapa",
    channel: "EMAIL",
    recipient: "invalid-not-an-email",
    templateType: "GENERAL",
    message: "Test message",
    branchId: "B1",
  });

  assert.equal(invalidEmail.status, "FAILED");
  assert.ok(invalidEmail.failedReason?.includes("Invalid email"));
});

test("Patient Notifications: Unauthorized staff cannot send notifications", async () => {
  const unauthorized = makeAccess({
    roleCode: "LAB_TECH",
    permissions: new Set(["lab.read", "lab.write"]),
  });

  await assert.rejects(
    async () => {
      await sendPatientNotification(unauthorized, {
        patientId: "p-01",
        patientName: "Test",
        channel: "SMS",
        recipient: "9800000000",
        message: "Hello",
        branchId: "B1",
      });
    },
    AccessError
  );
});

test("Notice Board: Create, publish, unpublish, and public visibility lifecycle", async () => {
  const access = makeAccess();

  // 1. Create notice as DRAFT
  const draft = await createNotice(access, {
    title: "Draft Notice For Internal Review",
    content: "Internal notes only.",
    status: "DRAFT",
    isImportant: false,
    showAsPopup: false,
    scope: "GLOBAL",
  });

  assert.equal(draft.status, "DRAFT");

  // Draft must NOT appear in public listing
  const pub1 = await listPublicNotices();
  assert.equal(
    pub1.notices.some((n) => n.id === draft.id),
    false
  );

  // 2. Publish the notice with popup enabled
  const published = await updateNotice(access, draft.id, {
    status: "PUBLISHED",
    isImportant: true,
    showAsPopup: true,
  });

  assert.equal(published.status, "PUBLISHED");
  assert.equal(published.showAsPopup, true);

  // Now must appear in public listing and be eligible for popup
  const pub2 = await listPublicNotices();
  assert.equal(
    pub2.notices.some((n) => n.id === draft.id),
    true
  );
  assert.ok(pub2.popupNotice);

  // 3. Unpublish the notice
  await updateNotice(access, draft.id, {
    status: "DRAFT",
  });

  const pub3 = await listPublicNotices();
  assert.equal(
    pub3.notices.some((n) => n.id === draft.id),
    false
  );

  // 4. Delete the notice
  await deleteNotice(access, draft.id);
  const adminList = await listAdminNotices(access);
  assert.equal(
    adminList.some((n) => n.id === draft.id),
    false
  );
});

test("Notice Board: Unauthorized user cannot manage notices", async () => {
  const unauthorized = makeAccess({
    roleCode: "RECEPTIONIST",
    permissions: new Set(["patients.read", "appointments.read"]),
  });

  await assert.rejects(
    async () => {
      await createNotice(unauthorized, {
        title: "Malicious Notice",
        content: "Should not be created",
        status: "PUBLISHED",
        isImportant: false,
        showAsPopup: false,
        scope: "GLOBAL",
      });
    },
    AccessError
  );
});
