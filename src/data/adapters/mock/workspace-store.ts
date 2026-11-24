import {
  demoAppointments,
  clinicBranches,
  demoDay,
  demoDoctors,
  demoInvoices,
  demoPatients,
  initialDepartments,
  initialEmploymentGroups,
  initialEmploymentTypes,
  initialEmployees,
  initialFollowUps,
  initialPrescriptions,
  initialServiceCategories,
  initialExpenses,
  initialPermissions,
  type AppointmentStatus,
  type DemoAppointment,
  type DemoInvoice,
} from "@/data/fixtures/workspace";

import type {
  AppointmentConflictCheck,
  AppointmentRequestRecord,
  ClinicalDocumentRecord,
  ClinicalNoteRecord,
  CreateAppointmentInput,
  CreateClinicalDocumentInput,
  CreateClinicalNoteInput,
  CreatePatientInput,
  CreatePrescriptionInput,
  PrescriptionResult,
  CreateTreatmentPlanItemInput,
  DepartmentRecord,
  DocumentStatus,
  DuplicateCheckResult,
  EmployeeRecord,
  EmploymentGroupRecord,
  EmploymentTypeRecord,
  ExpenseRecord,
  FollowUpRecord,
  PatientFieldErrors,
  PatientRecord,
  PrescriptionRecord,
  RescheduleAppointmentInput,
  ServiceCategoryRecord,
  TreatmentPlanItem,
  TreatmentPlanStatus,
  UpdatePatientInput,
  WorkspaceStoreState,
  CreateInvoiceInput,
  BillingResult,
  InvoiceLine,
} from "@/data/contracts/workspace";
import { normalizePhone } from "@/lib/booking-validation";
import { isPaisa, paymentMethods, validDateOnly } from "@/lib/money";


function initialPatients(): PatientRecord[] {
  return demoPatients.map((p, index) => ({
    ...p,
    gender: (index % 2 === 0 ? "female" : "male") as "female" | "male",
    address: p.branches[0] === "B1" ? "Milanchowk, Butwal" : "Tansen-3, Palpa",
    medicalAlerts: index === 0 ? "Penicillin allergy" : index === 3 ? "Asthma" : undefined,
    registeredBranch: p.branches[0] || "B1",
    createdAt: "2026-08-15",
  }));
}

function initialRequests(): AppointmentRequestRecord[] {
  return [
    {
      id: "REQ-001",
      reference: "DEMO-0001",
      branch: "B1",
      service: "General consultation",
      preferredDate: demoDay,
      preferredTime: "14:00",
      patientName: "Kamala Devi Sen",
      patientPhone: "9857012345",
      note: "Toothache in upper left molar for 2 days.",
      status: "pending",
      createdAt: "2026-09-25T14:30:00+05:45",
    },
    {
      id: "REQ-002",
      reference: "DEMO-0002",
      branch: "B2",
      service: "Scaling & polishing",
      preferredDate: "2026-09-27",
      preferredTime: "11:00",
      patientName: "Deepak Sharma",
      patientPhone: "9847123987",
      note: "Routine teeth cleaning checkup.",
      status: "pending",
      createdAt: "2026-09-26T08:15:00+05:45",
    },
  ];
}

function initialNotes(): ClinicalNoteRecord[] {
  return [
    {
      id: "NOTE-001",
      patientId: "ALE-00101",
      branch: "B1",
      doctor: "D1",
      date: demoDay,
      title: "Root canal therapy - Obturation",
      chiefComplaint: "Follow-up visit for tooth #26 RCT completion.",
      diagnosis: "Symptomatic irreversible pulpitis #26 (Post-canal preparation).",
      clinicalFindings: "Canals dry, no percussion sensitivity, temporary seal intact.",
      procedurePerformed: "Gutta-percha obturation with bioceramic sealer, glass ionomer base, Cavit temp seal.",
      prescriptions: "Fictional clinical note; see sample prescription history.",
      nextVisitDate: "2026-10-05",
      createdAt: `${demoDay}T10:30:00+05:45`,
    },
    {
      id: "NOTE-002",
      patientId: "ALE-00101",
      branch: "B2",
      doctor: "D4",
      date: "2026-09-12",
      title: "Initial diagnostic consultation",
      chiefComplaint: "Pain upon chewing on upper left side.",
      diagnosis: "Deep occlusal caries approaching pulp on #26.",
      clinicalFindings: "Cold test lingers for 15s. Tenderness to vertical percussion.",
      procedurePerformed: "Periapical radiograph requested, pulp extirpation and open dressing done.",
      prescriptions: "Fictional clinical note; see sample prescription history.",
      nextVisitDate: demoDay,
      createdAt: "2026-09-12T11:00:00+05:45",
    },
    {
      id: "NOTE-003",
      patientId: "ALE-00102",
      branch: "B1",
      doctor: "D1",
      date: demoDay,
      title: "Ultrasonic scaling & polishing",
      chiefComplaint: "Bleeding gums while brushing in morning.",
      diagnosis: "Generalized chronic marginal gingivitis.",
      clinicalFindings: "Moderate supragingival calculus on lower lingual anterior teeth.",
      procedurePerformed: "Full mouth ultrasonic supragingival and subgingival scaling, rubber cup prophy polish.",
      prescriptions: "Fictional clinical note; see sample prescription history.",
      nextVisitDate: "2027-03-26",
      createdAt: `${demoDay}T10:00:00+05:45`,
    },
  ];
}

