import type {
  DepartmentRecord,
  EmploymentGroupRecord,
  EmploymentTypeRecord,
  EmployeeRecord,
  RolePermissionRecord,
  FollowUpRecord,
  PrescriptionRecord,
  ServiceCategoryRecord,
  ExpenseRecord,
  InvoiceLine,
} from "@/data/contracts/workspace";

export type RoleId =
  "super" | "assistant" | "branch" | "reception" | "doctor" | "cashier";
export type WorkspaceSection =
  | "overview"
  | "patients"
  | "appointments"
  | "billing"
  | "reports"
  | "settings"
  | "org-units"
  | "system-security"
  | "user-management"
  | "followups"
  | "prescriptions"
  | "services-mgmt"
  | "expenses";
export type AppointmentStatus =
  "Confirmed" | "Checked in" | "In treatment" | "Completed" | "Requested";

export const demoDay = "2026-09-26";
export const clinicBranches = [
  { id: "B1", name: "Ale Dental Clinic - Butwal Hospital Line", district: "Rupandehi" },
  { id: "B2", name: "Bhupu Sainik Dental Pvt. Ltd. - Butwal Hospital Line", district: "Rupandehi" },
  { id: "B3", name: "Ale Dental Clinic - Tansen", district: "Palpa" },
  { id: "B4", name: "Bhupu Sainik Dental Pvt. Ltd. - Tansen", district: "Palpa" },
  { id: "B5", name: "ECHS & CEREC Dental Wing", district: "Rupandehi" },
];

export const demoRoles: Record<
  RoleId,
  {
    name: string;
    title: string;
    central: boolean;
    branch: string;
    description: string;
    qualifications?: string;
    nmcNo?: string;
    sections: WorkspaceSection[];
  }
> = {
  super: {
    name: "Aarav · Demo",
    title: "Super Admin",
    central: true,
    branch: "all",
    description: "Full view across every branch & clinic operations",
    sections: [
      "overview",
      "patients",
      "appointments",
      "billing",
      "reports",
      "settings",
      "org-units",
      "system-security",
      "user-management",
      "followups",
      "prescriptions",
      "services-mgmt",
      "expenses",
    ],
  },
  assistant: {
    name: "Mira · Demo",
    title: "Admin Assistant",
    central: true,
    branch: "all",
    description: "Central access, separate identity",
    sections: [
      "overview",
      "patients",
      "appointments",
      "billing",
      "reports",
      "settings",
      "org-units",
      "system-security",
      "user-management",
      "followups",
      "prescriptions",
      "services-mgmt",
      "expenses",
    ],
  },
  branch: {
    name: "Nisha · Demo",
    title: "Branch Admin",
    central: false,
    branch: "B1",
    description: "Daily operations in Butwal",
    sections: [
      "overview",
      "patients",
      "appointments",
      "billing",
      "reports",
      "settings",
      "org-units",
      "user-management",
      "followups",
      "prescriptions",
      "services-mgmt",
      "expenses",
    ],
  },
  reception: {
    name: "Suman · Demo",
    title: "Receptionist",
    central: false,
    branch: "B1",
    description: "Patients, bookings, and the daily schedule",
    sections: ["overview", "patients", "appointments", "followups"],
  },
  doctor: {
    name: "Dr. Saandeep Aaryal · Demo",
    title: "Senior Consultant",
    central: false,
    branch: "B1",
    description: "Branch patients, doctor dashboard, and your clinical schedule",
    qualifications: "Consultant Orthodontist BDS (BPKIHS) MDS (MOE) NMC No. 66555532",
    nmcNo: "66555532",
    sections: ["overview", "patients", "appointments", "prescriptions"],
  },
  cashier: {
    name: "Bina · Demo",
    title: "Cashier",
    central: false,
    branch: "B1",
    description: "Invoices, collections, expenses, and balances",
    sections: ["overview", "patients", "billing", "reports", "expenses"],
  },
};

export interface DemoPatient {
  id: string;
  name: string;
  age: number;
  phone: string;
  branches: string[];
  lastVisit: string;
}
export interface DemoAppointment {
  id: string;
  patient: string;
  branch: string;
  doctor: string;
  date: string;
  time: string;
  service: string;
  status: AppointmentStatus;
}
export interface DemoInvoice {
  id: string;
  patient: string;
  branch: string;
  service: string;
  date: string;
  total: number;
  subtotal?: number;
  discount?: number;
  discountReason?: string;
  lines?: InvoiceLine[];
  payments: { id?: string; amount: number; date: string; method: string }[];
}

