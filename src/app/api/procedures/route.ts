import { Prisma } from "@/generated/prisma/client";
import { z } from "zod";
import { requireAccess, AccessError } from "@/server/access/access";
import { errorResponse } from "@/server/http/errors";
import { prisma } from "@/server/db/prisma";
import { BillingError } from "@/server/billing/billing";
import { parseNpr } from "@/lib/money";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("service"), id: z.string().optional(), code: z.string().trim().min(2).max(30).regex(/^[A-Za-z0-9-]+$/), name: z.string().trim().min(2).max(120), categoryId: z.string().nullable().optional(), active: z.boolean() }).strict(),
  z.object({ action: z.literal("price"), branchId: z.string().min(1), serviceId: z.string().min(1), amountNpr: z.string().trim().min(1).max(20) }).strict(),
]);
function requireManager(access: Awaited<ReturnType<typeof requireAccess>>) {
  if (!access.isCentral) throw new AccessError(403, "Central settings access is required to manage procedures.");
}

export async function GET(request: Request) {
  try {
    const access = await requireAccess(request.headers, "settings.manage"); requireManager(access);
    const [services, categories, branches] = await Promise.all([
      prisma.service.findMany({ select: { id: true, code: true, name: true, categoryId: true, active: true, prices: { select: { branchId: true, amountPaisa: true } } }, orderBy: { name: "asc" } }),
      prisma.serviceCategory.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
      prisma.branch.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { code: "asc" } }),
    ]);
    return Response.json({ services: services.map((service) => ({ ...service, prices: service.prices.map((price) => ({ branchId: price.branchId, amountPaisa: price.amountPaisa.toString() })) })), categories, branches }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try {
    const access = await requireAccess(request.headers, "settings.manage"); requireManager(access);
    const input = schema.parse(await request.json());
    if (input.action === "service") {
      const category = input.categoryId ? await prisma.serviceCategory.findUnique({ where: { id: input.categoryId }, select: { id: true } }) : null;
      if (input.categoryId && !category) throw new BillingError("Choose an existing procedure category.");
      const service = await prisma.$transaction(async (tx) => {
        const saved = input.id ? await tx.service.update({ where: { id: input.id }, data: { code: input.code.toUpperCase(), name: input.name, categoryId: input.categoryId || null, active: input.active } })
          : await tx.service.create({ data: { code: input.code.toUpperCase(), name: input.name, categoryId: input.categoryId || null, active: input.active } });
        await tx.auditEvent.create({ data: { actorId: access.userId, branchId: access.branchId || (await tx.branch.findFirstOrThrow({ where: { isHead: true }, select: { id: true } })).id, action: input.id ? "procedure.updated" : "procedure.created", subject: "service", subjectId: saved.id } });
        return saved;
      });
      return Response.json({ service: { id: service.id } });
    }
    const amountPaisa = parseNpr(input.amountNpr);
    if (amountPaisa === null) throw new BillingError("Enter an NPR price with at most two decimals.");
    const [branch, service] = await Promise.all([
      prisma.branch.findUnique({ where: { id: input.branchId }, select: { active: true } }),
      prisma.service.findUnique({ where: { id: input.serviceId }, select: { active: true } }),
    ]);
    if (!branch?.active || !service?.active) throw new BillingError("Choose an active branch and procedure.");
    await prisma.$transaction(async (tx) => {
      await tx.branchPrice.upsert({ where: { branchId_serviceId: { branchId: input.branchId, serviceId: input.serviceId } }, create: { branchId: input.branchId, serviceId: input.serviceId, amountPaisa: BigInt(amountPaisa) }, update: { amountPaisa: BigInt(amountPaisa) } });
      await tx.auditEvent.create({ data: { actorId: access.userId, branchId: input.branchId, action: "procedure.price_updated", subject: "service", subjectId: input.serviceId } });
    });
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return Response.json({ error: "Procedure code is already in use." }, { status: 409 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") return Response.json({ error: "Procedure no longer exists. Refresh and try again." }, { status: 404 });
    return errorResponse(error);
  }
}
