export type ServiceId =
  | "general"
  | "cleaning"
  | "orthodontics"
  | "restorative"
  | "root-canal"
  | "children";
export type BranchId = "butwal" | "tansen";
export type TimePreference = "morning" | "afternoon" | "flexible";

export interface AppointmentInput {
  branch: string;
  service: string;
  doctor?: string;
  date: string;
  time: string;
  name: string;
  phone: string;
  age?: string;
  address?: string;
  note: string;
  acknowledged: boolean;
  website?: string;
}

export type FieldErrors = Partial<Record<keyof AppointmentInput, string>>;
export interface AppointmentReceipt {
  reference: string;
  createdAt: string;
  request: AppointmentInput;
  status: "demo-only" | "pending";
}
export type RequestResult =
  | { ok: true; receipt: AppointmentReceipt }
  | { ok: false; errors?: FieldErrors; message: string };

export interface PublicBookingAdapter {
  requestAppointment(
    input: AppointmentInput,
    idempotencyKey: string,
  ): Promise<RequestResult>;
}
