import { requireAccess } from "@/server/access/access";
import { readInvoice } from "@/server/billing/billing";
import { errorResponse } from "@/server/http/errors";
export const runtime = "nodejs";
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireAccess(request.headers, "billing.read");
    const { id } = await context.params;
    return Response.json({ invoice: await readInvoice(access, id) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
