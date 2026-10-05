import { requireAccess } from "@/server/access/access";
import { createPaymentSchema, recordPayment } from "@/server/billing/billing";
import { errorResponse } from "@/server/http/errors";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    const access = await requireAccess(request.headers, "billing.write");
    const input = createPaymentSchema.parse(await request.json());
    return Response.json(await recordPayment(access, input), { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