function initialTreatmentPlans(): TreatmentPlanItem[] {
  return [
    {
      id: "TP-001",
      patientId: "ALE-00101",
      branch: "B1",
      doctor: "D1",
      toothNumber: "26",
      procedure: "Zirconia Crown Restoration",
      estimatedCost: 15000,
      status: "Proposed",
      dateProposed: demoDay,
      notes: "Post-RCT coronal seal and cusp protection.",
    },
    {
      id: "TP-002",
      patientId: "ALE-00101",
      branch: "B1",
      doctor: "D1",
      toothNumber: "26",
      procedure: "Root Canal Treatment",
      estimatedCost: 10000,
      status: "Completed",
      dateProposed: "2026-09-12",
      dateCompleted: demoDay,
      notes: "Completed in 2 sittings.",
    },
    {
      id: "TP-003",
      patientId: "ALE-00102",
      branch: "B1",
      doctor: "D1",
      toothNumber: "36, 37",
      procedure: "Composite Restorations (Class I)",
      estimatedCost: 4000,
      status: "Accepted",
      dateProposed: demoDay,
      notes: "Incipient occlusal pits decay.",
    },
  ];
}

function initialDocuments(): ClinicalDocumentRecord[] {
  return [
    {
      id: "DOC-001",
      patientId: "ALE-00101",
      branch: "B1",
      name: "IOPA Radiograph - Upper Left First Molar (#26)",
      type: "Imaging",
      status: "Reviewed",
      date: demoDay,
      doctor: "D1",
      notes: "Shows adequate working length and apical seal.",
    },
    {
      id: "DOC-002",
      patientId: "ALE-00101",
      branch: "B1",
      name: "Post-Obturation Follow-up Imaging Request",
      type: "Imaging",
      status: "Result pending",
      date: demoDay,
      doctor: "D1",
      notes: "Requested for evaluation before crown preparation.",
    },
    {
      id: "DOC-003",
      patientId: "ALE-00103",
      branch: "B2",
      name: "OPG Panoramic X-Ray",
      type: "Imaging",
      status: "Reviewed",
      date: "2026-09-20",
      doctor: "D4",
      notes: "Impacted lower third molars #38, #48.",
    },
    {
      id: "DOC-004",
      patientId: "ALE-00104",
      branch: "B1",
      name: "Orthodontic Study Model & Cephalometric Analysis",
      type: "Lab report",
      status: "Result pending",
      date: demoDay,
      doctor: "D2",
      notes: "Class II Div 1 malocclusion workup.",
    },
  ];
}

class WorkspaceStore {
  private state: WorkspaceStoreState;
  private listeners = new Set<() => void>();
  private invoiceRequests = new Map<string, { fingerprint: string; invoiceId: string }>();
  private paymentRequests = new Map<string, { fingerprint: string; invoiceId: string }>();

  constructor() {
    this.state = this.getInitialState();
  }

  private getInitialState(): WorkspaceStoreState {
    return {
      patients: initialPatients(),
      appointments: structuredClone(demoAppointments),
      invoices: structuredClone(demoInvoices).map((invoice) => ({
        ...invoice, subtotal: invoice.total, discount: 0,
        lines: [{ serviceId: "legacy", code: "SAMPLE", description: invoice.service, quantity: 1, unitPrice: invoice.total, total: invoice.total }],
        payments: invoice.payments.map((payment, index) => ({ ...payment, id: `${invoice.id}-PAY-${index + 1}` })),
      })),
      requests: initialRequests(),
      notes: initialNotes(),
      treatmentPlans: initialTreatmentPlans(),
      documents: initialDocuments(),
      departments: structuredClone(initialDepartments),
      employmentGroups: structuredClone(initialEmploymentGroups),
      employmentTypes: structuredClone(initialEmploymentTypes),
      employees: structuredClone(initialEmployees),
      followUps: structuredClone(initialFollowUps),
      prescriptions: structuredClone(initialPrescriptions),
      serviceCategories: structuredClone(initialServiceCategories),
      branchPrices: clinicBranches.flatMap(branch => initialServiceCategories.map(service => ({ branch: branch.id, serviceId: service.id, amount: service.amount }))),
      expenses: structuredClone(initialExpenses),
      permissions: structuredClone(initialPermissions),
    };
  }

  public reset(): void {
    this.invoiceRequests.clear();
    this.paymentRequests.clear();
    this.state = this.getInitialState();
    this.notify();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    // useSyncExternalStore requires a new snapshot after every mutation.
    this.state = { ...this.state };
    for (const listener of this.listeners) {
      try {
        listener();
      } catch (err) {
        console.error("WorkspaceStore listener error:", err);
      }
    }
  }

