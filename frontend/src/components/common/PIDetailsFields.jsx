import React, { useEffect, useState } from 'react';
import { suggestInvoiceNumber } from '../../api/proformaInvoiceApi';

export default function PIDetailsFields({ value, onChange, disabled = false }) {
  const [suggestion, setSuggestion] = useState('');
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) suggestInvoiceNumber().then(result => { if (active) setSuggestion(result.suggestion); }).catch(() => {});
    });
    return () => { active = false; };
  }, []);
  const charges = value.charges || [];
  return <fieldset disabled={disabled} className="space-y-3 min-w-0">
    <div><label className="label" htmlFor="pi-invoice-number">Invoice number *</label>
      <div className="flex flex-wrap gap-2"><input id="pi-invoice-number" className="input flex-1" maxLength={50} value={value.invoiceNumber || ''} placeholder={suggestion || 'Enter a unique invoice number'} onChange={e => onChange({ ...value, invoiceNumber: e.target.value.toUpperCase() })} />
      {suggestion && <button type="button" className="btn-secondary" onClick={() => onChange({ ...value, invoiceNumber: suggestion })}>Use suggestion</button>}</div>
      <p className="text-xs text-ink-700/60 mt-1">Must be unique. A suggestion is not reserved until saved.</p>
    </div>
    <div className="space-y-2"><div className="flex flex-wrap justify-between gap-2 items-center"><label className="label">Other charges</label><button type="button" className="btn-secondary" disabled={charges.length >= 20} onClick={() => onChange({ ...value, charges: [...charges, { name: '', percent: '' }] })}>Add charge</button></div>
      <p className="text-xs text-ink-700/60">Each charge is a percentage of the fabric subtotal. Existing 5% GST is calculated on fabric; charges are added separately.</p>
      {charges.map((charge, index) => <div key={index} className="flex flex-wrap gap-2">
        <input className="input flex-1 min-w-0" aria-label={`Charge ${index + 1} name`} placeholder="Charge name" maxLength={100} value={charge.name} onChange={e => onChange({ ...value, charges: charges.map((row, i) => i === index ? { ...row, name: e.target.value } : row) })} />
        <input className="input w-24" type="number" min="0" max="100" step="0.01" aria-label={`Charge ${index + 1} percentage`} placeholder="%" value={charge.percent} onChange={e => onChange({ ...value, charges: charges.map((row, i) => i === index ? { ...row, percent: e.target.value } : row) })} />
        <button type="button" className="btn-secondary" aria-label={`Remove charge ${index + 1}`} onClick={() => onChange({ ...value, charges: charges.filter((_, i) => i !== index) })}>Remove</button>
      </div>)}
    </div>
  </fieldset>;
}
