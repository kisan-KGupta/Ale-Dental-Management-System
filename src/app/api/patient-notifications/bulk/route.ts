import { z } from "zod";
import { requireAccess } from "@/server/access/access";
import { errorResponse } from "@/server/http/errors";
import { prisma } from "@/server/db/prisma";
import { sendPatientNotification } from "@/server/notifications/patient-notification-store";

const schema = z.object({
  branchId: z.string().min(1),
  patientIds: z.array(z.string().min(1)).min(1).max(100),
  channel: z.enum(["SMS", "WHATSAPP", "EMAIL"]),
  templateType: z.enum(["GENERAL", "APPOINTMENT_REMINDER", "LAB_READY", "BILL_RECEIPT", "PRESCRIPTION_READY", "FOLLOW_UP"]),
  subject: z.string().trim().max(200).default(""),
  message: z.string().trim().min(1).max(2000),
  emailRecipients: z.record(z.string(), z.email()).optional(),
});

export async function POST(request: Request) {
  try {
    const input = schema.parse(await request.json());
    const access = await requireAccess(request.headers, ["patients.write", "appointments.write", "settings.manage"], input.branchId);
    const ids = [...new Set(input.patientIds)];
    const patients = await prisma.patient.findMany({
      where: { id: { in: ids }, active: true, registrations: { some: { branchId: input.branchId } } },
      select: { id: true, name: true, phone: true },
    });
    if (patients.length !== ids.length) return Response.json({ error: "Some patients are not registered at this branch." }, { status: 400 });
    const missing = patients.filter((patient) => !((input.channel === "EMAIL" ? input.emailRecipients?.[patient.id] : patient.phone) || "").trim());
    if (missing.length) return Response.json({ error: `Missing ${input.channel === "EMAIL" ? "email" : "phone"} for: ${missing.map((p) => p.name).join(", ")}` }, { status: 400 });
    const results = [];
    for (const patient of patients) {
      results.push(await sendPatientNotification(access, {
        patientId: patient.id, patientName: patient.name, branchId: input.branchId,
        channel: input.channel, recipient: (input.channel === "EMAIL" ? input.emailRecipients?.[patient.id] : patient.phone)!,
        templateType: input.templateType, subject: input.subject,
        message: input.message.replaceAll("{patient}", patient.name), relatedType: "general",
      }));
    }
    return Response.json({ sent: results.filter((item) => item.status === "SENT").length, failed: results.filter((item) => item.status === "FAILED").length, notifications: results });
  } catch (error) { return errorResponse(error); }
}
