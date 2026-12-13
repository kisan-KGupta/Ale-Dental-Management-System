export type Locale = "en" | "ne";

export const STRINGS: Record<
  Locale,
  {
    clinicName: string;
    tagline: string;
    patientSignIn: string;
    phoneTab: string;
    cardIdTab: string;
    sendOtp: string;
    verifyContinue: string;
    browseGuest: string;
    staffLink: string;
    home: string;
    myCard: string;
    records: string;
    profile: string;
    bookAppointment: string;
    bookSubtitle: string;
    upcomingVisit: string;
    confirmReschedule: string;
    clinicNotices: string;
    notifications: string;
    followUps: string;
    prescriptions: string;
    labReports: string;
    bills: string;
    signOut: string;
  }
> = {
  en: {
    clinicName: "Ale Dental Clinic",
    tagline: "Healthy Smiles. Happier Lives.",
    patientSignIn: "Patient Sign In",
    phoneTab: "Mobile No.",
    cardIdTab: "Card ID",
    sendOtp: "Send OTP",
    verifyContinue: "Verify & Continue",
    browseGuest: "Browse as Guest / Book Appointment",
    staffLink: "Doctor or Staff? Sign in here",
    home: "Home",
    myCard: "My Card",
    records: "Records",
    profile: "Profile",
    bookAppointment: "Book Appointment",
    bookSubtitle: "Choose Butwal or Tansen branch in 30 sec",
    upcomingVisit: "Upcoming Visit & Follow-Up",
    confirmReschedule: "Confirm / Reschedule",
    clinicNotices: "Clinic Notices",
    notifications: "Notifications",
    followUps: "Follow-Ups",
    prescriptions: "Prescriptions",
    labReports: "Lab Reports",
    bills: "Bills",
    signOut: "Sign Out",
  },
  ne: {
    clinicName: "आले डेन्टल क्लिनिक",
    tagline: "स्वस्थ मुस्कान। सुखी जीवन।",
    patientSignIn: "बिरामी लगइन",
    phoneTab: "मोबाइल नं.",
    cardIdTab: "कार्ड ID",
    sendOtp: "OTP पठाउनुहोस्",
    verifyContinue: "प्रमाणित गर्नुहोस्",
    browseGuest: "अतिथि / अपोइन्टमेन्ट बुक गर्नुहोस्",
    staffLink: "डाक्टर वा स्टाफ? यहाँ लगइन गर्नुहोस्",
    home: "गृहपृष्ठ",
    myCard: "मेरो कार्ड",
    records: "रेकर्डहरू",
    profile: "प्रोफाइल",
    bookAppointment: "अपोइन्टमेन्ट बुक गर्नुहोस्",
    bookSubtitle: "बुटवल वा तानसेन शाखा छान्नुहोस्",
    upcomingVisit: "आगामी भेट र फलो-अप",
    confirmReschedule: "पुष्टि / समय सार्नुहोस्",
    clinicNotices: "क्लिनिक सूचनाहरू",
    notifications: "सूचनाहरू",
    followUps: "फलो-अप",
    prescriptions: "प्रिस्क्रिप्सन",
    labReports: "ल्याब रिपोर्ट",
    bills: "बिलहरू",
    signOut: "लगआउट",
  },
};
