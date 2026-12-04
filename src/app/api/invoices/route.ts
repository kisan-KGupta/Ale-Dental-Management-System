import { z } from "zod";
import { requireAccess } from "@/server/access/access";
import { branchQuery, createInvoice, createInvoiceSchema, createIntegratedInvoice, createIntegratedInvoiceSchema, listInvoices } from "@/server/billing/billing";
import { errorResponse } from "@/server/http/errors";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const query = new URL(request.url).searchParams;
    const { branchId, patientId } = branchQuery.parse({ branchId: query.get("branchId") || undefined, patientId: query.get("patientId") || undefined });
    const access = await requireAccess(request.headers, "billing.read", branchId);
    return Response.json({ invoices: await listInvoices(access, branchId, patientId, z.iso.date().optional().parse(query.get("from") || undefined), z.iso.date().optional().parse(query.get("through") || undefined)) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
export async function POST(request: Request) {
  try {
    const access = await requireAccess(request.headers, "billing.write");
    const body: unknown = await request.json();
    const invoice = typeof body === "object" && body !== null && "category" in body
      ? await createIntegratedInvoice(access, createIntegratedInvoiceSchema.parse(body))
      : await createInvoice(access, createInvoiceSchema.parse(body));
    return Response.json({ invoice }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
