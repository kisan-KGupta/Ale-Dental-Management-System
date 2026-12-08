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
    if (input.photo && !/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(input.photo)) return Response.json({ error: "Upload a JPEG, PNG or WebP image." }, { status: 400 });
    if (input.kind === "branch") {
      const branch = await prisma.branch.findUnique({ where: { id: input.id }, select: { id: true } });
      if (!branch) return Response.json({ error: "Branch not found." }, { status: 404 });
      if (!access.permissions.has("settings.manage") || (!access.isCentral && access.branchId !== input.id)) throw new AccessError(403, "You cannot edit this branch portfolio.");
    } else {
      const doctor = await prisma.doctorDirectory.findUnique({ where: { id: input.id }, select: { id: true, staffProfile: { select: { userId: true } } } });
      if (!doctor) return Response.json({ error: "Doctor not found." }, { status: 404 });
      if (!(access.isCentral && access.permissions.has("staff.manage")) && doctor.staffProfile?.userId !== access.userId) throw new AccessError(403, "You cannot edit this doctor portfolio.");
    }
    const portfolio = {
      description: input.description,
      services: input.services,
      photo: input.photo,
      ...(input.kind === "doctor"
        ? {
            experience: input.experience ?? "",
            verificationStatus: input.verificationStatus ?? "PENDING",
            languages: input.languages ?? "",
            availableDays: input.availableDays ?? "",
            consultationHours: input.consultationHours ?? "",
            showOnWebsite: input.showOnWebsite ?? true,
            featureOnHomepage: input.featureOnHomepage ?? false,
          }
        : {}),
    };
    await changeOperations((store) => { if (input.kind === "branch") store.branchPortfolios[input.id] = portfolio; else store.doctorPortfolios[input.id] = portfolio; });
    return Response.json({ portfolio });
  } catch (error) { return errorResponse(error); }
}
