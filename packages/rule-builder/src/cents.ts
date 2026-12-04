/** Amounts are stored as integer cents (two fraction digits) and shown as decimals. */
export const formatCents = (cents: number): string => (cents / 100).toFixed(2);

/** "100.5" becomes 10050. Returns undefined for text that is not a plain non-negative decimal amount. */
export const parseCents = (text: string): number | undefined => {
  const trimmed = text.trim().replace(',', '.');
  if (!/^\d+(\.\d{0,2})?$/.test(trimmed)) return undefined;
  return Math.round(Number(trimmed) * 100);
};
