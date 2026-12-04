import { BodyLimitError } from "./bounded-body";
import { ZodError } from "zod";
import { AccessError } from "@/server/access/access";
import { PatientInputError } from "@/server/patients/register-patient";
import { StaffSetupError } from "@/server/auth/staff-setup";
import { StaffAdminError } from "@/server/staff/administration";
import { ReportError } from "@/server/reports/reports";
import { DashboardError } from "@/server/dashboard/summary";
import { SchedulingError } from "@/server/scheduling/appointments";
import { VisitError } from "@/server/visits/visits";
import { ClinicalNoteError } from "@/server/clinical/notes";
import { TreatmentError } from "@/server/clinical/treatment-plans";
import { PrescriptionError } from "@/server/clinical/prescriptions";
import { FollowUpError } from "@/server/clinical/follow-ups";
import { DiagnosticError } from "@/server/clinical/diagnostics";
import { BillingError } from "@/server/billing/billing";
import { LabOrderError } from "@/server/lab/orders";

export function errorResponse(error: unknown): Response {
  if (error instanceof BodyLimitError) return Response.json({ error: "Request is too large." }, { status: 413 });
  if (error instanceof AccessError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return Response.json(
      { error: error.issues[0]?.message ?? "Invalid request", issues: error.issues },
      { status: 400 },
    );
  }
  if (error instanceof SyntaxError) {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (error instanceof PatientInputError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof StaffSetupError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof StaffAdminError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ReportError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof DashboardError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof SchedulingError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof VisitError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ClinicalNoteError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof TreatmentError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof PrescriptionError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof FollowUpError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof DiagnosticError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof BillingError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof LabOrderError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  const incidentId = crypto.randomUUID();
  console.error("API request failed", { incidentId });
  return Response.json(
    { error: "The request could not be completed.", incidentId },
    { status: 500 },
  );
}