export const demoPatients: DemoPatient[] = [
  {
    id: "ADBBM8Y3T3ZF",
    name: "Tej Prasad Khanal",
    age: 42,
    phone: "9867365177",
    branches: ["B2"],
    lastVisit: "2026-10-24",
  },
  {
    id: "ADBB0AYBA78R",
    name: "Barsha Bohora",
    age: 26,
    phone: "97463667488",
    branches: ["B2"],
    lastVisit: "2026-10-24",
  },
  {
    id: "ADBBWETT7J2U",
    name: "Rolisha Rana",
    age: 31,
    phone: "9847043434",
    branches: ["B2"],
    lastVisit: "2026-10-23",
  },
  {
    id: "ADBB3MKX4KPZ",
    name: "Shiristi Pun",
    age: 23,
    phone: "9821036783",
    branches: ["B2"],
    lastVisit: "2026-10-23",
  },
  {
    id: "ADBBRB6992U6",
    name: "Bishnu Maya Pandey",
    age: 48,
    phone: "9845016007",
    branches: ["B2"],
    lastVisit: "2026-10-22",
  },
  {
    id: "ADBBV1794QAW",
    name: "Sujata Subedi",
    age: 29,
    phone: "9766289965",
    branches: ["B2"],
    lastVisit: "2026-10-22",
  },
  {
    id: "ADBB9OIS502E",
    name: "Laxmi Sharma",
    age: 38,
    phone: "9847099395",
    branches: ["B2"],
    lastVisit: "2026-10-21",
  },
  {
    id: "BSBP0021",
    name: "Prem Bahadur Rana",
    age: 55,
    phone: "9865494794",
    branches: ["B2", "B3"],
    lastVisit: "2026-10-20",
  },
  {
    id: "BSBP0045",
    name: "Krishna Maya Thapa",
    age: 50,
    phone: "9857063223",
    branches: ["B2"],
    lastVisit: "2026-10-19",
  },
  {
    id: "HODJ001",
    name: "Keshav Prasad Aryal",
    age: 45,
    phone: "9847011228",
    branches: ["B1"],
    lastVisit: "2026-10-18",
  },
  {
    id: "ALE-00101",
    name: "Anisha Karki",
    age: 28,
    phone: "9847019283",
    branches: ["B1", "B2"],
    lastVisit: demoDay,
  },
  {
    id: "ALE-00102",
    name: "Bikash Thapa",
    age: 34,
    phone: "9867112233",
    branches: ["B1"],
    lastVisit: demoDay,
  },
  {
    id: "ALE-00103",
    name: "Sujata Gurung",
    age: 42,
    phone: "9811223344",
    branches: ["B2"],
    lastVisit: demoDay,
  },
  {
    id: "ALE-00104",
    name: "Rohan Shrestha",
    age: 19,
    phone: "9840112233",
    branches: ["B1"],
    lastVisit: demoDay,
  },
  {
    id: "ALE-00105",
    name: "Pratima Rana",
    age: 37,
    phone: "9857022334",
    branches: ["B3"],
    lastVisit: demoDay,
  },
  {
    id: "ALE-00106",
    name: "Sagar Adhikari",
    age: 51,
    phone: "9847033445",
    branches: ["B4"],
    lastVisit: demoDay,
  },
  {
    id: "ALE-00107",
    name: "Meena Poudel",
    age: 26,
    phone: "9867044556",
    branches: ["B5"],
    lastVisit: demoDay,
  },
  {
    id: "ALE-00108",
    name: "Arjun Bista",
    age: 31,
    phone: "9847055667",
    branches: ["B1"],
    lastVisit: demoDay,
  },
];

