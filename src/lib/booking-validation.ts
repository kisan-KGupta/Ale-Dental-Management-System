import type { AppointmentInput, FieldErrors } from "@/data/contracts/public";
import { branches, services, timePreferences } from "@/data/fixtures/public";
import { nepalToday } from "@/lib/dates";

export function normalizePhone(phone: string): string {
  return phone.replace(/[\s()-]/g, "").replace(/^(\+977|00977)/, "");
}

export function validateBooking(
  input: AppointmentInput,
  today = nepalToday(),
  catalogue: { branches: { id: string }[]; services: { id: string }[] } = { branches, services },
): FieldErrors {
  const errors: FieldErrors = {};
  if (!catalogue.branches.some((item) => item.id === input.branch))
    errors.branch = "Choose a branch.";
  if (!catalogue.services.some((item) => item.id === input.service))
    errors.service = "Choose a reason for your visit.";
  const parsed = new Date(`${input.date}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(input.date) ||
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== input.date
  )
    errors.date = "Choose a valid date.";
  else if (input.date < today) errors.date = "Choose today or a future date.";
  else if (input.date > `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`)
    errors.date = "Choose a date within the next year.";
  if (!timePreferences.some((item) => item.id === input.time))
    errors.time = "Choose a preferred time.";
  if (input.name.trim().length < 2 || input.name.trim().length > 80)
    errors.name = "Enter a name between 2 and 80 characters.";
  if (!/^9[78]\d{8}$/.test(normalizePhone(input.phone)))
    errors.phone =
      "Enter a 10-digit Nepal mobile number starting with 97 or 98.";
  if(input.age && (!/^\d{1,3}$/.test(input.age)||Number(input.age)>130)) errors.age="Enter an age from 0 to 130.";
  if (input.note.length > 300)
    errors.note = "Keep the problem description within 300 characters.";
  if (!input.acknowledged)
    errors.acknowledged = "Please acknowledge that this is a demo request.";
  return errors;
}
