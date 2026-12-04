import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireAccess } from "@/server/access/access";
import { errorResponse } from "@/server/http/errors";
import { prisma } from "@/server/db/prisma";
import { changeOperations, readOperations } from "@/server/operations/store";

const schema = z.object({ branchId: z.string().min(1), staffId: z.string().min(1), date: z.iso.date(), status: z.enum(["PRESENT", "ABSENT", "LEAVE"]), checkIn: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).or(z.literal("")), checkOut: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).or(z.literal("")), remarks: z.string().trim().max(300) });
export async function GET(request: Request) {
  try {
    const branchId = new URL(request.url).searchParams.get("branchId") || undefined;
    const access = await requireAccess(request.headers, "staff.manage", branchId);
    const store = await readOperations();
    return Response.json({ attendance: store.attendance.filter((row) => !access.branchId || row.branchId === access.branchId) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
export async function POST(request: Request) {
  try {
    const input = schema.parse(await request.json());
    await requireAccess(request.headers, "staff.manage", input.branchId);
    const staff = await prisma.staffProfile.findFirst({ where: { id: input.staffId, branchId: input.branchId, active: true, user: { active: true } }, select: { id: true } });
    if (!staff) return Response.json({ error: "Staff member is not active at this branch." }, { status: 400 });
    const record = await changeOperations((store) => {
      const existing = store.attendance.find((row) => row.branchId === input.branchId && row.staffId === input.staffId && row.date === input.date);
      if (existing) { Object.assign(existing, input); return existing; }
      const created = { id: randomUUID(), ...input }; store.attendance.push(created); return created;
    });
    return Response.json({ attendance: record });
  } catch (error) { return errorResponse(error); }
}

const markUnrecorded = z.object({
  branchId: z.string().min(1),
  date: z.iso.date(),
  staffIds: z.array(z.string().min(1)).min(1).max(1000),
  status: z.enum(["PRESENT", "ABSENT", "LEAVE"]),
});

export async function PATCH(request: Request) {
  try {
    const input = markUnrecorded.parse(await request.json());
    await requireAccess(request.headers, "staff.manage", input.branchId);
    const ids = [...new Set(input.staffIds)];
    const active = await prisma.staffProfile.count({
      where: { id: { in: ids }, branchId: input.branchId, branch: { active: true }, active: true, user: { active: true } },
    });
    if (active !== ids.length) return Response.json({ error: "The staff roster changed. Refresh before marking attendance." }, { status: 409 });
    const result = await changeOperations((store) => {
      const existing = new Map(store.attendance.filter(row => row.branchId === input.branchId && row.date === input.date).map(row => [row.staffId, row]));
      let marked = 0;
      const attendance = ids.map(staffId => {
        const previous = existing.get(staffId);
        if (previous) return previous;
        const record = { id: randomUUID(), branchId: input.branchId, date: input.date, staffId, status: input.status, checkIn: "", checkOut: "", remarks: "" };
        store.attendance.push(record);
        marked++;
        return record;
      });
      return { attendance, marked };
    });
    return Response.json(result);
  } catch (error) { return errorResponse(error); }
}