export const demoDoctors = [
  {
    id: "D1",
    name: "Dr. Manoj Ale",
    branch: "B1",
    specialty: "Consultant Dental Surgeon & Branch Head",
    qualifications: "BDS (BPKIHS) NMC No. 31245678",
    nmcNo: "31245678",
  },
  {
    id: "D2",
    name: "Dr. Birat Thapa",
    branch: "B2",
    specialty: "Oral & Maxillofacial Surgeon",
    qualifications: "BDS MDS NMC No. 43219800",
    nmcNo: "43219800",
  },
  {
    id: "D3",
    name: "Dr. Santosh Kandel",
    branch: "B2",
    specialty: "Prosthodontist & Implantologist",
    qualifications: "BDS MDS NMC No. 55667788",
    nmcNo: "55667788",
  },
  {
    id: "D4",
    name: "Dr. Pravina Kunwar Magar",
    branch: "B2",
    specialty: "Senior Dental Surgeon",
    qualifications: "BDS NMC No. 66778899",
    nmcNo: "66778899",
  },
  {
    id: "D5",
    name: "Dr. Priya Ale",
    branch: "B1",
    specialty: "General Dental Surgeon",
    qualifications: "BDS (TU) NMC No. 54231890",
    nmcNo: "54231890",
  },
  {
    id: "D6",
    name: "Dr. Gyanendra Jha",
    branch: "B2",
    specialty: "Consultant Orthodontist",
    qualifications: "BDS MDS NMC No. 66555532",
    nmcNo: "66555532",
  },
  {
    id: "D7",
    name: "Dr. Barsa Thapa",
    branch: "B2",
    specialty: "Periodontist & Implantologist",
    qualifications: "BDS MDS NMC No. 88992211",
    nmcNo: "88992211",
  },
  {
    id: "D8",
    name: "Dr. Sudha Kumari Ale",
    branch: "B2",
    specialty: "Dental Surgeon & Aesthetic Specialist",
    qualifications: "BDS NMC No. 44556677",
    nmcNo: "44556677",
  },
  {
    id: "D9",
    name: "Dr. Nashib Pandey",
    branch: "B2",
    specialty: "Conservative Dentist & Endodontist",
    qualifications: "BDS MDS NMC No. 33445566",
    nmcNo: "33445566",
  },
  {
    id: "D10",
    name: "Dr. Manju Gubhaju",
    branch: "B2",
    specialty: "Pedodontist (Child Dental Specialist)",
    qualifications: "BDS MDS NMC No. 22334455",
    nmcNo: "22334455",
  },
  {
    id: "D11",
    name: "Dr. Suchana Adhikari",
    branch: "B2",
    specialty: "Consultant Dental Surgeon",
    qualifications: "BDS NMC No. 11223344",
    nmcNo: "11223344",
  },
  {
    id: "D12",
    name: "Dr. Bishnu Poudel",
    branch: "B3",
    specialty: "Dental Surgeon",
    qualifications: "BDS NMC No. 99887766",
    nmcNo: "99887766",
  },
  {
    id: "D13",
    name: "Dr. Neelam Thapa",
    branch: "B2",
    specialty: "Dental Surgeon",
    qualifications: "BDS NMC No. 88776655",
    nmcNo: "88776655",
  },
  {
    id: "D14",
    name: "Dr. Binek Neupane",
    branch: "B4",
    specialty: "Consultant Dental Surgeon",
    qualifications: "BDS (KU) NMC No. 33221100",
    nmcNo: "33221100",
  },
  {
    id: "D15",
    name: "Dr. Raju Shrestha",
    branch: "B2",
    specialty: "Oral Surgeon",
    qualifications: "BDS MDS NMC No. 77665511",
    nmcNo: "77665511",
  },
  {
    id: "D16",
    name: "Dr. Sunil Ale",
    branch: "B1",
    specialty: "Conservative Dentist & Endodontist",
    qualifications: "BDS MDS NMC No. 77665544",
    nmcNo: "77665544",
  },
];