  public getState(): Readonly<WorkspaceStoreState> {
    return this.state;
  }



  // ---- Patients ----

  public getPatients(branch: string = "all"): PatientRecord[] {
    if (branch === "all") return this.state.patients;
    return this.state.patients.filter((p) => p.branches.includes(branch));
  }

  public getPatientById(id: string): PatientRecord | undefined {
    return this.state.patients.find((p) => p.id === id);
  }

  public checkDuplicatePatient(
    name: string,
    phone: string,
    excludeId?: string,
  ): DuplicateCheckResult {
    const cleanName = name.trim().toLowerCase();
    const cleanPhone = normalizePhone(phone);

    if (!cleanName && !cleanPhone) {
      return { found: false };
    }

    for (const patient of this.state.patients) {
      if (excludeId && patient.id === excludeId) continue;

      const pPhone = normalizePhone(patient.phone);
      const pName = patient.name.trim().toLowerCase();

      const phoneMatch = cleanPhone.length >= 7 && pPhone.endsWith(cleanPhone.slice(-8));
      const nameMatch = cleanName.length >= 3 && pName === cleanName;

      if (phoneMatch && nameMatch) {
        return {
          found: true,
          matchType: "both",
          patient,
          message: `A patient with matching name "${patient.name}" and phone "${patient.phone}" is already registered as ${patient.id}.`,
        };
      }
      if (phoneMatch) {
        return {
          found: true,
          matchType: "phone",
          patient,
          message: `Phone number matches existing patient ${patient.name} (${patient.id}).`,
        };
      }
      if (nameMatch) {
        return {
          found: true,
          matchType: "name",
          patient,
          message: `Patient with name "${patient.name}" already exists (${patient.id}). Please check if this is the same person.`,
        };
      }
    }

    return { found: false };
  }

  public createPatient(
    input: CreatePatientInput,
    ignoreDuplicate = false,
  ): {
    ok: boolean;
    patient?: PatientRecord;
    errors?: PatientFieldErrors;
    duplicateWarning?: DuplicateCheckResult;
  } {
    const errors: PatientFieldErrors = {};
    const name = input.name.trim();
    const phone = input.phone.trim();

    if (!name || name.length < 2) {
      errors.name = "Full name must be at least 2 characters.";
    }
    if (!phone) {
      errors.phone = "Phone number is required.";
    } else {
      const cleanPhone = normalizePhone(phone);
      if (!/^(98|97)\d{8}$/.test(cleanPhone)) {
        errors.phone = "Please enter a valid 10-digit Nepal mobile number (e.g. 98XXXXXXXX).";
      }
    }

    if (input.age === undefined || isNaN(input.age) || input.age < 0 || input.age > 125) {
      errors.age = "Please enter a valid age between 0 and 125.";
    }

    if (!input.branch) {
      errors.branch = "Please select a branch.";
    }

    if (Object.keys(errors).length > 0) {
      return { ok: false, errors };
    }

    const dup = this.checkDuplicatePatient(name, phone);
    if (dup.found && !ignoreDuplicate) {
      return { ok: false, duplicateWarning: dup };
    }

    // Generate new Patient ID: ALE-00109, etc.
    const maxNum = this.state.patients.reduce((max, p) => {
      const match = p.id.match(/ALE-(\d+)/);
      if (match) {
        const num = parseInt(match[1], 10);
        return num > max ? num : max;
      }
      return max;
    }, 100);

    const newId = `ALE-${String(maxNum + 1).padStart(5, "0")}`;

    const newPatient: PatientRecord = {
      id: newId,
      name,
      age: Number(input.age),
      phone: normalizePhone(phone),
      gender: input.gender || "unspecified",
      address: input.address?.trim(),
      emergencyContact: input.emergencyContact?.trim() || undefined,
      medicalAlerts: input.medicalAlerts?.trim() || undefined,
      branches: [input.branch],
      registeredBranch: input.branch,
      createdAt: demoDay,
      lastVisit: demoDay,
    };

    this.state.patients = [newPatient, ...this.state.patients];
    this.notify();

    return { ok: true, patient: newPatient };
  }

