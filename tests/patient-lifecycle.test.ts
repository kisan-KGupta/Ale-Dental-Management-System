import test from "node:test";
import assert from "node:assert/strict";
import { workspaceStore } from "../src/data/adapters/mock/workspace-store";
import { publicBooking } from "../src/data/adapters/mock/public-booking";
import { nepalToday } from "../src/lib/dates";
import { demoDay, demoDoctors } from "../src/data/fixtures/workspace";
import { due, financeSummary } from "../src/lib/workspace";

test("End-to-End: Patient public booking -> Staff review & registration -> Check-in -> Visit notes -> Treatment -> Prescription -> Billing & Settlement", async () => {
  workspaceStore.reset();

  // ==========================================
  // STEP 1: Patient books appointment online
  // ==========================================
  const bookingDate = nepalToday();
  const publicRequest = await publicBooking.requestAppointment(
    {
      branch: "butwal",
      service: "general",
      date: bookingDate,
      time: "morning",
      name: "Aayush Sharma",
      phone: "9847012345",
      note: "Severe tooth sensitivity and pain in upper left molar",
      acknowledged: true,
    },
    `public-req-${Date.now()}`,
  );

  assert.equal(publicRequest.ok, true, "Public appointment request must succeed");
  assert.ok(publicRequest.receipt, "Receipt must be provided to the patient");
  assert.ok(publicRequest.receipt.reference.startsWith("DEMO-"), "Receipt reference format valid");
  assert.equal(publicRequest.receipt.request.name, "Aayush Sharma");

  // ==========================================
  // STEP 2: Staff reviews queue & registers patient
  // ==========================================
  const b1Requests = workspaceStore.getRequests("B1");
  const pending = b1Requests.find((r) => r.patientPhone === "9847012345");
  assert.ok(pending, "Staff review queue must receive the patient's booking request");
  assert.equal(pending.status, "pending");

  // Confirming request registers the new patient in the clinic and schedules the appointment
  const reviewResult = workspaceStore.reviewAppointmentRequest(pending.id, "confirm", {
    doctorId: "D1",
    time: "10:30",
  });

  assert.equal(reviewResult.ok, true, "Staff confirming request must succeed");
  assert.ok(reviewResult.appointment, "Confirmed appointment must be created");
  assert.equal(reviewResult.appointment.status, "Confirmed");
  assert.equal(reviewResult.appointment.doctor, "D1");

  // Verify new patient identity exists in store with unique ALE ID
  const registeredPatient = workspaceStore.getPatientById(reviewResult.appointment.patient);
  assert.ok(registeredPatient, "Patient record must be registered");
  assert.equal(registeredPatient.name, "Aayush Sharma");
  assert.equal(registeredPatient.phone, "9847012345");
  assert.ok(registeredPatient.id.startsWith("ALE-"), "ALE ID generated");

  // ==========================================
  // STEP 3: Patient arrives & Reception checks them in
  // ==========================================
  const aptId = reviewResult.appointment.id;
  workspaceStore.updateAppointmentStatus(aptId, "Checked in");

  let currentApt = workspaceStore.getState().appointments.find((a) => a.id === aptId);
  assert.equal(currentApt?.status, "Checked in", "Appointment status updated to Checked in");

  // Patient is seated in dental chair
  workspaceStore.updateAppointmentStatus(aptId, "In treatment");
  currentApt = workspaceStore.getState().appointments.find((a) => a.id === aptId);
  assert.equal(currentApt?.status, "In treatment", "Appointment status updated to In treatment");

  // ==========================================
  // STEP 4: Doctor records SOAP Clinical Notes
  // ==========================================
  const clinicalNote = workspaceStore.createClinicalNote({
    patientId: registeredPatient.id,
    branch: "B1",
    doctor: "D1",
    date: bookingDate,
    title: "Endodontic Evaluation & Pulpectomy #26",
    chiefComplaint: "Severe throbbing pain in upper left quadrant aggravated by cold/hot",
    clinicalFindings: "Deep distal caries #26 into pulp chamber, severe tenderness to percussion",
    diagnosis: "Irreversible Pulpitis #26",
    procedurePerformed: "Local anaesthesia, caries excavation, access opening, pulpectomy, temporary dressing",
    prescriptions: "Amoxicillin 500mg TDS, Ibuprofen 400mg TDS",
    nextVisitDate: bookingDate,
  });

  assert.equal(clinicalNote.ok, true, "Clinical note must be saved");
  assert.ok(clinicalNote.note, "Note record generated");
  assert.equal(clinicalNote.note.diagnosis, "Irreversible Pulpitis #26");

  // Verify note is queryable in patient's clinical history
  const patientNotes = workspaceStore.getClinicalNotes(registeredPatient.id, "B1");
  assert.ok(patientNotes.some((n) => n.id === clinicalNote.note?.id), "Note appears in patient history");

  // ==========================================
  // STEP 5: Treatment Plan: Propose -> Accept -> Complete
  // ==========================================
  const planItem = workspaceStore.createTreatmentPlanItem({
    patientId: registeredPatient.id,
    branch: "B1",
    doctor: "D1",
    toothNumber: "26",
    procedure: "Root Canal Treatment + Zirconia Crown",
    estimatedCost: 16000,
    notes: "Molars RCT 3 canals followed by core buildup & crown",
  });

  assert.equal(planItem.ok, true, "Treatment plan proposed");
  assert.ok(planItem.item);
  assert.equal(planItem.item.status, "Proposed");

  // Patient accepts treatment plan
  const acceptedPlan = workspaceStore.updateTreatmentPlanStatus(planItem.item.id, "Accepted");
  assert.equal(acceptedPlan.ok, true);
  assert.equal(acceptedPlan.item?.status, "Accepted");

  // Doctor completes procedure
  const completedPlan = workspaceStore.updateTreatmentPlanStatus(planItem.item.id, "Completed");
  assert.equal(completedPlan.ok, true);
  assert.equal(completedPlan.item?.status, "Completed");

  // Mark appointment completed
  workspaceStore.updateAppointmentStatus(aptId, "Completed");
  currentApt = workspaceStore.getState().appointments.find((a) => a.id === aptId);
  assert.equal(currentApt?.status, "Completed", "Visit successfully completed");

  // ==========================================
  // STEP 6: Doctor issues Prescription
  // ==========================================
  const rxResult = workspaceStore.createPrescription({
    patientId: registeredPatient.id,
    doctor: demoDoctors[0].name,
    branch: "B1",
    date: demoDay,
    medicines: [
      {
        name: "Amoxicillin",
        dosage: "500mg",
        frequency: "Three times daily (1-1-1)",
        duration: "5 days",
        instructions: "Take after meals, complete the full course",
      },
      {
        name: "Ibuprofen + Paracetamol",
        dosage: "400mg/325mg",
        frequency: "Twice daily as needed (1-0-1)",
        duration: "3 days",
        instructions: "Take only if pain occurs",
      },
    ],
  });

  assert.equal(rxResult.ok, true, "Prescription saved");
  assert.ok(rxResult.prescription, "Prescription record created");
  assert.equal(rxResult.prescription.medicines.length, 2);

  // ==========================================
  // STEP 7: Billing & Financial Settlement
  // ==========================================
  // Cashier issues invoice for Root Canal Treatment (service SC-3 / standard price)
  const invoiceRes = workspaceStore.createInvoiceBill({
    requestId: `inv-req-${registeredPatient.id}`,
    patientId: registeredPatient.id,
    branch: "B1",
    date: demoDay,
    lines: [
      {
        serviceId: "SC-3",
        quantity: 1,
        expectedUnitPrice: 250000, // NPR 2,500 in paisa
      },
    ],
    discount: 20000, // NPR 200 concession
    discountReason: "Initial visit promotional discount",
    paidAmount: 100000, // NPR 1,000 partial advance deposit
    paymentMethod: "Cash",
  });

  assert.equal(invoiceRes.ok, true, "Invoice created successfully");
  const invoice = invoiceRes.invoice!;
  assert.equal(invoice.subtotal, 250000);
  assert.equal(invoice.discount, 20000);
  assert.equal(invoice.total, 230000); // NPR 2,300 net
  assert.equal(due(invoice), 130000); // Remaining NPR 1,300 due

  // Patient pays the remaining NPR 1,300 balance via Fonepay
  const settlement = workspaceStore.recordPayment(
    invoice.id,
    130000,
    "Fonepay",
    demoDay,
    `rcpt-settle-${invoice.id}`,
  );

  assert.equal(settlement.ok, true, "Settlement payment recorded");
  assert.equal(settlement.invoice?.payments.length, 2, "Two payments recorded for invoice");
  assert.equal(due(settlement.invoice!), 0, "Invoice is fully settled with NPR 0 outstanding");

  // Verify financial reports reconcile
  const branchFinance = financeSummary(
    workspaceStore.getState().invoices.filter((i) => i.id === invoice.id),
    demoDay,
    demoDay,
  );
  assert.equal(branchFinance.invoiced, 230000, "Invoiced amount reconciles");
  assert.equal(branchFinance.collected, 230000, "Collected amount reconciles");
  assert.equal(branchFinance.outstanding, 0, "Outstanding is zero");
});