export const demoAppointments: DemoAppointment[] = [
  {
    id: "APT-001",
    patient: "ALE-00101",
    branch: "B1",
    doctor: "D1",
    date: demoDay,
    time: "09:00",
    service: "Root canal · follow-up",
    status: "Completed",
  },
  {
    id: "APT-002",
    patient: "ALE-00102",
    branch: "B1",
    doctor: "D1",
    date: demoDay,
    time: "09:30",
    service: "Scaling & polishing",
    status: "Completed",
  },
  {
    id: "APT-003",
    patient: "ALE-00103",
    branch: "B2",
    doctor: "D4",
    date: demoDay,
    time: "10:00",
    service: "Dental consultation",
    status: "In treatment",
  },
  {
    id: "APT-004",
    patient: "ALE-00104",
    branch: "B1",
    doctor: "D2",
    date: demoDay,
    time: "10:30",
    service: "Orthodontic review",
    status: "Checked in",
  },
  {
    id: "APT-005",
    patient: "ALE-00105",
    branch: "B3",
    doctor: "D7",
    date: demoDay,
    time: "11:00",
    service: "Root canal treatment",
    status: "Confirmed",
  },
  {
    id: "APT-006",
    patient: "ALE-00106",
    branch: "B4",
    doctor: "D8",
    date: demoDay,
    time: "11:30",
    service: "Crown consultation",
    status: "Confirmed",
  },
  {
    id: "APT-007",
    patient: "ALE-00107",
    branch: "B5",
    doctor: "D9",
    date: demoDay,
    time: "12:00",
    service: "Scaling & polishing",
    status: "Confirmed",
  },
  {
    id: "APT-008",
    patient: "ALE-00108",
    branch: "B1",
    doctor: "D1",
    date: demoDay,
    time: "12:30",
    service: "Dental consultation",
    status: "Requested",
  },
];

// All monetary amounts below are integer paisa (NPR 1 = 100 paisa).
export const demoInvoices: DemoInvoice[] = [
  {
    id: "INV-001",
    patient: "ALE-00101",
    branch: "B1",
    service: "Root canal treatment",
    date: demoDay,
    total: 1000000,
    payments: [{ amount: 400000, date: demoDay, method: "Cash" }],
  },
  {
    id: "INV-002",
    patient: "ALE-00102",
    branch: "B1",
    service: "Scaling & polishing",
    date: demoDay,
    total: 250000,
    payments: [{ amount: 250000, date: demoDay, method: "QR payment" }],
  },
  {
    id: "INV-003",
    patient: "ALE-00103",
    branch: "B2",
    service: "Dental consultation",
    date: demoDay,
    total: 80000,
    payments: [{ amount: 80000, date: demoDay, method: "Cash" }],
  },
  {
    id: "INV-004",
    patient: "ALE-00106",
    branch: "B4",
    service: "Crown treatment plan",
    date: "2026-09-22",
    total: 1200000,
    payments: [
      { amount: 200000, date: "2026-09-23", method: "Bank transfer" },
      { amount: 300000, date: demoDay, method: "Bank transfer" },
    ],
  },
  {
    id: "INV-005",
    patient: "ALE-00105",
    branch: "B3",
    service: "Root canal treatment",
    date: "2026-09-24",
    total: 900000,
    payments: [
      { amount: 100000, date: "2026-09-24", method: "Cash" },
      { amount: 200000, date: demoDay, method: "Cash" },
    ],
  },
  {
    id: "INV-006",
    patient: "ALE-00107",
    branch: "B5",
    service: "Scaling & polishing",
    date: demoDay,
    total: 200000,
    payments: [],
  },
];

export const initialDepartments: DepartmentRecord[] = [
  { id: "DEP-1", name: "Ale Dental Clinic", branch: "B1", code: "ADC" },
  { id: "DEP-2", name: "Bhupusainik Dental Pvt. Ltd.", branch: "B2", code: "BSD" },
  { id: "DEP-3", name: "ECHS & CEREC", branch: "B1", code: "ECH" },
  { id: "DEP-4", name: "Surgeon", branch: "B1", code: "C111" },
  { id: "DEP-5", name: "Orthodontics", branch: "B1", code: "C112" },
  { id: "DEP-6", name: "Conservative & Endodontics", branch: "B1", code: "C113" },
];

export const initialEmploymentGroups: EmploymentGroupRecord[] = [
  { id: "EG-1", name: "Doctor", code: "DR1111" },
  { id: "EG-2", name: "Dental Hygieneist", code: "DH111" },
  { id: "EG-3", name: "Lab Technician", code: "LT111" },
  { id: "EG-4", name: "Assistant", code: "AS111" },
  { id: "EG-5", name: "IT Head", code: "IT111" },
  { id: "EG-6", name: "Reception", code: "001" },
  { id: "EG-7", name: "Accountant", code: "002" },
];

export const initialEmploymentTypes: EmploymentTypeRecord[] = [
  { id: "ET-1", name: "Full Time", code: "FT8" },
  { id: "ET-2", name: "Part Time", code: "PT2" },
  { id: "ET-3", name: "Visiting Consultant", code: "VC1" },
];

