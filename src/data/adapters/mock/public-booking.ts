import type {
  AppointmentInput,
  AppointmentReceipt,
  PublicBookingAdapter,
  RequestResult,
} from "@/data/contracts/public";
import { normalizePhone, validateBooking } from "@/lib/booking-validation";
import { workspaceStore } from "./workspace-store";

// Browser-memory only. No storage, network request, email, or real booking.
export class MockPublicBookingAdapter implements PublicBookingAdapter {
  private receipts = new Map<string, AppointmentReceipt>();
  constructor(private delay = 650) {}

  async requestAppointment(
    input: AppointmentInput,
    idempotencyKey: string,
  ): Promise<RequestResult> {
    await new Promise((resolve) => setTimeout(resolve, this.delay));
    const existing = this.receipts.get(idempotencyKey);
    if (existing) return { ok: true, receipt: structuredClone(existing) };
    const errors = validateBooking(input);
    if (Object.keys(errors).length)
      return {
        ok: false,
        errors,
        message: "Please check the highlighted details.",
      };
    const receipt: AppointmentReceipt = {
      reference: `DEMO-${String(this.receipts.size + 1).padStart(4, "0")}`,
      createdAt: new Date().toISOString(),
      status: "demo-only",
      request: {
        ...input,
        name: input.name.trim(),
        phone: normalizePhone(input.phone),
        note: input.note.trim(),
      },
    };
    this.receipts.set(idempotencyKey, receipt);

    // Map public branch slug to branch ID (e.g. 'butwal' -> 'B1', 'tansen' -> 'B2')
    const branchId =
      input.branch === "butwal" ? "B1" : input.branch === "tansen" ? "B2" : input.branch;

    const timeMap: Record<string, string> = {
      morning: "10:00",
      afternoon: "14:00",
      flexible: "11:30",
    };

    workspaceStore.addAppointmentRequest({
      reference: receipt.reference,
      branch: branchId,
      service: input.service,
      preferredDate: input.date,
      preferredTime: timeMap[input.time] || input.time || "10:00",
      patientName: receipt.request.name,
      patientPhone: receipt.request.phone,
      note: receipt.request.note,
    });

    return { ok: true, receipt: structuredClone(receipt) };
  }
}
export const publicBooking = new MockPublicBookingAdapter();

