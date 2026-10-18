import { requireAccess } from "@/server/access/access";
import { createLabOrder, createLabOrderSchema, listLabOrders, orderQuerySchema } from "@/server/lab/orders";
import { errorResponse } from "@/server/http/errors";

export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const query = orderQuerySchema.parse({ branchId: params.get("branchId") || undefined, patientId: params.get("patientId") || undefined });
    const access = await requireAccess(request.headers, "lab.read", query.branchId);
    return Response.json({ orders: await listLabOrders(access, query.branchId, query.patientId) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
export async function POST(request: Request) {
  try {
    const input = createLabOrderSchema.parse(await request.json());
    const access = await requireAccess(request.headers, "lab.order", input.branchId);
    return Response.json({ order: await createLabOrder(access, input) }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