export const initialEmployees: EmployeeRecord[] = [
  {
    id: "EMP-1",
    firstName: "Saandeep",
    lastName: "Aaryal",
    email: "saandeep.aaryal@aledental.com",
    phone: "9851194858",
    designation: "Senior Consultant Orthodontist",
    branch: "B1",
    role: "Doctor",
    nmcNo: "66555532",
  },
  {
    id: "EMP-2",
    firstName: "Priya",
    lastName: "Ale",
    email: "priya.ale@aledental.com",
    phone: "9847553296",
    designation: "Dental Surgeon",
    branch: "B1",
    role: "Doctor",
    nmcNo: "54231890",
  },
  {
    id: "EMP-3",
    firstName: "Birat",
    lastName: "Thapa",
    email: "birat.thapa@aledental.com",
    phone: "9847553934",
    designation: "Oral Surgeon",
    branch: "B1",
    role: "Doctor",
    nmcNo: "43219800",
  },
  {
    id: "EMP-4",
    firstName: "Barsa",
    lastName: "Thapa",
    email: "barsa.thapa@aledental.com",
    phone: "9846736819",
    designation: "Periodontist",
    branch: "B2",
    role: "Doctor",
    nmcNo: "88992211",
  },
  {
    id: "EMP-5",
    firstName: "Sunil",
    lastName: "Ale",
    email: "sunil.ale@aledental.com",
    phone: "9813724512",
    designation: "Endodontist",
    branch: "B1",
    role: "Doctor",
    nmcNo: "77665544",
  },
  {
    id: "EMP-6",
    firstName: "Binek",
    lastName: "Neupane",
    email: "binek.neupane@aledental.com",
    phone: "9826408920",
    designation: "Consultant Dentist",
    branch: "B2",
    role: "Doctor",
    nmcNo: "33221100",
  },
  {
    id: "EMP-7",
    firstName: "Amit",
    lastName: "Kurmi",
    email: "amit.kurmi@aledental.com",
    phone: "9812919221",
    designation: "IT Head",
    branch: "B1",
    role: "IT Head",
  },
  {
    id: "EMP-8",
    firstName: "Bipana",
    lastName: "Reshmi",
    email: "bipana.reshmi@aledental.com",
    phone: "9867173918",
    designation: "Assistant",
    branch: "B2",
    role: "Assistant",
  },
  {
    id: "EMP-9",
    firstName: "Dhan Maya",
    lastName: "Uhai",
    email: "dhanmaya.uhai@aledental.com",
    phone: "9867000001",
    designation: "Assistant",
    branch: "B2",
    role: "Assistant",
  },
  {
    id: "EMP-10",
    firstName: "Hema",
    lastName: "Thapa",
    email: "hema.thapa@aledental.com",
    phone: "9867000002",
    designation: "Assistant",
    branch: "B2",
    role: "Assistant",
  },
  {
    id: "EMP-11",
    firstName: "Ivani",
    lastName: "Thapa Magar",
    email: "ivani.thapa@aledental.com",
    phone: "9827496014",
    designation: "Dental Hygieneist",
    branch: "B5",
    role: "Dental Hygieneist",
  },
  {
    id: "EMP-12",
    firstName: "Jai Prakash",
    lastName: "Sunar",
    email: "jaiprakash.sunar@aledental.com",
    phone: "9867196695",
    designation: "Assistant",
    branch: "B1",
    role: "Assistant",
  },
  {
    id: "EMP-13",
    firstName: "Jharna",
    lastName: "Rana",
    email: "jharna.rana@aledental.com",
    phone: "9749379920",
    designation: "Assistant",
    branch: "B2",
    role: "Assistant",
  },
  {
    id: "EMP-14",
    firstName: "Kanchan",
    lastName: "Tamang",
    email: "kanchan.tamang@aledental.com",
    phone: "9701219397",
    designation: "Assistant",
    branch: "B2",
    role: "Assistant",
  },
  {
    id: "EMP-15",
    firstName: "Mina",
    lastName: "Saru",
    email: "mina.saru@aledental.com",
    phone: "9847034653",
    designation: "Assistant",
    branch: "B5",
    role: "Assistant",
  },
  {
    id: "EMP-16",
    firstName: "Pooja",
    lastName: "Thapa",
    email: "pooja.thapa@aledental.com",
    phone: "9867000003",
    designation: "Assistant",
    branch: "B2",
    role: "Assistant",
  },
  {
    id: "EMP-17",
    firstName: "Prisa",
    lastName: "Lamichhane",
    email: "prisa.lamichhane@aledental.com",
    phone: "9766293089",
    designation: "Lab Technician",
    branch: "B1",
    role: "Lab Technician",
  },
  {
    id: "EMP-18",
    firstName: "Samana",
    lastName: "Saru",
    email: "samana.saru@aledental.com",
    phone: "9743471874",
    designation: "Assistant",
    branch: "B2",
    role: "Assistant",
  },
  {
    id: "EMP-19",
    firstName: "Sapana",
    lastName: "Saru",
    email: "sapana.saru@aledental.com",
    phone: "9765501193",
    designation: "Assistant",
    branch: "B2",
    role: "Assistant",
  },
  {
    id: "EMP-20",
    firstName: "Shyarona",
    lastName: "Salami Thapa",
    email: "shyarona.salami@aledental.com",
    phone: "9766319532",
    designation: "Assistant",
    branch: "B5",
    role: "Assistant",
  },
  {
    id: "EMP-21",
    firstName: "Sita",
    lastName: "Gurung",
    email: "sita.gurung@aledental.com",
    phone: "9821509034",
    designation: "Dental Hygieneist",
    branch: "B1",
    role: "Dental Hygieneist",
  },
  {
    id: "EMP-22",
    firstName: "Soniya",
    lastName: "Gaha",
    email: "soniya.gaha@aledental.com",
    phone: "9867550022",
    designation: "Dental Hygieneist",
    branch: "B1",
    role: "Dental Hygieneist",
  },
  {
    id: "EMP-23",
    firstName: "Srijana",
    lastName: "Gaha",
    email: "srijana.gaha@aledental.com",
    phone: "9817563531",
    designation: "Lab Technician",
    branch: "B1",
    role: "Lab Technician",
  },
  {
    id: "EMP-24",
    firstName: "Sunita",
    lastName: "Palunge",
    email: "sunita.palunge@aledental.com",
    phone: "9748705979",
    designation: "Assistant",
    branch: "B2",
    role: "Assistant",
  },
  {
    id: "EMP-25",
    firstName: "Swastika",
    lastName: "Chhantyal",
    email: "swastika.chhantyal@aledental.com",
    phone: "9867000004",
    designation: "Assistant",
    branch: "B1",
    role: "Assistant",
  },
];

