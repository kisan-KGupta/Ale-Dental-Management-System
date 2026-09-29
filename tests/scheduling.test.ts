import test from "node:test";
import assert from "node:assert/strict";
import { workspaceStore } from "../src/data/adapters/mock/workspace-store";
import { demoDay } from "../src/data/fixtures/workspace";

test("appointment store creates appointment with valid details", () => {
  workspaceStore.reset();

  const res = workspaceStore.createAppointment({
    patientId: "ALE-001",
    branch: "B1",
    doctor: "D1",
    service: "Scaling & polishing",
    date: demoDay,
    time: "15:00",
  });

  assert.equal(res.ok, true);
  assert.ok(res.appointment);
  assert.ok(res.appointment.id.startsWith("APT-"));
  assert.equal(res.appointment.doctor, "D1");
  assert.equal(res.appointment.time, "15:00");
  assert.equal(res.appointment.status, "Confirmed");
});

test("appointment store detects doctor time slot conflicts and blocks double booking unless overridden", () => {
  workspaceStore.reset();

  // First booking at 10:30 with Doctor D1
  const apt1 = workspaceStore.createAppointment({
    patientId: "ALE-001",
    branch: "B1",
    doctor: "D1",
    service: "Dental consultation",
    date: demoDay,
    time: "10:30",
  });
  assert.equal(apt1.ok, true);

  // Check conflict detection helper
  const conflict = workspaceStore.checkSchedulingConflict("D1", demoDay, "10:30");
  assert.equal(conflict.hasConflict, true);
  assert.equal(conflict.conflictingAppointment?.id, apt1.appointment?.id);

  // Attempting to book same doctor at same date & time should be blocked without override
  const conflictAttempt = workspaceStore.createAppointment({
    patientId: "ALE-002",
    branch: "B1",
    doctor: "D1",
    service: "Tooth extraction",
    date: demoDay,
    time: "10:30",
  });
  assert.equal(conflictAttempt.ok, false);
  assert.ok(conflictAttempt.conflictWarning);
  assert.equal(conflictAttempt.conflictWarning?.hasConflict, true);

  // With allowConflict override, it should succeed
  const overrideAttempt = workspaceStore.createAppointment(
    {
      patientId: "ALE-002",
      branch: "B1",
      doctor: "D1",
      service: "Tooth extraction",
      date: demoDay,
      time: "10:30",
    },
    true,
  );
  assert.equal(overrideAttempt.ok, true);
  assert.ok(overrideAttempt.appointment);
});

test("appointment rescheduling updates date, time, doctor with conflict safety", () => {
  workspaceStore.reset();

  const apt = workspaceStore.createAppointment({
    patientId: "ALE-001",
    branch: "B1",
    doctor: "D1",
    service: "Consultation",
    date: demoDay,
    time: "11:00",
  });
  assert.equal(apt.ok, true);
  const aptId = apt.appointment!.id;

  // Reschedule to 14:00 with Dr. D1
  const res = workspaceStore.rescheduleAppointment({
    appointmentId: aptId,
    newDate: demoDay,
    newTime: "14:00",
    newDoctorId: "D1",
  });
  assert.equal(res.ok, true);
  assert.equal(res.appointment?.time, "14:00");

  // Verify updated state in store
  const state = workspaceStore.getState();
  const found = state.appointments.find((a) => a.id === aptId);
  assert.equal(found?.time, "14:00");
});

test("appointment status progresses through check-in and completion lifecycle", () => {
  workspaceStore.reset();

  const apt = workspaceStore.createAppointment({
    patientId: "ALE-001",
    branch: "B1",
    doctor: "D1",
    service: "Scaling & polishing",
    date: demoDay,
    time: "09:30",
  });
  const aptId = apt.appointment!.id;

  // Initial status
  assert.equal(apt.appointment?.status, "Confirmed");

  // Step 1: Patient arrives at reception -> Checked in
  workspaceStore.updateAppointmentStatus(aptId, "Checked in");
  let updated = workspaceStore.getState().appointments.find((a) => a.id === aptId);
  assert.equal(updated?.status, "Checked in");

  // Step 2: Patient seated in dental chair -> In treatment
  workspaceStore.updateAppointmentStatus(aptId, "In treatment");
  updated = workspaceStore.getState().appointments.find((a) => a.id === aptId);
  assert.equal(updated?.status, "In treatment");

  // Step 3: Procedure finished -> Completed
  workspaceStore.updateAppointmentStatus(aptId, "Completed");
  updated = workspaceStore.getState().appointments.find((a) => a.id === aptId);
  assert.equal(updated?.status, "Completed");
});
