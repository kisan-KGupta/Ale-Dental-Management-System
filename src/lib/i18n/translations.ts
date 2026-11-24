export type Language = "en" | "ne";

export interface Translations {
  // Navigation & Pages
  home: string;
  services: string;
  branches: string;
  aboutUs: string;
  contact: string;

  // Common Navigation
  dashboard: string;
  patients: string;
  appointments: string;
  calendar: string;
  doctors: string;
  visits: string;
  lab: string;
  billing: string;
  reports: string;
  staff: string;
  settings: string;
  signOut: string;
  notifications: string;

  // Header & Brand
  clinicName: string;
  tagline: string;
  allBranches: string;
  savedRecords: string;

  // Common Actions
  search: string;
  searchPlaceholder: string;
  register: string;
  save: string;
  cancel: string;
  open: string;
  edit: string;
  delete: string;
  print: string;
  confirm: string;
  viewDetails: string;
  back: string;
  refresh: string;
  export: string;
  importData: string;

  // Patient Module
  newPatient: string;
  existingPatient: string;
  registerNewPatient: string;
  patientDirectory: string;
  fullName: string;
  age: string;
  gender: string;
  male: string;
  female: string;
  other: string;
  phone: string;
  address: string;
  medicalAlerts: string;
  primaryBranch: string;
  patientId: string;
  patientProfile: string;

  // Clinical & Doctor
  doctorWorkspace: string;
  chairsideConsultation: string;
  startVisit: string;
  completeVisit: string;
  clinicalNotes: string;
  treatmentPlan: string;
  prescriptions: string;
  chiefComplaint: string;
  clinicalFindings: string;
  diagnosis: string;
  advice: string;
  consultAndPrescribe: string;

  // Laboratory
  limsWorkflow: string;
  orderReceived: string;
  sampleCollection: string;
  resultEntry: string;
  verification: string;
  releasedReports: string;
  testsAndPanels: string;
  newLabOrder: string;
  recordCollection: string;
  verifyResults: string;
  releaseReport: string;

  // Billing & Finance
  billingCounter: string;
  invoicesRegister: string;
  patientStatement: string;
  dayCloseSummary: string;
  issueTaxInvoice: string;
  totalAmount: string;
  paidAmount: string;
  dueBalance: string;
  paymentMethod: string;
  cash: string;
  fonepayQr: string;
  posCard: string;
  bankTransfer: string;
  creditDue: string;

  // Public Website
  heroTitle: string;
  heroSubtitle: string;
  onlineAppointment: string;
  staffPortal: string;
  exploreCare: string;
  ourServices: string;
  ourDoctors: string;
  branchLocations: string;
  certifiedDentists: string;
  experienceTrust: string;
}