  public updatePatient(
    id: string,
    input: UpdatePatientInput,
  ): { ok: boolean; patient?: PatientRecord; errors?: PatientFieldErrors } {
    const patientIndex = this.state.patients.findIndex((p) => p.id === id);
    if (patientIndex === -1) {
      return { ok: false, errors: { name: "Patient not found." } };
    }

    const existing = this.state.patients[patientIndex];
    const errors: PatientFieldErrors = {};

    if (input.name !== undefined) {
      if (!input.name.trim() || input.name.trim().length < 2) {
        errors.name = "Full name must be at least 2 characters.";
      }
    }

    if (input.phone !== undefined) {
      const cleanPhone = normalizePhone(input.phone);
      if (!/^(98|97)\d{8}$/.test(cleanPhone)) {
        errors.phone = "Please enter a valid 10-digit Nepal mobile number.";
      }
    }

    if (input.age !== undefined && (isNaN(input.age) || input.age < 0 || input.age > 125)) {
      errors.age = "Please enter a valid age.";
    }

    if (Object.keys(errors).length > 0) {
      return { ok: false, errors };
    }

    const updated: PatientRecord = {
      ...existing,
      name: input.name !== undefined ? input.name.trim() : existing.name,
      phone: input.phone !== undefined ? normalizePhone(input.phone) : existing.phone,
      age: input.age !== undefined ? Number(input.age) : existing.age,
      gender: input.gender !== undefined ? input.gender : existing.gender,
      address: input.address !== undefined ? input.address.trim() : existing.address,
      emergencyContact:
        input.emergencyContact !== undefined
          ? input.emergencyContact.trim() || undefined
          : existing.emergencyContact,
      medicalAlerts:
        input.medicalAlerts !== undefined
          ? input.medicalAlerts.trim() || undefined
          : existing.medicalAlerts,
      branches: input.branches !== undefined ? input.branches : existing.branches,
    };

    this.state.patients[patientIndex] = updated;
    this.notify();

    return { ok: true, patient: updated };
  }

  public attachPatientToBranch(
    patientId: string,
    branchId: string,
  ): { ok: boolean; message: string; patient?: PatientRecord } {
    const patient = this.state.patients.find((p) => p.id === patientId);
    if (!patient) return { ok: false, message: "Patient not found." };

    if (!patient.branches.includes(branchId)) {
      patient.branches = [...patient.branches, branchId];
      this.notify();
      return { ok: true, message: `Patient added to branch successfully.`, patient };
    }

    return { ok: true, message: `Patient is already registered at this branch.`, patient };
  }

  // ---- Appointments ----

  public getAppointments(
    branch: string = "all",
    date?: string,
    doctorId?: string,
  ): DemoAppointment[] {
    return this.state.appointments.filter((a) => {
      if (branch !== "all" && a.branch !== branch) return false;
      if (date && a.date !== date) return false;
      if (doctorId && a.doctor !== doctorId) return false;
      return true;
    });
  }

  public checkSchedulingConflict(
    doctorId: string,
    date: string,
    time: string,
    excludeAppointmentId?: string,
  ): AppointmentConflictCheck {
    const doc = demoDoctors.find((d) => d.id === doctorId);
    const docName = doc?.name || "The selected dentist";

    const conflict = this.state.appointments.find(
      (a) =>
        a.doctor === doctorId &&
        a.date === date &&
        a.time === time &&
        a.status !== "Completed" &&
        (!excludeAppointmentId || a.id !== excludeAppointmentId),
    );

    if (conflict) {
      return {
        hasConflict: true,
        conflictingAppointment: conflict,
        message: `${docName} already has an appointment (${conflict.id} - ${conflict.service}) scheduled at ${time} on ${date}.`,
      };
    }

    return { hasConflict: false };
  }

  public createAppointment(
    input: CreateAppointmentInput,
    allowConflict = false,
  ): {
    ok: boolean;
    appointment?: DemoAppointment;
    conflictWarning?: AppointmentConflictCheck;
    error?: string;
  } {
    if (!allowConflict) {
      const conflict = this.checkSchedulingConflict(input.doctor, input.date, input.time);
      if (conflict.hasConflict) {
        return { ok: false, conflictWarning: conflict };
      }
    }

    const maxNum = this.state.appointments.reduce((max, a) => {
      const match = a.id.match(/APT-(\d+)/);
      if (match) {
        const num = parseInt(match[1], 10);
        return num > max ? num : max;
      }
      return max;
    }, 10);

    const newAppointment: DemoAppointment = {
      id: `APT-${String(maxNum + 1).padStart(3, "0")}`,
      patient: input.patientId,
      branch: input.branch,
      doctor: input.doctor,
      date: input.date,
      time: input.time,
      service: input.service,
      status: input.status || "Confirmed",
    };

    this.state.appointments = [newAppointment, ...this.state.appointments];

    // Ensure the patient record reflects this branch and last visit
    const patient = this.state.patients.find((p) => p.id === input.patientId);
    if (patient) {
      if (!patient.branches.includes(input.branch)) {
        patient.branches.push(input.branch);
      }
      if (input.date >= patient.lastVisit) {
        patient.lastVisit = input.date;
      }
    }

    this.notify();
    return { ok: true, appointment: newAppointment };
  }

  public rescheduleAppointment(
    input: RescheduleAppointmentInput,
    allowConflict = false,
  ): {
    ok: boolean;
    appointment?: DemoAppointment;
    conflictWarning?: AppointmentConflictCheck;
    error?: string;
  } {
    const appointment = this.state.appointments.find((a) => a.id === input.appointmentId);
    if (!appointment) return { ok: false, error: "Appointment not found." };

    const docId = input.newDoctorId || appointment.doctor;

    if (!allowConflict) {
      const conflict = this.checkSchedulingConflict(
        docId,
        input.newDate,
        input.newTime,
        input.appointmentId,
      );
      if (conflict.hasConflict) {
        return { ok: false, conflictWarning: conflict };
      }
    }

    appointment.date = input.newDate;
    appointment.time = input.newTime;
    appointment.doctor = docId;
    appointment.status = "Confirmed";

    this.notify();
    return { ok: true, appointment };
  }

