const test = require('node:test');
const assert = require('node:assert/strict');
const { statement, adapter, createPool, testPool } = require('../src/config/postgres');

test('test mode cannot silently use production credentials', () => {
    assert.throws(() => createPool({}), /Mumbai/);
    assert.throws(() => testPool(), /initialize test mode/);
});

test('Postgres parameters preserve literal question marks and transaction locks', () => {
    assert.equal(statement("INSERT INTO users (name,is_active) VALUES ('Ready?', TRUE);"),
        "INSERT INTO users (name,is_active) VALUES ('Ready?', 1) RETURNING id");
    assert.equal(statement('SELECT r.id FROM rolls r LEFT JOIN products p ON r.product_id=p.id WHERE r.id=? FOR UPDATE'),
        'SELECT r.id FROM rolls r LEFT JOIN products p ON r.product_id=p.id WHERE r.id=$1 FOR UPDATE OF r');
    assert.equal(statement('DELETE FROM `rolls` WHERE id=?'), 'DELETE FROM "rolls" WHERE id=$1');
});

test('Postgres test adapter passes values separately and releases connections', async () => {
    const events = [];
    const pool = adapter({ connect: async () => ({
        async query(sql, values) {
            events.push([sql, values]);
            return { command: 'INSERT', rowCount: 1, rows: [{id: 21}] };
        },
        release(active) { events.push(active); },
    }) });
    const [result] = await pool.query('INSERT INTO customers (name) VALUES (?)', ["A's"]);
    assert.equal(result.insertId, 21);
    assert.deepEqual(events.at(-2), ['INSERT INTO customers (name) VALUES ($1) RETURNING id', ["A's"]]);
    assert.equal(events.at(-1), false);
    const connection = await pool.getConnection();
    await connection.beginTransaction();
    connection.release();
    assert.equal(events.at(-1), true);
});

test('compact transaction and PI queries preserve headers, empty documents and item fields', async () => {
    const { transactionRows, invoiceRows } = require('../src/controllers/documentRows');
    const pool = { query: async sql => [[
        { id: 1, lines: null },
        { id: 2, lines: sql.includes('FROM transactions t')
            ? [[4, 5, 6.5, 'R1', 7, 'SKU', 'Fabric', 'Blue'], [8, 9, 10, 'R2', 7, 'SKU', 'Fabric', 'Blue']]
            : [[4, 5, 'R1', 7, 'SKU', 'Fabric', 'Blue', 122, 6.5, 89]] },
    ]] };
    const transactions = await transactionRows(pool);
    assert.deepEqual(transactions[0], { id: 1 });
    assert.deepEqual(transactions.slice(1).map(r => [r.id, r.roll_id, r.quantity, r.roll_number]),
        [[2, 5, 6.5, 'R1'], [2, 9, 10, 'R2']]);
    const invoices = await invoiceRows(pool);
    assert.deepEqual(invoices[1], { id: 2, item_id: 4, roll_id: 5, roll_number: 'R1',
        product_id: 7, sku: 'SKU', product_name: 'Fabric', color: 'Blue', width_cm: 122, quantity: 6.5, rate_per_meter: 89 });
});