test("End-to-End: Walk-in Patient Registration with Full Demographics & Multi-branch Attachment", () => {
  workspaceStore.reset();

  // Demographic validation: name minimum length & Nepal phone format
  const invalidAttempt = workspaceStore.createPatient({
    name: "J",
    phone: "123",
    age: -1,
    branch: "B1",
  });
  assert.equal(invalidAttempt.ok, false);
  assert.ok(invalidAttempt.errors?.name);
  assert.ok(invalidAttempt.errors?.phone);
  assert.ok(invalidAttempt.errors?.age);

  // Register walk-in patient with full demographic fields
  const walkInPatient = workspaceStore.createPatient({
    name: "Pooja Shrestha",
    phone: "9867123456",
    age: 26,
    gender: "female",
    branch: "B1",
    address: "Golpark, Butwal",
    emergencyContact: "Hari Shrestha (9847111222)",
    medicalAlerts: "Allergic to Penicillin",
  });

  assert.equal(walkInPatient.ok, true, "Walk-in patient registration succeeds");
  const p = walkInPatient.patient!;
  assert.ok(p.id.startsWith("ALE-"));
  assert.equal(p.name, "Pooja Shrestha");
  assert.equal(p.phone, "9867123456");
  assert.equal(p.age, 26);
  assert.equal(p.gender, "female");
  assert.equal(p.address, "Golpark, Butwal");
  assert.equal(p.emergencyContact, "Hari Shrestha (9847111222)");
  assert.equal(p.medicalAlerts, "Allergic to Penicillin");
  assert.deepEqual(p.branches, ["B1"]);

  // Immediate Walk-in Appointment Booking
  const walkInApt = workspaceStore.createAppointment({
    patientId: p.id,
    branch: "B1",
    doctor: "D1",
    service: "Scaling & polishing",
    date: nepalToday(),
    time: "11:00",
  });

  assert.equal(walkInApt.ok, true);
  assert.equal(walkInApt.appointment?.patient, p.id);
  assert.equal(walkInApt.appointment?.status, "Confirmed");

  // Immediate Check-in
  workspaceStore.updateAppointmentStatus(walkInApt.appointment!.id, "Checked in");
  const checkedInApt = workspaceStore.getState().appointments.find((a) => a.id === walkInApt.appointment!.id);
  assert.equal(checkedInApt?.status, "Checked in");

  // Cross-branch care: Patient visits Palpa Branch (B2)
  const attachRes = workspaceStore.attachPatientToBranch(p.id, "B2");
  assert.equal(attachRes.ok, true);
  assert.ok(attachRes.patient?.branches.includes("B1"));
  assert.ok(attachRes.patient?.branches.includes("B2"));
});
