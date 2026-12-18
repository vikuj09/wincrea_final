function validateDetails(body, { required = true } = {}) {
  const invoiceNumber = typeof body.invoiceNumber === 'string' ? body.invoiceNumber.trim().toUpperCase() : '';
  if ((required && !invoiceNumber) || invoiceNumber.length > 50 || (invoiceNumber && !/^[A-Z0-9][A-Z0-9/_.-]*$/.test(invoiceNumber))) {
    throw new Error('Enter an invoice number of up to 50 letters, numbers, /, _, . or -.');
  }
  const charges = body.charges ?? [];
  if (!Array.isArray(charges) || charges.length > 20) throw new Error('Use at most 20 additional charges.');
  const normalized = charges.map(charge => {
    const name = typeof charge?.name === 'string' ? charge.name.trim() : '';
    const percent = Number(charge?.percent);
    if (!name || name.length > 100 || charge.percent === '' || charge.percent == null || !Number.isFinite(percent) || percent < 0 || percent > 100 || Math.abs(percent * 100 - Math.round(percent * 100)) > 0.000001) {
      throw new Error('Each charge needs a name and a percentage from 0 to 100 with up to two decimals.');
    }
    return { name, percent };
  });
  return { invoiceNumber: invoiceNumber || null, charges: normalized };
}
function parseCharges(value) {
  if (Array.isArray(value)) return value;
  if (!value) return [];
  return JSON.parse(value);
}
module.exports = { validateDetails, parseCharges };
