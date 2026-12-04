import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ProfessionalInvoicePrint } from "@/features/workspace/billing-invoice-print";
import { AccessError, requireAccess } from "@/server/access/access";
import { BillingError, readInvoice } from "@/server/billing/billing";

export default async function PrintBillingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let invoice: Awaited<ReturnType<typeof readInvoice>>;
  try {
    const access = await requireAccess(await headers(), "billing.read");
    invoice = await readInvoice(access, id);
  } catch (error) {
    if (error instanceof AccessError && error.status === 401) redirect("/login");
    if (error instanceof AccessError || (error instanceof BillingError && error.status === 404)) notFound();
    throw error;
  }
  return <ProfessionalInvoicePrint invoice={invoice} branchId={invoice.branchId} />;
}
