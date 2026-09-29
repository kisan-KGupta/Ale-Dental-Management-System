"use client";

import { useSyncExternalStore } from "react";
import { workspaceStore } from "@/data/adapters/mock/workspace-store";
import type { AppointmentStatus } from "@/data/fixtures/workspace";
import type {
  CreateAppointmentInput,
  CreateClinicalDocumentInput,
  CreateClinicalNoteInput,
  CreatePatientInput,
  CreatePrescriptionInput,
  CreateTreatmentPlanItemInput,
  DocumentStatus,
  TreatmentPlanStatus,
  UpdatePatientInput,
} from "@/data/contracts/workspace";

export function useWorkspaceStore() {
  const state = useSyncExternalStore(
    (onStoreChange) => workspaceStore.subscribe(onStoreChange),
    () => workspaceStore.getState(),
    () => workspaceStore.getState(),
  );

  return {
    state,
    createPatient: (input: CreatePatientInput, ignoreDuplicate?: boolean) =>
      workspaceStore.createPatient(input, ignoreDuplicate),
    updatePatient: (id: string, input: UpdatePatientInput) =>
      workspaceStore.updatePatient(id, input),
    checkDuplicatePatient: (name: string, phone: string, excludeId?: string) =>
      workspaceStore.checkDuplicatePatient(name, phone, excludeId),
    attachPatientToBranch: (patientId: string, branchId: string) =>
      workspaceStore.attachPatientToBranch(patientId, branchId),
    createAppointment: (input: CreateAppointmentInput, allowConflict?: boolean) =>
      workspaceStore.createAppointment(input, allowConflict),
    checkSchedulingConflict: (
      doctorId: string,
      date: string,
      time: string,
      excludeAppointmentId?: string,
    ) =>
      workspaceStore.checkSchedulingConflict(
        doctorId,
        date,
        time,
        excludeAppointmentId,
      ),
    rescheduleAppointment: (
      input: { appointmentId: string; newDate: string; newTime: string; newDoctorId?: string },
      allowConflict?: boolean,
    ) => workspaceStore.rescheduleAppointment(input, allowConflict),
    updateAppointmentStatus: (id: string, status: AppointmentStatus) =>
      workspaceStore.updateAppointmentStatus(id, status),
    reviewAppointmentRequest: (
      requestId: string,
      action: "confirm" | "decline",
      details?: { doctorId: string; patientId?: string; time?: string },
    ) => workspaceStore.reviewAppointmentRequest(requestId, action, details),
    recordPayment: (invoiceId: string, amount: number, method: string, date?: string, requestId?: string) =>
      workspaceStore.recordPayment(invoiceId, amount, method, date, requestId),
    setBranchPrice: (branch: string, serviceId: string, amount: number) => workspaceStore.setBranchPrice(branch, serviceId, amount),
    createClinicalNote: (input: CreateClinicalNoteInput) =>
      workspaceStore.createClinicalNote(input),
    createTreatmentPlanItem: (input: CreateTreatmentPlanItemInput) =>
      workspaceStore.createTreatmentPlanItem(input),
    updateTreatmentPlanStatus: (id: string, status: TreatmentPlanStatus) =>
      workspaceStore.updateTreatmentPlanStatus(id, status),
    createClinicalDocument: (input: CreateClinicalDocumentInput) =>
      workspaceStore.createClinicalDocument(input),
    updateClinicalDocumentStatus: (id: string, status: DocumentStatus) =>
      workspaceStore.updateClinicalDocumentStatus(id, status),
    // PDF modules actions
    createDepartment: (input: { name: string; branch: string; code: string }) =>
      workspaceStore.createDepartment(input),
    deleteDepartment: (id: string) => workspaceStore.deleteDepartment(id),
    createEmploymentGroup: (input: { name: string; code: string }) =>
      workspaceStore.createEmploymentGroup(input),
    createEmploymentType: (input: { name: string; code: string }) =>
      workspaceStore.createEmploymentType(input),
    createEmployee: (input: Parameters<typeof workspaceStore.createEmployee>[0]) => workspaceStore.createEmployee(input),
    createFollowUp: (input: Parameters<typeof workspaceStore.createFollowUp>[0]) => workspaceStore.createFollowUp(input),
    completeFollowUp: (id: string) => workspaceStore.completeFollowUp(id),
    createPrescription: (input: CreatePrescriptionInput) => workspaceStore.createPrescription(input),
    createServiceCategory: (input: Parameters<typeof workspaceStore.createServiceCategory>[0]) => workspaceStore.createServiceCategory(input),
    createExpense: (input: Parameters<typeof workspaceStore.createExpense>[0]) => workspaceStore.createExpense(input),
    togglePermission: (id: string, field: "canView" | "canAdd" | "canUpdate" | "canRemove") =>
      workspaceStore.togglePermission(id, field),
    createInvoiceBill: (input: Parameters<typeof workspaceStore.createInvoiceBill>[0]) => workspaceStore.createInvoiceBill(input),
    reset: () => workspaceStore.reset(),
  };
}


