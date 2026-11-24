import type {
  AppointmentStatus,
  DemoAppointment,
  DemoInvoice,
  DemoPatient,
} from "@/data/fixtures/workspace";


export interface PatientRecord extends DemoPatient {
  gender?: "female" | "male" | "other" | "unspecified";
  address?: string;
  emergencyContact?: string;
  medicalAlerts?: string;
  registeredBranch: string;
  createdAt: string;
}

export interface CreatePatientInput {
  name: string;
  age: number;
  phone: string;
  branch: string;
  gender?: "female" | "male" | "other" | "unspecified";
  address?: string;
  emergencyContact?: string;
  medicalAlerts?: string;
}

export interface UpdatePatientInput {
  name?: string;
  age?: number;
  phone?: string;
  gender?: "female" | "male" | "other" | "unspecified";
  address?: string;
  emergencyContact?: string;
  medicalAlerts?: string;
  branches?: string[];
}

export type PatientFieldErrors = Partial<Record<keyof CreatePatientInput, string>>;

export interface DuplicateCheckResult {
  found: boolean;
  matchType?: "phone" | "name" | "both";
  patient?: PatientRecord;
  message?: string;
}

export interface AppointmentRequestRecord {
  id: string;
  reference: string;
  branch: string;
  service: string;
  preferredDate: string;
  preferredTime: string;
  patientName: string;
  patientPhone: string;
  note?: string;
  status: "pending" | "confirmed" | "declined";
  createdAt: string;
}

export interface CreateAppointmentInput {
  patientId: string;
  branch: string;
  doctor: string;
  date: string;
  time: string;
  service: string;
  status?: AppointmentStatus;
}

export interface AppointmentConflictCheck {
  hasConflict: boolean;
  conflictingAppointment?: DemoAppointment;
  message?: string;
}

export interface RescheduleAppointmentInput {
  appointmentId: string;
  newDate: string;
  newTime: string;
  newDoctorId?: string;
}


export interface ClinicalNoteRecord {
  id: string;
  patientId: string;
  branch: string;
  doctor: string;
  date: string;
  title: string;
  chiefComplaint?: string;
  diagnosis?: string;
  clinicalFindings?: string;
  procedurePerformed?: string;
  prescriptions?: string;
  nextVisitDate?: string;
  createdAt: string;
}

export interface CreateClinicalNoteInput {
  patientId: string;
  branch: string;
  doctor: string;
  date: string;
  title: string;
  chiefComplaint?: string;
  diagnosis?: string;
  clinicalFindings?: string;
  procedurePerformed?: string;
  prescriptions?: string;
  nextVisitDate?: string;
}

export type TreatmentPlanStatus = "Proposed" | "Accepted" | "Completed" | "Deferred";

export interface TreatmentPlanItem {
  id: string;
  patientId: string;
  branch: string;
  doctor: string;
  toothNumber?: string;
  procedure: string;
  estimatedCost: number;
  status: TreatmentPlanStatus;
  dateProposed: string;
  dateCompleted?: string;
  notes?: string;
}

export interface CreateTreatmentPlanItemInput {
  patientId: string;
  branch: string;
  doctor: string;
  toothNumber?: string;
  procedure: string;
  estimatedCost: number;
  notes?: string;
}

export type DocumentType =
  | "Imaging"
  | "Lab report"
  | "Consent form"
  | "Referral"
  | "Clinical document";

export type DocumentStatus = "Result pending" | "Reviewed" | "Archived";

export interface ClinicalDocumentRecord {
  id: string;
  patientId: string;
  branch: string;
  name: string;
  type: DocumentType;
  status: DocumentStatus;
  date: string;
  doctor?: string;
  notes?: string;
}

export interface CreateClinicalDocumentInput {
  patientId: string;
  branch: string;
  name: string;
  type: DocumentType;
  status?: DocumentStatus;
  date?: string;
  doctor?: string;
  notes?: string;
}

export interface DepartmentRecord {
  id: string;
  name: string;
  branch: string;
  code: string;
}

export interface EmploymentGroupRecord {
  id: string;
  name: string;
  code: string;
}

export interface EmploymentTypeRecord {
  id: string;
  name: string;
  code: string;
}

export interface EmployeeRecord {
  id: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  email: string;
  phone: string;
  designation: string;
  branch: string;
  role: string;
  nmcNo?: string;
}

export interface RolePermissionRecord {
  id: string;
  role: string;
  module: string;
  canView: boolean;
  canAdd: boolean;
  canUpdate: boolean;
  canRemove: boolean;
}

export interface FollowUpRecord {
  id: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  regNumber: string;
  followUpDoctor: string;
  branch: string;
  date: string;
  bsDate?: string;
  status: "Scheduled" | "Completed" | "Pending";
  notes?: string;
}

export interface PrescriptionMedicine {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

export interface PrescriptionRecord {
  id: string;
  patientId: string;
  patientName: string;
  regNumber: string;
  doctor: string;
  branch: string;
  date: string;
  medicines: PrescriptionMedicine[];
  notes?: string;
}

export type CreatePrescriptionInput = Pick<PrescriptionRecord,
  "patientId" | "doctor" | "branch" | "date" | "medicines" | "notes">;

export interface PrescriptionResult {
  ok: boolean;
  prescription?: PrescriptionRecord;
  error?: string;
}

export interface ServiceCategoryRecord {
  id: string;
  name: string;
  code: string;
  amount: number;
}

export interface ExpenseRecord {
  id: string;
  category: string;
  description: string;
  amount: number;
  branch: string;
  date: string;
  paidBy: string;
}

export interface BranchPriceRecord {
  branch: string;
  serviceId: string;
  amount: number;
}
export interface InvoiceLine {
  serviceId: string;
  description: string;
  code: string;
  quantity: number;
  unitPrice: number;
  total: number;
}
export interface CreateInvoiceInput {
  requestId: string;
  patientId: string;
  branch: string;
  date: string;
  lines: { serviceId: string; quantity: number; expectedUnitPrice: number }[];
  discount: number;
  discountReason: string;
  paidAmount: number;
  paymentMethod: string;
}
export interface BillingResult {
  ok: boolean;
  invoice?: DemoInvoice;
  error?: string;
}

export interface WorkspaceStoreState {
  patients: PatientRecord[];
  appointments: DemoAppointment[];
  invoices: DemoInvoice[];
  requests: AppointmentRequestRecord[];
  notes: ClinicalNoteRecord[];
  treatmentPlans: TreatmentPlanItem[];
  documents: ClinicalDocumentRecord[];
  departments: DepartmentRecord[];
  employmentGroups: EmploymentGroupRecord[];
  employmentTypes: EmploymentTypeRecord[];
  employees: EmployeeRecord[];
  followUps: FollowUpRecord[];
  prescriptions: PrescriptionRecord[];
  serviceCategories: ServiceCategoryRecord[];
  branchPrices: BranchPriceRecord[];
  expenses: ExpenseRecord[];
  permissions: RolePermissionRecord[];
}

