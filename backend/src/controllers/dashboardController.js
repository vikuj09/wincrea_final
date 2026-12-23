const pool = require('../config/db');

// Match the browser's calendar day, including changes in its UTC offset.
async function dashboard(req, res) {
    const start = new Date(Number(req.query.start));
    const end = new Date(Number(req.query.end));
    const hours = (end - start) / 3600000;
    if (!(hours >= 23 && hours <= 25) || Math.abs(Date.now() - start) > 2 * 86400000) {
        return res.status(400).json({ message: 'Invalid dashboard date range.' });
    }
    try {
        const [stock] = await pool.query(`
            SELECT p.id, p.sku, p.reorder_level,
                   SUM(CASE WHEN r.remaining_length > 0 THEN r.remaining_length ELSE 0 END) AS meters,
                   COUNT(CASE WHEN r.remaining_length > 0 THEN 1 END) AS rolls,
                   COUNT(CASE WHEN COALESCE(r.inward_date, r.created_at) >= ?
                               AND COALESCE(r.inward_date, r.created_at) < ? THEN 1 END) AS received,
                   SUM(CASE WHEN COALESCE(r.inward_date, r.created_at) >= ?
                             AND COALESCE(r.inward_date, r.created_at) < ? THEN r.original_length ELSE 0 END) AS received_meters
            FROM products p LEFT JOIN rolls r ON r.product_id = p.id
            GROUP BY p.id, p.sku, p.reorder_level ORDER BY p.sku
        `, [start, end, start, end]);

        const now = Date.now();
        const cutoff = new Date(now - 30 * 86400000);
        const [movements] = await pool.query(`
            SELECT t.created_at, t.transaction_type, r.product_id,
                   COUNT(*) AS total_rolls, SUM(i.quantity) AS total_quantity,
                   SUM(CASE WHEN i.quantity > 0 THEN i.quantity ELSE 0 END) AS sold
            FROM transactions t JOIN transaction_items i ON i.transaction_id = t.id
            JOIN rolls r ON r.id = i.roll_id
            WHERE t.transaction_type IN ('INWARD','OUTWARD')
              AND t.created_at >= ? AND t.created_at <= ?
            GROUP BY t.created_at, t.transaction_type, r.product_id
        `, [cutoff, new Date(now)]);

        const totals = { meters: 0, rolls: 0 };
        const todayIn = { meters: 0, rolls: 0 };
        const products = stock.map(row => {
            totals.meters += Number(row.meters);
            totals.rolls += Number(row.rolls);
            todayIn.meters += Number(row.received_meters);
            todayIn.rolls += Number(row.received);
            return { id: row.id, sku: row.sku, reorderLevel: Number(row.reorder_level), meters: Number(row.meters) };
        });
        const sales = new Map();
        const byTime = new Map();
        for (const row of movements) {
            const key = row.transaction_type + ':' + new Date(row.created_at).getTime();
            const movement = byTime.get(key) || {
                transaction_type: row.transaction_type, created_at: row.created_at, total_quantity: 0, total_rolls: 0,
            };
            movement.total_quantity += Number(row.total_quantity);
            movement.total_rolls += Number(row.total_rolls);
            byTime.set(key, movement);
            if (row.transaction_type === 'OUTWARD') {
                sales.set(row.product_id, (sales.get(row.product_id) || 0) + Number(row.sold));
            }
        }
        const topSellers = products.map(product => ({product, meters: sales.get(product.id) || 0}))
            .filter(item => item.meters > 0).sort((a,b) => b.meters - a.meters || a.product.id - b.product.id).slice(0,5);
        res.set('Cache-Control', 'private, no-store');
        res.json({ stock: totals, todayIn, products, transactions: [...byTime.values()], topSellers });
    } catch (error) {
        console.error('Dashboard query failed', error.code);
        res.status(500).json({ message: 'Could not load dashboard.' });
    }
}
module.exports = dashboard;
