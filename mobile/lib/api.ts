import Constants from "expo-constants";
import { Platform } from "react-native";

export function getApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  if (!__DEV__) return "https://aledental.com.np";

  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(":")[0];
    if (host) return `http://${host}:3000`;
  }

  if (Platform.OS === "android") return "http://10.0.2.2:3000";
  return "http://127.0.0.1:3000";
}

export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;
  const url = `${getApiBaseUrl()}${path}`;
  const response = await fetch(url, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers ?? {}),
    },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiRequestError(
      response.status,
      (data as { error?: string; message?: string }).error ||
        (data as { message?: string }).message ||
        `Request failed (${response.status})`
    );
  }
  return data as T;
}

export interface MobilePatientProfile {
  authenticatorEnabled?: boolean;
  id: string;
  patientNumber: string;
  qrToken?: string;
  name: string;
  phone: string | null;
  age: number | null;
  gender: string | null;
  address?: string | null;
  medicalAlerts?: string | null;
  branchId: string | null;
  branchName: string;
  branchAddress?: string;
  registerNumber?: string;
}

export interface PatientDashboardResponse {
  patient: MobilePatientProfile;
  allowedProfiles: Array<{
    id: string;
    patientNumber: string;
    name: string;
    age: number | null;
    gender: string | null;
  }>;
  upcomingAppointment: {
    id: string;
    date: string;
    startTime: string;
    status: string;
    branchName: string;
    branchAddress: string;
    doctorName: string;
    serviceName: string;
  } | null;
  nextFollowUp: {
    id: string;
    reason: string;
    date: string;
    status: string;
    branchName: string;
    doctorName: string;
  } | null;
  branches: Array<{ id: string; name: string; address: string; phone: string }>;
  notices: Array<{
    id: string;
    title: string;
    content: string;
    isImportant: boolean;
    branchName: string;
    publishedAt: string | null;
  }>;
  unreadNotificationCount: number;
}

export interface PatientRecordsResponse {
  followUps: Array<{
    id: string;
    reason: string;
    instructions: string | null;
    date: string;
    status: string;
    branchName: string;
    doctorName: string;
  }>;
  prescriptions: Array<{
    id: string;
    date: string;
    doctorName: string;
    branchName: string;
    notes: string | null;
    cardPhotoUrl: string | null;
    medicines: Array<{
      id?: string;
      name: string;
      dosage: string;
      frequency: string;
      duration: string;
    }>;
  }>;
  labReports: Array<{
    id: string;
    reference: string;
    status: string;
    date: string;
    branchName: string;
    testSummary: string;
    items: Array<{
      id: string;
      testName: string;
      unit: string | null;
      resultValue: string | null;
      flag: string | null;
    }>;
  }>;
  bills: Array<{
    id: string;
    reference: string;
    date: string;
    status: string;
    summary: string;
    totalNpr: number;
    paidNpr: number;
    dueNpr: number;
  }>;
}

export interface PatientNotificationItem {
  id: string;
  patientId: string;
  patientName: string;
  channel: "EMAIL" | "WHATSAPP" | "SMS";
  templateType:
    | "GENERAL"
    | "APPOINTMENT_REMINDER"
    | "LAB_READY"
    | "BILL_RECEIPT"
    | "PRESCRIPTION_READY"
    | "FOLLOW_UP";
  subject: string;
  message: string;
  status: "PENDING" | "SENT" | "FAILED";
  sentAt: string;
}

export interface StaffOverviewResponse {
  pendingRequests?: { id: string; name: string; date: string; time: string; service: string }[];
  branchId: string | null;
  queue: Array<{
    appointmentId: string;
    visitId: string | null;
    patientId: string;
    patientNumber: string;
    patientName: string;
    patientPhone: string | null;
    branchId: string;
    branchName: string;
    doctorId: string;
    doctorName: string;
    date: string;
    startTime: string;
    status: string;
    chairsideConfirmed: boolean;
  }>;
  followUps: Array<{
    id: string;
    patientId: string;
    patientNumber: string;
    patientName: string;
    patientPhone: string | null;
    branchId: string;
    branchName: string;
    doctorName: string;
    reason: string;
    date: string;
    status: string;
  }>;
}