export const translations: Record<Language, Translations> = {
  en: {
    home: "Home",
    services: "Our services",
    branches: "Our branches",
    aboutUs: "About us",
    contact: "Contact",

    dashboard: "Dashboard",
    patients: "Patients",
    appointments: "Appointments",
    calendar: "Calendar",
    doctors: "Doctors",
    visits: "Visits",
    lab: "Laboratory",
    billing: "Billing & POS",
    reports: "Reports",
    staff: "Staff",
    settings: "Settings",
    signOut: "Sign out",
    notifications: "Notifications",

    clinicName: "Ale Dental",
    tagline: "Care for Your Smile",
    allBranches: "All authorised branches",
    savedRecords: "Saved records",

    search: "Search",
    searchPlaceholder: "Search by name, phone, or ID…",
    register: "Register",
    save: "Save",
    cancel: "Cancel",
    open: "Open",
    edit: "Edit",
    delete: "Delete",
    print: "Print",
    confirm: "Confirm",
    viewDetails: "View Details",
    back: "Back",
    refresh: "Refresh",
    export: "Export",
    importData: "Import Data",

    newPatient: "New Patient Registration",
    existingPatient: "Existing Patient Search",
    registerNewPatient: "Register New Patient",
    patientDirectory: "Patient Directory",
    fullName: "Full Name",
    age: "Age",
    gender: "Gender",
    male: "Male",
    female: "Female",
    other: "Other",
    phone: "Phone Number",
    address: "Address",
    medicalAlerts: "Medical Alerts",
    primaryBranch: "Primary Branch",
    patientId: "Patient ID",
    patientProfile: "Patient Profile",

    doctorWorkspace: "Doctor Workspace",
    chairsideConsultation: "Chairside Consultation",
    startVisit: "Start Visit",
    completeVisit: "Complete Visit",
    clinicalNotes: "Clinical Notes (SOAP)",
    treatmentPlan: "Treatment Plan",
    prescriptions: "Prescriptions (Rx)",
    chiefComplaint: "Chief Complaint",
    clinicalFindings: "Clinical Findings",
    diagnosis: "Diagnosis",
    advice: "Clinical Advice",
    consultAndPrescribe: "Consult & Prescribe",

    limsWorkflow: "LIMS Lab Workflow",
    orderReceived: "Lab Orders",
    sampleCollection: "Sample Collection",
    resultEntry: "Result Entry",
    verification: "Verification",
    releasedReports: "Released Reports",
    testsAndPanels: "Tests & Panels",
    newLabOrder: "Create Lab Order",
    recordCollection: "Record Sample Collection",
    verifyResults: "Verify Results",
    releaseReport: "Release Official Report",

    billingCounter: "Billing Counter (POS)",
    invoicesRegister: "Invoices Register & Ledger",
    patientStatement: "Patient Account Statement",
    dayCloseSummary: "Cashier Day-Close Summary",
    issueTaxInvoice: "Issue & Print Tax Invoice",
    totalAmount: "Total Amount",
    paidAmount: "Paid Amount",
    dueBalance: "Remaining Due",
    paymentMethod: "Payment Method",
    cash: "Cash",
    fonepayQr: "Fonepay / QR",
    posCard: "POS Card",
    bankTransfer: "Bank Transfer",
    creditDue: "Credit / Udharo",

    heroTitle: "Take the best quality dental care.",
    heroSubtitle: "From simple consultations to advanced orthodontics, CAD/CAM crowns, and surgical dental care across Nepal.",
    onlineAppointment: "Online Appointment",
    staffPortal: "Staff & Doctor Portal",
    exploreCare: "Explore Services",
    ourServices: "Comprehensive Dental Services",
    ourDoctors: "Certified Dentists & Specialists",
    branchLocations: "Our Clinic Branches",
    certifiedDentists: "Certified Dental Surgeons",
    experienceTrust: "Excellence, clinical precision, and gentle dental care.",
  },

  ne: {
    home: "गृहपृष्ठ",
    services: "हाम्रा सेवाहरू",
    branches: "हाम्रा शाखाहरू",
    aboutUs: "हाम्रो बारेमा",
    contact: "सम्पर्क",

    dashboard: "ड्यासबोर्ड",
    patients: "बिरामीहरू",
    appointments: "अपोइन्टमेन्टहरू",
    calendar: "पात्रो / क्यालेन्डर",
    doctors: "चिकित्सकहरू",
    visits: "बिरामी भेटघाट",
    lab: "प्रयोगशाला (Lab)",
    billing: "बिलिङ तथा काउन्टर",
    reports: "प्रतिवेदनहरू",
    staff: "कर्मचारीहरू",
    settings: "सेटिङहरू",
    signOut: "लग-आउट",
    notifications: "सूचनाहरू",

    clinicName: "आले डेण्टल",
    tagline: "तपाईंको मुस्कानको विशेष हेरचाह",
    allBranches: "सबै अधिकृत शाखाहरू",
    savedRecords: "प्रणालीमा सुरक्षित अभिलेख",

    search: "खोज्नुहोस्",
    searchPlaceholder: "नाम, फोन वा बिरामी नम्बरबाट खोज्नुहोस्…",
    register: "दर्ता गर्नुहोस्",
    save: "सुरक्षित गर्नुहोस्",
    cancel: "रद्द गर्नुहोस्",
    open: "खोल्नुहोस्",
    edit: "सम्पादन",
    delete: "हटाउनुहोस्",
    print: "प्रिन्ट",
    confirm: "पुष्टि गर्नुहोस्",
    viewDetails: "विवरण हेर्नुहोस्",
    back: "पछाडि",
    refresh: "ताजा गर्नुहोस्",
    export: "निर्यात (Export)",
    importData: "डेटा आयात (Import)",

    newPatient: "नयाँ बिरामी दर्ता",
    existingPatient: "दर्ता भइसकेका बिरामी",
    registerNewPatient: "नयाँ बिरामी दर्ता फारम",
    patientDirectory: "बिरामी निर्देशिका",
    fullName: "पूरा नाम",
    age: "उमेर",
    gender: "लिङ्ग",
    male: "पुरुष",
    female: "महिला",
    other: "अन्य",
    phone: "सम्पर्क फोन नम्बर",
    address: "ठेगाना",
    medicalAlerts: "स्वास्थ्य सम्बन्धी पूर्व चेतावनी",
    primaryBranch: "प्रमुख शाखा",
    patientId: "बिरामी परिचय नम्बर",
    patientProfile: "बिरामीको विस्तृत प्रोफाइल",

    doctorWorkspace: "चिकित्सक कार्यकक्ष",
    chairsideConsultation: "चेयरसाइड परामर्श",
    startVisit: "परामर्श सुरु गर्नुहोस्",
    completeVisit: "परामर्श सम्पन्न",
    clinicalNotes: "क्लिनिकल परीक्षण टिपोट",
    treatmentPlan: "उपचार योजना",
    prescriptions: "औषधि प्रेस्क्रिप्सन (Rx)",
    chiefComplaint: "प्रमुख समस्या",
    clinicalFindings: "क्लिनिकल परीक्षण नतिजा",
    diagnosis: "रोग पहिचान (Diagnosis)",
    advice: "चिकित्सकीय सल्लाह",
    consultAndPrescribe: "परामर्श र औषधि सिफारिस",

    limsWorkflow: "प्रयोगशाला कार्यप्रणाली",
    orderReceived: "ल्याब अर्डरहरू",
    sampleCollection: "नमुना संकलन (Sample)",
    resultEntry: "नतिजा प्रविष्टि",
    verification: "परीक्षण प्रमाणीकरण",
    releasedReports: "जारी रिपोर्टहरू",
    testsAndPanels: "परीक्षण तथा प्यानलहरू",
    newLabOrder: "नयाँ ल्याब अर्डर",
    recordCollection: "नमुना संकलन अभिलेख",
    verifyResults: "नतिजा प्रमाणीकरण",
    releaseReport: "आधिकारिक रिपोर्ट जारी",

    billingCounter: "बिलिङ काउन्टर (POS)",
    invoicesRegister: "बिल तथा लेजर दर्ता",
    patientStatement: "बिरामी खाता विवरण",
    dayCloseSummary: "दैनिक नगद संकलन सारांश",
    issueTaxInvoice: "कर बीजक जारी र प्रिन्ट",
    totalAmount: "कुल रकम",
    paidAmount: "प्राप्त भुक्तानी",
    dueBalance: "बाँकी बक्यौता",
    paymentMethod: "भुक्तानी माध्यम",
    cash: "नगद (Cash)",
    fonepayQr: "फोनपे / QR भुक्तानी",
    posCard: "POS कार्ड",
    bankTransfer: "बैंक दाखिला",
    creditDue: "उधारो / बाँकी",

    heroTitle: "उत्कृष्ट तथा भरपर्दो दन्त सेवा।",
    heroSubtitle: "साधारण परामर्शदेखि अत्याधुनिक अर्थोडोन्टिक्स, CAD/CAM जर्कोनिया क्याप र विशेषज्ञ दन्त शल्यक्रिया।",
    onlineAppointment: "अनलाइन अपोइन्टमेन्ट",
    staffPortal: "कर्मचारी तथा डाक्टर पोर्टल",
    exploreCare: "सेवाहरू हेर्नुहोस्",
    ourServices: "हाम्रा विशिष्ट दन्त सेवाहरू",
    ourDoctors: "प्रमाणित दन्त चिकित्सकहरू",
    branchLocations: "हाम्रा क्लिनिक शाखाहरू",
    certifiedDentists: "अनुभवी दन्त शल्यचिकित्सकहरू",
    experienceTrust: "विज्ञता, प्रविधि र सुरक्षित तथा कोमल दन्त उपचार।",
  },
};
