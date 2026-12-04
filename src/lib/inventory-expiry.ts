export function expiringStock<T extends { expiry: string; quantity: number }>(
  lots: T[],
  today: string,
) {
  const cutoff = new Date(today + "T00:00:00Z");
  cutoff.setUTCDate(cutoff.getUTCDate() + 90);
  const limit = cutoff.toISOString().slice(0, 10);
  return lots.filter(
    (lot) => lot.quantity > 0 && lot.expiry && lot.expiry <= limit,
  );
}
