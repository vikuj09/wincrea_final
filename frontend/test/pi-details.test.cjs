const test = require('node:test');
const assert = require('node:assert/strict');
test('PI totals include named percentage charges consistently with currency rounding', async () => {
  const { piTotals } = await import('../src/utils/piTotals.js');
  const result = piTotals([{ quantity: 10, ratePerMeter: 100 }, { quantity: 5, ratePerMeter: 200 }], [{ name: 'Freight', percent: 2.5 }, { name: 'Handling', percent: 1 }]);
  assert.equal(result.subtotal, 2000); assert.equal(result.gst, 100);
  assert.deepEqual(result.extraCharges.map(c => c.amount), [50, 20]); assert.equal(result.total, 2170);
  assert.equal(piTotals([{ quantity: 1, ratePerMeter: 0.1 }, { quantity: 1, ratePerMeter: 0.2 }]).subtotal, 0.3);
  assert.equal(piTotals([], []).total, 0);
});
