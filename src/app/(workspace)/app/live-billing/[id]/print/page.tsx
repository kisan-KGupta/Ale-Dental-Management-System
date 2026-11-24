import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ProfessionalInvoicePrint } from "@/features/workspace/billing-invoice-print";
import { ReleasedLabSheet } from "@/features/workspace/released-lab-sheet";
import { AccessError, requireAccess } from "@/server/access/access";
import { BillingError, readInvoice } from "@/server/billing/billing";
import { prisma } from "@/server/db/prisma";
import { readLabOrder } from "@/server/lab/orders";

export default async function PrintBillingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const access = await requireAccess(await headers(), "billing.read");
    const invoice = await readInvoice(access, id);
    const linkedOrders = access.permissions.has("lab.read") ? await prisma.labOrder.findMany({
      where: { patientId: invoice.patientId, branchId: invoice.branchId, status: "RELEASED",
        items: { some: { invoiceLine: { invoiceId: invoice.id } } } },
      select: { id: true }, orderBy: { reference: "asc" },
    }) : [];
    const orders = await Promise.all(linkedOrders.map(order => readLabOrder(access, order.id)));
    return <ProfessionalInvoicePrint invoice={invoice} branchId={invoice.branchId} reportCount={orders.length}
      reports={orders.map(order => <ReleasedLabSheet key={order.id} order={order} />)} />;
  } catch (error) {
    if (error instanceof AccessError && error.status === 401) redirect("/login");
    if (error instanceof AccessError || (error instanceof BillingError && error.status === 404)) notFound();
    throw error;
  }
}