  public updateAppointmentStatus(
    id: string,
    status: AppointmentStatus,
  ): { ok: boolean; appointment?: DemoAppointment } {
    const appointment = this.state.appointments.find((a) => a.id === id);
    if (!appointment) return { ok: false };

    appointment.status = status;
    this.notify();
    return { ok: true, appointment };
  }


  // ---- Public Requests Review Bridge ----

  public getRequests(branch: string = "all"): AppointmentRequestRecord[] {
    if (branch === "all") return this.state.requests;
    return this.state.requests.filter((r) => r.branch === branch);
  }

  public addAppointmentRequest(req: Omit<AppointmentRequestRecord, "id" | "createdAt" | "status">): AppointmentRequestRecord {
    const newReq: AppointmentRequestRecord = {
      ...req,
      id: `REQ-${String(this.state.requests.length + 1).padStart(3, "0")}`,
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    this.state.requests = [newReq, ...this.state.requests];
    this.notify();
    return newReq;
  }

  public reviewAppointmentRequest(
    requestId: string,
    action: "confirm" | "decline",
    appointmentDetails?: {
      doctorId: string;
      patientId?: string;
      time?: string;
    },
  ): { ok: boolean; message: string; appointment?: DemoAppointment } {
    const req = this.state.requests.find((r) => r.id === requestId);
    if (!req) return { ok: false, message: "Request not found." };

    if (action === "decline") {
      req.status = "declined";
      this.notify();
      return { ok: true, message: "Appointment request declined." };
    }

    // If confirming, ensure patient exists or create new
    let patientId = appointmentDetails?.patientId;
    if (!patientId) {
      // Find or create
      const existing = this.state.patients.find(
        (p) => normalizePhone(p.phone) === normalizePhone(req.patientPhone),
      );
      if (existing) {
        patientId = existing.id;
        if (!existing.branches.includes(req.branch)) {
          existing.branches.push(req.branch);
        }
      } else {
        const createResult = this.createPatient(
          {
            name: req.patientName,
            phone: req.patientPhone,
            age: 30, // Default estimated age if not provided in public form
            branch: req.branch,
          },
          true,
        );
        if (createResult.ok && createResult.patient) {
          patientId = createResult.patient.id;
        } else {
          return { ok: false, message: "Failed to create patient for appointment." };
        }
      }
    }

    const aptResult = this.createAppointment({
      patientId,
      branch: req.branch,
      doctor: appointmentDetails?.doctorId || "D1",
      date: req.preferredDate,
      time: appointmentDetails?.time || req.preferredTime || "10:00",
      service: req.service,
      status: "Confirmed",
    });

    req.status = "confirmed";
    this.notify();

    return {
      ok: true,
      message: "Appointment confirmed and added to schedule.",
      appointment: aptResult.appointment,
    };
  }

  // ---- Invoices & Finance ----

  public getInvoices(branch: string = "all"): DemoInvoice[] {
    if (branch === "all") return this.state.invoices;
    return this.state.invoices.filter((i) => i.branch === branch);
  }

  public recordPayment(
    invoiceId: string,
    amount: number,
    method: string,
    date: string = demoDay,
    requestId?: string,
  ): BillingResult {
    const fingerprint = JSON.stringify({ invoiceId, amount, method, date });
    const previous = requestId ? this.paymentRequests.get(requestId) : undefined;
    if (previous) return previous.fingerprint === fingerprint
      ? { ok: true, invoice: this.state.invoices.find(i => i.id === previous.invoiceId) }
      : { ok: false, error: "This payment request was already used with different details." };
    const invoice = this.state.invoices.find((i) => i.id === invoiceId);
    if (!invoice) return { ok: false, error: "Invoice not found." };
    if (!validDateOnly(date) || date < invoice.date || date > demoDay)
      return { ok: false, error: "Payment date must be between the invoice date and the sample day." };
    if (!paymentMethods.some(m => m === method)) return { ok: false, error: "Choose a supported payment method." };

    const currentPaid = invoice.payments.reduce((sum, p) => sum + p.amount, 0);
    const balance = invoice.total - currentPaid;

    if (!isPaisa(amount) || amount <= 0) {
      return { ok: false, error: "Payment amount must be greater than zero." };
    }
    if (amount > balance) {
      return { ok: false, error: "Payment cannot exceed remaining balance." };
    }

    invoice.payments.push({
      id: `${invoice.id}-PAY-${invoice.payments.length + 1}`,
      amount,
      date,
      method,
    });
    if (requestId) this.paymentRequests.set(requestId, { fingerprint, invoiceId });
    this.notify();
    return { ok: true, invoice };
  }

  // ---- Clinical Notes ----

  public getClinicalNotes(patientId: string, branch: string = "all"): ClinicalNoteRecord[] {
    return this.state.notes.filter(
      (n) => n.patientId === patientId && (branch === "all" || n.branch === branch),
    );
  }

  public createClinicalNote(input: CreateClinicalNoteInput): {
    ok: boolean;
    note?: ClinicalNoteRecord;
    error?: string;
  } {
    if (!input.title?.trim()) {
      return { ok: false, error: "Clinical note title is required." };
    }
    const noteId = `NOTE-${String(this.state.notes.length + 1).padStart(3, "0")}`;
    const newNote: ClinicalNoteRecord = {
      id: noteId,
      patientId: input.patientId,
      branch: input.branch,
      doctor: input.doctor,
      date: input.date || demoDay,
      title: input.title.trim(),
      chiefComplaint: input.chiefComplaint?.trim(),
      diagnosis: input.diagnosis?.trim(),
      clinicalFindings: input.clinicalFindings?.trim(),
      procedurePerformed: input.procedurePerformed?.trim(),
      prescriptions: input.prescriptions?.trim(),
      nextVisitDate: input.nextVisitDate?.trim(),
      createdAt: new Date().toISOString(),
    };

    this.state.notes.unshift(newNote);
    this.notify();
    return { ok: true, note: newNote };
  }

  // ---- Treatment Plans ----

  public getTreatmentPlans(patientId: string, branch: string = "all"): TreatmentPlanItem[] {
    return this.state.treatmentPlans.filter(
      (tp) => tp.patientId === patientId && (branch === "all" || tp.branch === branch),
    );
  }

  public createTreatmentPlanItem(input: CreateTreatmentPlanItemInput): {
    ok: boolean;
    item?: TreatmentPlanItem;
    error?: string;
  } {
    if (!input.procedure?.trim()) {
      return { ok: false, error: "Procedure name is required." };
    }
    const planId = `TP-${String(this.state.treatmentPlans.length + 1).padStart(3, "0")}`;
    const newItem: TreatmentPlanItem = {
      id: planId,
      patientId: input.patientId,
      branch: input.branch,
      doctor: input.doctor,
      toothNumber: input.toothNumber?.trim(),
      procedure: input.procedure.trim(),
      estimatedCost: Number(input.estimatedCost) || 0,
      status: "Proposed",
      dateProposed: demoDay,
      notes: input.notes?.trim(),
    };

    this.state.treatmentPlans.unshift(newItem);
    this.notify();
    return { ok: true, item: newItem };
  }

  public updateTreatmentPlanStatus(
    id: string,
    status: TreatmentPlanStatus,
  ): { ok: boolean; item?: TreatmentPlanItem; error?: string } {
    const item = this.state.treatmentPlans.find((tp) => tp.id === id);
    if (!item) return { ok: false, error: "Treatment item not found." };
    item.status = status;
    if (status === "Completed") {
      item.dateCompleted = demoDay;
    }
    this.notify();
    return { ok: true, item };
  }

  // ---- Clinical Documents & Tests ----

  public getClinicalDocuments(patientId: string, branch: string = "all"): ClinicalDocumentRecord[] {
    return this.state.documents.filter(
      (d) => d.patientId === patientId && (branch === "all" || d.branch === branch),
    );
  }

  public getAllDocuments(branch: string = "all"): ClinicalDocumentRecord[] {
    if (branch === "all") return this.state.documents;
    return this.state.documents.filter((d) => d.branch === branch);
  }

  public createClinicalDocument(input: CreateClinicalDocumentInput): {
    ok: boolean;
    document?: ClinicalDocumentRecord;
    error?: string;
  } {
    if (!input.name?.trim()) {
      return { ok: false, error: "Document or test name is required." };
    }
    const docId = `DOC-${String(this.state.documents.length + 1).padStart(3, "0")}`;
    const newDoc: ClinicalDocumentRecord = {
      id: docId,
      patientId: input.patientId,
      branch: input.branch,
      name: input.name.trim(),
      type: input.type,
      status: input.status || "Result pending",
      date: input.date || demoDay,
      doctor: input.doctor,
      notes: input.notes?.trim(),
    };

    this.state.documents.unshift(newDoc);
    this.notify();
    return { ok: true, document: newDoc };
  }

  public updateClinicalDocumentStatus(
    id: string,
    status: DocumentStatus,
  ): { ok: boolean; document?: ClinicalDocumentRecord; error?: string } {
    const doc = this.state.documents.find((d) => d.id === id);
    if (!doc) return { ok: false, error: "Document not found." };
    doc.status = status;
    this.notify();
    return { ok: true, document: doc };
  }

  // --- PDF Modules: Department & Organizational Units ---
  public createDepartment(input: { name: string; branch: string; code: string }): {
    ok: boolean;
    department?: DepartmentRecord;
    error?: string;
  } {
    if (!input.name.trim() || !input.code.trim()) {
      return { ok: false, error: "Department name and code are required." };
    }
    const newDep: DepartmentRecord = {
      id: `DEP-${Date.now()}`,
      name: input.name.trim(),
      branch: input.branch || "B1",
      code: input.code.trim().toUpperCase(),
    };
    this.state.departments.push(newDep);
    this.notify();
    return { ok: true, department: newDep };
  }

  public deleteDepartment(id: string): { ok: boolean } {
    this.state.departments = this.state.departments.filter((d) => d.id !== id);
    this.notify();
    return { ok: true };
  }

  // --- PDF Modules: User Management & Employees ---
  public createEmploymentGroup(input: { name: string; code: string }): {
    ok: boolean;
    group?: EmploymentGroupRecord;
  } {
    const group: EmploymentGroupRecord = {
      id: `EG-${Date.now()}`,
      name: input.name.trim(),
      code: input.code.trim().toUpperCase(),
    };
    this.state.employmentGroups.push(group);
    this.notify();
    return { ok: true, group };
  }

  public createEmploymentType(input: { name: string; code: string }): {
    ok: boolean;
    type?: EmploymentTypeRecord;
  } {
    const item: EmploymentTypeRecord = {
      id: `ET-${Date.now()}`,
      name: input.name.trim(),
      code: input.code.trim().toUpperCase(),
    };
    this.state.employmentTypes.push(item);
    this.notify();
    return { ok: true, type: item };
  }

  public createEmployee(input: Omit<EmployeeRecord, "id">): {
    ok: boolean;
    employee?: EmployeeRecord;
    error?: string;
  } {
    if (!input.firstName.trim() || !input.lastName.trim() || !input.phone.trim()) {
      return { ok: false, error: "First name, last name, and phone number are required." };
    }
    const emp: EmployeeRecord = {
      id: `EMP-${Date.now()}`,
      firstName: input.firstName.trim(),
      middleName: input.middleName?.trim(),
      lastName: input.lastName.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      designation: input.designation.trim() || "Clinical Staff",
      branch: input.branch || "B1",
      role: input.role || "GeneralStaff",
      nmcNo: input.nmcNo?.trim(),
    };
    this.state.employees.push(emp);
    this.notify();
    return { ok: true, employee: emp };
  }

  // --- PDF Modules: Follow-ups & Prescriptions ---
  public createFollowUp(input: Omit<FollowUpRecord, "id">): {
    ok: boolean;
    followUp?: FollowUpRecord;
    error?: string;
  } {
    const followUp: FollowUpRecord = {
      id: `FOL-${Date.now()}`,
      ...input,
      status: input.status || "Scheduled",
    };
    this.state.followUps.unshift(followUp);
    this.notify();
    return { ok: true, followUp };
  }

  public completeFollowUp(id: string): { ok: boolean } {
    const item = this.state.followUps.find((f) => f.id === id);
    if (item) {
      item.status = "Completed";
      this.notify();
    }
    return { ok: true };
  }

  public createPrescription(input: CreatePrescriptionInput): PrescriptionResult {
    const patient = this.state.patients.find((p) => p.id === input.patientId);
    if (!patient || !patient.branches.includes(input.branch)) {
      return { ok: false, error: "Select a patient registered at this branch." };
    }
    const doctor = demoDoctors.find((d) => d.name === input.doctor && d.branch === input.branch);
    if (!doctor) return { ok: false, error: "Select a doctor assigned to this branch." };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) ||
      !Number.isFinite(Date.parse(`${input.date}T00:00:00Z`)) ||
      new Date(`${input.date}T00:00:00Z`).toISOString().slice(0, 10) !== input.date) {
      return { ok: false, error: "Enter a valid prescription date." };
    }
    if (!input.medicines.length || input.medicines.some((m) =>
      !m.name.trim() || !m.dosage.trim() || !m.frequency.trim() || !m.duration.trim())) {
      return { ok: false, error: "Add at least one medicine with name, dose, frequency, and duration." };
    }
    const nextId = Math.max(0, ...this.state.prescriptions.map((rx) => Number(rx.id.replace("RX-", "")) || 0)) + 1;
    const rx: PrescriptionRecord = {
      ...input,
      id: `RX-${String(nextId).padStart(3, "0")}`,
      patientName: patient.name,
      regNumber: patient.id,
      medicines: input.medicines.map((m) => ({
        name: m.name.trim(), dosage: m.dosage.trim(), frequency: m.frequency.trim(),
        duration: m.duration.trim(), instructions: m.instructions.trim(),
      })),
      notes: input.notes?.trim(),
    };
    this.state.prescriptions.unshift(rx);
    this.notify();
    return { ok: true, prescription: rx };
  }

  // --- PDF Modules: Dental Services & Expenses ---
  public createServiceCategory(input: Omit<ServiceCategoryRecord, "id">): {
    ok: boolean;
    category?: ServiceCategoryRecord;
    error?: string;
  } {
    if (!input.name.trim() || !input.code.trim() || !isPaisa(input.amount))
      return { ok: false, error: "Enter a service name, code and a valid price." };
    if (this.state.serviceCategories.some(s => s.code.toLowerCase() === input.code.trim().toLowerCase()))
      return { ok: false, error: "This service code already exists." };
    const cat: ServiceCategoryRecord = {
      id: `SC-${crypto.randomUUID()}`,
      ...input, name: input.name.trim(), code: input.code.trim(),
    };
    this.state.serviceCategories.push(cat);
    this.notify();
    return { ok: true, category: cat };
  }

  public setBranchPrice(branch: string, serviceId: string, amount: number): { ok: boolean; error?: string } {
    if (!clinicBranches.some(b => b.id === branch) || !this.state.serviceCategories.some(s => s.id === serviceId) || !isPaisa(amount))
      return { ok: false, error: "Select a valid branch, service and price with at most two decimal places." };
    this.state.branchPrices = this.state.branchPrices.filter(p => p.branch !== branch || p.serviceId !== serviceId);
    this.state.branchPrices.push({ branch, serviceId, amount });
    this.notify();
    return { ok: true };
  }

  public createExpense(input: Omit<ExpenseRecord, "id">): {
    ok: boolean;
    expense?: ExpenseRecord;
  } {
    const exp: ExpenseRecord = {
      id: `EXP-${Date.now()}`,
      ...input,
    };
    this.state.expenses.unshift(exp);
    this.notify();
    return { ok: true, expense: exp };
  }

  public togglePermission(
    id: string,
    field: "canView" | "canAdd" | "canUpdate" | "canRemove",
  ): { ok: boolean } {
    const perm = this.state.permissions.find((p) => p.id === id);
    if (perm) {
      perm[field] = !perm[field];
      this.notify();
    }
    return { ok: true };
  }

  // --- PDF Modules: Patients Services Billing (Page 10) ---
  public createInvoiceBill(input: CreateInvoiceInput): BillingResult {
    const fail = (error: string): BillingResult => ({ ok: false, error });
    if (!input.requestId.trim()) return fail("An invoice request reference is required.");
    const fingerprint = JSON.stringify(input);
    const previous = this.invoiceRequests.get(input.requestId);
    if (previous) return previous.fingerprint === fingerprint
      ? { ok: true, invoice: this.state.invoices.find(i => i.id === previous.invoiceId) }
      : fail("This invoice request was already used with different details.");
    const patient = this.getPatientById(input.patientId);
    if (!clinicBranches.some(b => b.id === input.branch) || !patient?.branches.includes(input.branch))
      return fail("Select a patient registered at the invoice branch.");
    if (!validDateOnly(input.date) || input.date > demoDay) return fail("Choose a valid invoice date on or before the sample day.");
    if (!input.lines.length || input.lines.length > 50) return fail("Add between 1 and 50 service lines.");
    const lines: InvoiceLine[] = [];
    for (const line of input.lines) {
      const service = this.state.serviceCategories.find(s => s.id === line.serviceId);
      const price = this.state.branchPrices.find(p => p.branch === input.branch && p.serviceId === line.serviceId);
      if (!service || !price) return fail("Every service needs a standard price in this branch.");
      if (price.amount !== line.expectedUnitPrice) return fail("A branch price changed. Review the latest prices before saving.");
      if (!Number.isSafeInteger(line.quantity) || line.quantity < 1 || line.quantity > 100) return fail("Quantity must be a whole number from 1 to 100.");
      if (!isPaisa(price.amount * line.quantity)) return fail("A line total exceeds the supported amount.");
      lines.push({ serviceId: service.id, code: service.code, description: service.name, quantity: line.quantity, unitPrice: price.amount, total: price.amount * line.quantity });
    }
    const subtotal = lines.reduce((sum, line) => sum + line.total, 0);
    if (!isPaisa(subtotal) || !isPaisa(input.discount) || input.discount > subtotal) return fail("Discount must be between zero and the subtotal.");
    if (input.discount > 0 && !input.discountReason.trim()) return fail("Explain the discount.");
    const netTotal = subtotal - input.discount;
    if (!isPaisa(input.paidAmount) || input.paidAmount > netTotal) return fail("Payment must be between zero and the invoice total.");
    if (!paymentMethods.some(m => m === input.paymentMethod)) return fail("Choose a supported payment method.");
    const nextId = Math.max(0, ...this.state.invoices.map(i => Number(i.id.replace("INV-", "")) || 0)) + 1;
    const invId = `INV-${String(nextId).padStart(3, "0")}`;
    const newInvoice: DemoInvoice = {
      id: invId,
      patient: input.patientId,
      branch: input.branch,
      service: lines.map(l => l.description).join(", "),
      date: input.date,
      lines, subtotal, discount: input.discount, discountReason: input.discountReason.trim(),
      total: netTotal,
      payments: input.paidAmount > 0 ? [
        {
          id: `${invId}-PAY-1`,
          amount: input.paidAmount,
          date: input.date,
          method: input.paymentMethod,
        }
      ] : [],
    };
    this.state.invoices.unshift(newInvoice);
    this.invoiceRequests.set(input.requestId, { fingerprint, invoiceId: invId });
    this.notify();
    return { ok: true, invoice: newInvoice };
  }
}

// Global singleton instance for the app session
export const workspaceStore = new WorkspaceStore();

