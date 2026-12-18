-- Additive migration. Existing PIs keep NULL invoice numbers and no extra charges.
ALTER TABLE proforma_invoices
  ADD COLUMN invoice_number VARCHAR(50) NULL,
  ADD COLUMN charges JSON NULL,
  ADD UNIQUE KEY uq_pi_invoice_number (invoice_number);
