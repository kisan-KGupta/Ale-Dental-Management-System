import { readOperations } from "@/server/operations/store";
import { branchStock, supplierLedger } from "@/lib/operations";

// Earlier prototype entries combined receipt and payment amounts in one row.
// Preserve those source records for reconciliation without inventing bill links.
export async function InventoryArchive({
  branches,
  branchId,
}: {
  branches: { id: string; name: string }[];
  branchId?: string;
}) {
  const { inventory, usage, transfers, parties } = await readOperations();
  if (
    !inventory.length &&
    !usage.length &&
    !transfers.length &&
    !parties.length
  )
    return null;
  const name = (id: string) => branches.find((b) => b.id === id)?.name ?? id;
  const visible = (id: string) => !branchId || id === branchId;
  const balances = branchStock(inventory, transfers, usage).filter((l) =>
    visible(l.branchId),
  );
  const ledger = supplierLedger(
    inventory,
    Object.fromEntries(parties.map((p) => [p.id, p.openingBalance])),
  ).filter((l) => visible(l.branchId));
  return (
    <details className="operations-card">
      <summary>Earlier inventory records</summary>
      <p>
        These prototype records are read-only. Reconcile opening stock by branch
        and outstanding supplier documents before posting them in the new
        register.
      </p>
      <h3>Opening suppliers</h3>
      {parties.map((p) => (
        <p key={p.id}>
          {p.name} · {p.contact} · Opening balance NPR{" "}
          {p.openingBalance.toFixed(2)}
        </p>
      ))}
      <h3>Stock by branch</h3>
      {balances.map((l) => (
        <p key={l.branchId + l.itemDescription}>
          {name(l.branchId)} · {l.itemDescription} · {l.quantity}
        </p>
      ))}
      <h3>Purchases and payments</h3>
      {ledger.map((l) => (
        <p key={l.id}>
          {l.date} · {name(l.branchId)} ·{" "}
          {parties.find((p) => p.id === l.partyId)?.name} · {l.billNo} ·{" "}
          {l.itemDescription} × {l.quantity} · Purchase NPR{" "}
          {l.purchase.toFixed(2)} · Payment NPR {l.payment.toFixed(2)} · Balance
          NPR {l.balance.toFixed(2)} · {l.remarks}
        </p>
      ))}
      <h3>Transfers and usage</h3>
      {transfers
        .filter((t) => visible(t.fromBranchId) || visible(t.toBranchId))
        .map((t) => (
          <p key={t.id}>
            {t.date} · {name(t.fromBranchId)} → {name(t.toBranchId)} ·{" "}
            {t.itemDescription} × {t.quantity} · {t.remarks}
          </p>
        ))}
      {usage
        .filter((u) => visible(u.branchId))
        .map((u) => (
          <p key={u.id}>
            {u.date} · {name(u.branchId)} · Used {u.itemDescription} ×{" "}
            {u.quantity} · {u.remarks}
          </p>
        ))}
    </details>
  );
}
