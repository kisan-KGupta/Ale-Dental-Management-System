export type LedgerEntry = { id: string; partyId: string; date: string; purchase: number; payment: number };
export type StockEntry = { branchId: string; itemDescription: string; quantity: number };
export type TransferEntry = { fromBranchId: string; toBranchId: string; itemDescription: string; quantity: number };

export function supplierLedger<T extends LedgerEntry>(entries: T[], openingBalances: Record<string, number>, selectedPartyId = "") {
  return entries.filter((entry) => !selectedPartyId || entry.partyId === selectedPartyId).sort((a,b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)).reduce<Array<T & { balance: number }>>((result, entry) => {
    const previous = result.findLast((row) => row.partyId === entry.partyId)?.balance ?? openingBalances[entry.partyId] ?? 0;
    return [...result, { ...entry, balance: Math.round((previous + entry.purchase - entry.payment) * 100) / 100 }];
  }, []);
}

export function branchStock(entries: StockEntry[], transfers: TransferEntry[], usage: StockEntry[] = []) {
  const totals = new Map<string, { branchId: string; itemDescription: string; quantity: number }>();
  const add = (branchId: string, itemDescription: string, change: number) => {
    const key = `${branchId}\u0000${itemDescription.toLowerCase()}`;
    const previous = totals.get(key);
    totals.set(key, { branchId, itemDescription: previous?.itemDescription ?? itemDescription, quantity: (previous?.quantity ?? 0) + change });
  };
  entries.forEach((entry) => { if (entry.quantity) add(entry.branchId, entry.itemDescription, entry.quantity); });
  transfers.forEach((transfer) => { add(transfer.fromBranchId, transfer.itemDescription, -transfer.quantity); add(transfer.toBranchId, transfer.itemDescription, transfer.quantity); });
  usage.forEach(entry => add(entry.branchId, entry.itemDescription, -entry.quantity));
  return [...totals.values()].filter((item) => item.quantity !== 0);
}

export function availableStock(entries: StockEntry[], transfers: TransferEntry[], branchId: string, itemDescription: string, usage: StockEntry[] = []) {
  return branchStock(entries, transfers, usage).find((item) => item.branchId === branchId && item.itemDescription.toLowerCase() === itemDescription.toLowerCase())?.quantity ?? 0;
}
