import { z } from "zod";
import { requireAccess, AccessError } from "@/server/access/access";
import { errorResponse } from "@/server/http/errors";
import { prisma } from "@/server/db/prisma";
import { changeOperations } from "@/server/operations/store";

const schema = z.object({
  kind: z.enum(["branch", "doctor"]),
  id: z.string().min(1),
  description: z.string().trim().max(2000),
  services: z.string().trim().max(1000),
  photo: z.string().max(950000),
  experience: z.string().trim().max(80).optional(),
  verificationStatus: z.enum(["PENDING", "VERIFIED", "UNVERIFIED"]).optional(),
  languages: z.string().trim().max(200).optional(),
  availableDays: z.string().trim().max(120).optional(),
  consultationHours: z.string().trim().max(120).optional(),
  showOnWebsite: z.boolean().optional(),
  featureOnHomepage: z.boolean().optional(),
});
export async function POST(request: Request) {
  try {
    const input = schema.parse(await request.json());
    const access = await requireAccess(request.headers, ["patients.read", "settings.manage"]);
    const managesDoctors = access.isCentral && access.permissions.has("staff.manage");
    if (input.photo && !/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(input.photo)) return Response.json({ error: "Upload a JPEG, PNG or WebP image." }, { status: 400 });
    if (input.kind === "branch") {
      const branch = await prisma.branch.findUnique({ where: { id: input.id }, select: { id: true } });
      if (!branch) return Response.json({ error: "Branch not found." }, { status: 404 });
      if (!access.permissions.has("settings.manage") || (!access.isCentral && access.branchId !== input.id)) throw new AccessError(403, "You cannot edit this branch portfolio.");
    } else {
      const doctor = await prisma.doctorDirectory.findUnique({ where: { id: input.id }, select: { id: true, staffProfile: { select: { userId: true, branchId: true, active: true } } } });
      if (!doctor) return Response.json({ error: "Doctor not found." }, { status: 404 });
      if (!managesDoctors && (doctor.staffProfile?.userId !== access.userId || !doctor.staffProfile.active || doctor.staffProfile.branchId !== access.branchId)) throw new AccessError(403, "You cannot edit this doctor portfolio.");
      if (!managesDoctors && (input.verificationStatus !== undefined || input.showOnWebsite !== undefined || input.featureOnHomepage !== undefined)) {
        throw new AccessError(403, "Only the clinic owner can change verification or website visibility.");
      }
    }
    const portfolio = await changeOperations((store) => {
      const { kind, id, ...fields } = input;
      const profiles = kind === "branch" ? store.branchPortfolios : store.doctorPortfolios;
      const { description, services, photo, languages, availableDays, consultationHours } = fields;
      const current = profiles[id];
      // Preserve omitted settings, including owner-only fields on a doctor's self-edit.
      profiles[id] = kind === "doctor" ? { ...current, ...fields } : {
        description, services, photo, languages: languages ?? current?.languages,
        availableDays: availableDays ?? current?.availableDays,
        consultationHours: consultationHours ?? current?.consultationHours,
      };
      return profiles[id];
    });
    return Response.json({ portfolio });
  } catch (error) { return errorResponse(error); }
}
