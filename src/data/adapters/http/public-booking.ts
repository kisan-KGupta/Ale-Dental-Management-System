import type { PublicBookingAdapter, FieldErrors } from "@/data/contracts/public";

export const savedPublicBooking: PublicBookingAdapter = {
  async requestAppointment(input, idempotencyKey) {
    const response = await fetch("/api/public/appointment-requests", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...input, idempotencyKey }),
    });
    const body = await response.json();
    if (!response.ok) {
      const errors: FieldErrors = {};
      for (const issue of body.issues ?? []) {
        const field = issue.path?.[0] as keyof FieldErrors;
        if (["branch", "service", "date", "time", "name", "phone","age","address", "note", "acknowledged"].includes(field)) errors[field] = issue.message;
      }
      return { ok: false, message: body.error || "We could not send your request. Please try again.", ...(Object.keys(errors).length ? { errors } : {}) };
    }
    return { ok: true, receipt: { ...body.receipt, request: input } };
  },
};