export const initialFollowUps: FollowUpRecord[] = [
  {
    id: "FOL-001",
    patientId: "ALE-00101",
    patientName: "Anisha Karki",
    patientPhone: "98••••0101",
    regNumber: "ALE-00101",
    followUpDoctor: "Dr. Saandeep Aaryal",
    branch: "B1",
    date: "2026-10-02",
    status: "Scheduled",
    notes: "Post-RCT obturation evaluation and healing assessment.",
  },
  {
    id: "FOL-002",
    patientId: "ALE-00102",
    patientName: "Bikash Thapa",
    patientPhone: "98••••0102",
    regNumber: "ALE-00102",
    followUpDoctor: "Dr. Birat Thapa",
    branch: "B1",
    date: "2026-09-30",
    status: "Scheduled",
    notes: "Suture removal and oral hygiene check.",
  },
  {
    id: "FOL-003",
    patientId: "ALE-00104",
    patientName: "Govinda Prsd Panthi",
    patientPhone: "9847553296",
    regNumber: "HODJPW29ME",
    followUpDoctor: "Dr. Priya Ale",
    branch: "B1",
    date: "2026-10-08",
    status: "Scheduled",
    notes: "Orthodontic wire tightening and bracket review.",
  },
];

export const initialPrescriptions: PrescriptionRecord[] = [
  {
    id: "RX-001",
    patientId: "ALE-00101",
    patientName: "Anisha Karki",
    regNumber: "ALE-00101",
    doctor: "Dr. Saandeep Aaryal",
    branch: "B1",
    date: "2025-03-13T16:11:14",
    medicines: [
      {
        name: "Demo medicine A",
        dosage: "Sample dose",
        frequency: "Sample frequency",
        duration: "Sample duration",
        instructions: "Fictional UI example only",
      },
      {
        name: "Demo medicine B",
        dosage: "Sample dose",
        frequency: "Sample frequency",
        duration: "Sample duration",
        instructions: "Fictional UI example only",
      },
      {
        name: "Demo medicine C",
        dosage: "Sample dose",
        frequency: "Sample frequency",
        duration: "Sample duration",
        instructions: "Fictional UI example only",
      },
    ],
    notes: "Sample prescription layout. Not valid for dispensing.",
  },
  {
    id: "RX-002",
    patientId: "ALE-00102",
    patientName: "Bikash Thapa",
    regNumber: "ALE-00102",
    doctor: "Dr. Birat Thapa",
    branch: "B1",
    date: "2026-09-24T11:20:00",
    medicines: [
      {
        name: "Demo medicine D",
        dosage: "Sample dose",
        frequency: "Sample frequency",
        duration: "Sample duration",
        instructions: "Fictional UI example only",
      },
    ],
  },
];

