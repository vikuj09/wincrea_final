// Avoid sending the same document header once per roll over the database link.
// The PostgreSQL array order below matches the field list in each SELECT.
async function documentRows(pool, sql, fields) {
    const [headers] = await pool.query(sql);
    return headers.flatMap(({ lines, ...header }) => {
        if (!lines?.length) return [header];
        return lines.map(values => {
            const row = { ...header };
            fields.forEach((name, index) => { row[name] = values[index]; });
            return row;
        });
    });
}

function transactionRows(pool) {
    return documentRows(pool, `
        SELECT t.id, t.transaction_number, t.transaction_type, t.customer_id,
               c.name AS customer_name, t.supplier_id, s.name AS supplier_name,
               t.user_id, u.name AS user_name, t.notes, t.source_type, t.source_file,
               t.created_at, details.lines
        FROM transactions t
        LEFT JOIN customers c ON c.id = t.customer_id
        LEFT JOIN suppliers s ON s.id = t.supplier_id
        LEFT JOIN users u ON u.id = t.user_id
        LEFT JOIN (
            SELECT i.transaction_id, json_agg(json_build_array(
                i.id, i.roll_id, i.quantity, r.roll_id, r.product_id, p.sku, p.name, p.color
            ) ORDER BY i.id) AS lines
            FROM transaction_items i
            LEFT JOIN rolls r ON r.id = i.roll_id
            LEFT JOIN products p ON p.id = r.product_id
            GROUP BY i.transaction_id
        ) details ON details.transaction_id = t.id
        ORDER BY t.created_at DESC, t.id DESC
    `, ['item_id', 'roll_id', 'quantity', 'roll_number', 'product_id', 'sku', 'product_name', 'color']);
}

function invoiceRows(pool) {
    return documentRows(pool, `
        SELECT pi.id, pi.pi_number, pi.invoice_number, pi.charges, pi.customer_id,
               c.name AS customer_name, pi.status, pi.invoice_date, pi.remarks, pi.confirmed_at,
               pi.confirmed_by, confirmed.name AS confirmed_by_name, pi.transaction_id,
               t.transaction_number, pi.created_by, creator.name AS created_by_name,
               pi.created_at, pi.updated_at, details.lines
        FROM proforma_invoices pi
        LEFT JOIN customers c ON c.id = pi.customer_id
        LEFT JOIN users confirmed ON confirmed.id = pi.confirmed_by
        LEFT JOIN users creator ON creator.id = pi.created_by
        LEFT JOIN transactions t ON t.id = pi.transaction_id
        LEFT JOIN (
            SELECT i.proforma_invoice_id, json_agg(json_build_array(
                i.id, i.roll_id, r.roll_id, i.product_id, p.sku, p.name, p.color,
                p.width_cm, i.quantity, i.rate_per_meter
            ) ORDER BY i.id) AS lines
            FROM proforma_invoice_items i
            LEFT JOIN rolls r ON r.id = i.roll_id
            LEFT JOIN products p ON p.id = i.product_id
            GROUP BY i.proforma_invoice_id
        ) details ON details.proforma_invoice_id = pi.id
        ORDER BY pi.created_at DESC, pi.id DESC
    `, ['item_id', 'roll_id', 'roll_number', 'product_id', 'sku', 'product_name', 'color', 'width_cm', 'quantity', 'rate_per_meter']);
}

module.exports = { transactionRows, invoiceRows };
