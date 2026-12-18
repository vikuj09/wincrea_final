const round = value => Math.round((value + Number.EPSILON) * 100) / 100;
export function piTotals(items = [], charges = []) {
  const subtotal = round(items.reduce((sum, item) => sum + round(Number(item.quantity || 0) * Number(item.ratePerMeter || 0)), 0));
  const extraCharges = charges.map(charge => ({ ...charge, amount: round(subtotal * Number(charge.percent || 0) / 100) }));
  const gst = round(subtotal * 0.05);
  return { subtotal, gst, extraCharges, total: round(subtotal + gst + extraCharges.reduce((sum, charge) => sum + charge.amount, 0)) };
}
