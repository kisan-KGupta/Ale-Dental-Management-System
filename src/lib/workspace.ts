import {
  demoAppointments,
  demoDoctors,
  demoInvoices,
  demoPatients,
  demoRoles,
  type DemoAppointment,
  type DemoInvoice,
  type DemoPatient,
  type RoleId,
} from "@/data/fixtures/workspace";


export const npr = (paisa: number) =>
  `NPR ${(paisa / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
export const totalPaid = (invoice: DemoInvoice) =>
  invoice.payments.reduce((total, payment) => total + payment.amount, 0);
export const due = (invoice: DemoInvoice) => invoice.total - totalPaid(invoice);
export const invoiceStatus = (invoice: DemoInvoice) =>
  due(invoice) === 0 ? "Paid" : totalPaid(invoice) > 0 ? "Partial" : "Unpaid";
export const initials = (name: string) =>
  name
    .split(" ·")[0]
    .replace("Dr. ", "")
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("");

import type {
  AppointmentRequestRecord,
  ClinicalDocumentRecord,
  ClinicalNoteRecord,
  DepartmentRecord,
  EmployeeRecord,
  EmploymentGroupRecord,
  EmploymentTypeRecord,
  ExpenseRecord,
  FollowUpRecord,
  PatientRecord,
  PrescriptionRecord,
  RolePermissionRecord,
  ServiceCategoryRecord,
  BranchPriceRecord,
  TreatmentPlanItem,
} from "@/data/contracts/workspace";

export function workspaceScope(
  role: RoleId,
  requestedBranch: string,
  sourceState?: {
    patients: (DemoPatient | PatientRecord)[];
    appointments: DemoAppointment[];
    invoices: DemoInvoice[];
    requests?: AppointmentRequestRecord[];
    notes?: ClinicalNoteRecord[];
    treatmentPlans?: TreatmentPlanItem[];
    documents?: ClinicalDocumentRecord[];
    departments?: DepartmentRecord[];
    employmentGroups?: EmploymentGroupRecord[];
    employmentTypes?: EmploymentTypeRecord[];
    employees?: EmployeeRecord[];
    followUps?: FollowUpRecord[];
    prescriptions?: PrescriptionRecord[];
    serviceCategories?: ServiceCategoryRecord[];
    branchPrices?: BranchPriceRecord[];
    expenses?: ExpenseRecord[];
    permissions?: RolePermissionRecord[];
  },
) {
  const branch = demoRoles[role].central
    ? requestedBranch
    : demoRoles[role].branch;
  const rawPatients = sourceState?.patients ?? demoPatients;
  const patientsList: PatientRecord[] = rawPatients.map((p, index) => ({
    ...p,
    gender: (p as PatientRecord).gender ?? ((index % 2 === 0 ? "female" : "male") as "female" | "male"),
    address: (p as PatientRecord).address ?? (p.branches[0] === "B1" ? "Milanchowk, Butwal" : "Tansen-3, Palpa"),
    medicalAlerts: (p as PatientRecord).medicalAlerts,
    registeredBranch: (p as PatientRecord).registeredBranch || p.branches[0] || "B1",
    createdAt: (p as PatientRecord).createdAt || "2026-08-15",
  }));
  const appointmentsList = sourceState?.appointments ?? demoAppointments;
  const invoicesList = sourceState?.invoices ?? demoInvoices;
  const requestsList = sourceState?.requests ?? [];
  const notesList = sourceState?.notes ?? [];
  const treatmentPlansList = sourceState?.treatmentPlans ?? [];
  const documentsList = sourceState?.documents ?? [];
  const departmentsList = sourceState?.departments ?? [];
  const employmentGroupsList = sourceState?.employmentGroups ?? [];
  const employmentTypesList = sourceState?.employmentTypes ?? [];
  const employeesList = sourceState?.employees ?? [];
  const followUpsList = sourceState?.followUps ?? [];
  const prescriptionsList = sourceState?.prescriptions ?? [];
  const serviceCategoriesList = sourceState?.serviceCategories ?? [];
  const expensesList = sourceState?.expenses ?? [];
  const permissionsList = sourceState?.permissions ?? [];

  return {
    branch,
    patients: patientsList.filter(
      (patient) => branch === "all" || patient.branches.includes(branch),
    ),
    appointments: appointmentsList.filter(
      (appointment) =>
        (branch === "all" || appointment.branch === branch) &&
        (role !== "doctor" || appointment.doctor === "D1"),
    ),
    invoices: demoRoles[role].sections.includes("billing")
      ? invoicesList.filter(
          (invoice) => branch === "all" || invoice.branch === branch,
        )
      : [],
    requests: requestsList.filter(
      (req) => branch === "all" || req.branch === branch,
    ),
    notes: notesList.filter(
      (note) =>
        (branch === "all" || note.branch === branch) &&
        (role !== "doctor" || note.doctor === "D1"),
    ),
    treatmentPlans: treatmentPlansList.filter(
      (plan) =>
        (branch === "all" || plan.branch === branch) &&
        (role !== "doctor" || plan.doctor === "D1"),
    ),
    documents: documentsList.filter(
      (doc) => branch === "all" || doc.branch === branch,
    ),
    departments: departmentsList.filter(
      (dep) => branch === "all" || dep.branch === branch,
    ),
    employmentGroups: employmentGroupsList,
    employmentTypes: employmentTypesList,
    employees: employeesList.filter(
      (emp) => branch === "all" || emp.branch === branch,
    ),
    followUps: followUpsList.filter(
      (fol) =>
        (branch === "all" || fol.branch === branch) &&
        (role !== "doctor" || fol.followUpDoctor.includes("Saandeep")),
    ),
    prescriptions: prescriptionsList.filter(
      (rx) =>
        demoRoles[role].sections.includes("prescriptions") &&
        (branch === "all" || rx.branch === branch) &&
        (role !== "doctor" || rx.doctor === demoDoctors.find((d) => d.id === "D1")?.name),
    ),
    serviceCategories: serviceCategoriesList,
    branchPrices: (sourceState?.branchPrices ?? []).filter(p => branch === "all" || p.branch === branch),
    expenses: demoRoles[role].sections.includes("expenses")
      ? expensesList.filter((exp) => branch === "all" || exp.branch === branch)
      : [],
    permissions: permissionsList,
  };
}


export function financeSummary(
  invoices: DemoInvoice[],
  from: string,
  to: string,
) {
  return {
    invoiced: invoices
      .filter((invoice) => invoice.date >= from && invoice.date <= to)
      .reduce((sum, invoice) => sum + invoice.total, 0),
    collected: invoices.reduce(
      (sum, invoice) =>
        sum +
        invoice.payments
          .filter((payment) => payment.date >= from && payment.date <= to)
          .reduce((total, payment) => total + payment.amount, 0),
      0,
    ),
    outstanding: invoices
      .filter((invoice) => invoice.date <= to)
      .reduce(
        (sum, invoice) =>
          sum +
          invoice.total -
          invoice.payments
            .filter((payment) => payment.date <= to)
            .reduce((total, payment) => total + payment.amount, 0),
        0,
      ),
  };
}