export const initialServiceCategories: ServiceCategoryRecord[] = [
  { id: "SC-1", name: "Orthodontics (Braces & Aligners)", code: "t22", amount: 4500000 },
  { id: "SC-2", name: "Root Canal Therapy (RCT)", code: "RCT-02", amount: 1000000 },
  { id: "SC-3", name: "Scaling & Polishing", code: "SCL-03", amount: 250000 },
  { id: "SC-4", name: "Dental Implants", code: "IMP-04", amount: 6500000 },
  { id: "SC-5", name: "Teeth Whitening", code: "WHT-05", amount: 1500000 },
  { id: "SC-6", name: "Crowns & Bridges", code: "CRN-06", amount: 1200000 },
];

export const initialExpenses: ExpenseRecord[] = [
  {
    id: "EXP-001",
    category: "Dental Consumables",
    description: "Bioceramic sealers, composites & burs batch",
    amount: 4800000,
    branch: "B1",
    date: demoDay,
    paidBy: "Bina · Cashier",
  },
  {
    id: "EXP-002",
    category: "Dental Lab Services",
    description: "Zirconia crowns & porcelain veneer fabrication",
    amount: 7200000,
    branch: "B1",
    date: "2026-09-24",
    paidBy: "Bina · Cashier",
  },
  {
    id: "EXP-003",
    category: "Clinic Maintenance",
    description: "Autoclave routine calibration & RO filter service",
    amount: 1500000,
    branch: "B2",
    date: "2026-09-22",
    paidBy: "Tansen Branch Admin",
  },
];

export const initialPermissions: RolePermissionRecord[] = [
  { id: "P-1", role: "Doctor", module: "Company", canView: true, canAdd: false, canUpdate: false, canRemove: false },
  { id: "P-2", role: "Doctor", module: "Sister Organizations", canView: true, canAdd: false, canUpdate: false, canRemove: false },
  { id: "P-3", role: "Doctor", module: "Branches", canView: true, canAdd: false, canUpdate: false, canRemove: false },
  { id: "P-4", role: "Doctor", module: "Departments", canView: true, canAdd: false, canUpdate: false, canRemove: false },
  { id: "P-5", role: "Doctor", module: "Patients Management", canView: true, canAdd: true, canUpdate: true, canRemove: false },
  { id: "P-6", role: "Doctor", module: "Prescriptions Management", canView: true, canAdd: true, canUpdate: true, canRemove: true },
  { id: "P-7", role: "Doctor", module: "Billing Management", canView: false, canAdd: false, canUpdate: false, canRemove: false },
  { id: "P-8", role: "Admin", module: "Company", canView: true, canAdd: true, canUpdate: true, canRemove: true },
  { id: "P-9", role: "Admin", module: "Sister Organizations", canView: true, canAdd: true, canUpdate: true, canRemove: true },
  { id: "P-10", role: "Admin", module: "Branches", canView: true, canAdd: true, canUpdate: true, canRemove: true },
  { id: "P-11", role: "Admin", module: "Departments", canView: true, canAdd: true, canUpdate: true, canRemove: true },
  { id: "P-12", role: "Admin", module: "Patients Management", canView: true, canAdd: true, canUpdate: true, canRemove: true },
  { id: "P-13", role: "Admin", module: "Billing Management", canView: true, canAdd: true, canUpdate: true, canRemove: true },
  { id: "P-14", role: "Admin", module: "User Management", canView: true, canAdd: true, canUpdate: true, canRemove: true },
];

