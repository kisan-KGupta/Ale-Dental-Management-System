import { z } from "zod";
import { boundedBody } from "@/server/http/bounded-body";
import { prisma } from "@/server/db/prisma";
import { startEnrollment, verifyPatientFactor } from "@/server/mobile/authenticator";
import { mobileErrorResponse, requirePatientSession, MobileAuthError, patientLogin } from "@/server/mobile/patient-auth";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("setup") }),
  z.object({ action: z.literal("confirm"), code: z.string().trim().regex(/^\d{6}$/) }),
  z.object({ action: z.literal("login"), identifier: z.string().trim().min(3).max(64), code: z.string().trim().min(6).max(16) }),
]);

export async function POST(request: Request) {
  try {
    const input = schema.parse(JSON.parse(await (await boundedBody(request, 2048)).text()));
    const respond = (body: object) => Response.json(body, { headers: { "Cache-Control": "no-store" } });
    if (input.action === "login") {
      const rows = await prisma.patient.findMany({ where: { active: true, OR: [
        { patientNumber: { equals: input.identifier, mode: "insensitive" } }, { qrToken: input.identifier },
      ] }, select: { id: true, phone: true }, take: 2 });
      if (rows.length !== 1 || !rows[0].phone) throw new MobileAuthError(401, "Enter a new authenticator code or an unused recovery code.");
      await verifyPatientFactor(rows[0].id, input.code, false);
      return respond(await patientLogin(rows[0].id, rows[0].phone));
    }
    const session = await requirePatientSession(request.headers);
    if (!session.smsVerifiedAt || Date.now() - session.smsVerifiedAt > 600_000 || session.allowedPatientIds.length !== 1) {
      throw new MobileAuthError(403, "Sign in with your card ID and a fresh SMS code to start setup.");
    }
    if (input.action === "setup") return respond(await startEnrollment(session.patientId));
    await verifyPatientFactor(session.patientId, input.code, true);
    return respond(await patientLogin(session.patientId, session.phone));
  } catch (error) { return mobileErrorResponse(error); }
}
