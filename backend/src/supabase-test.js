// Separate entry point. Never load production credentials or send real emails.
const { randomBytes } = require('node:crypto');
const { createPool, testPool } = require('./config/postgres');
const { resolve } = require('node:path');
const { parsed } = require('dotenv').config({
    path: resolve(__dirname, '../.env.supabase'), processEnv: {},
});

async function main() {
    const pool = createPool(parsed || {});
    let serving = false;
    try {
        await pool.query('SELECT 1');
        const { rows } = await pool.query(`
            SELECT table_schema, table_name FROM information_schema.tables
            WHERE table_schema IN ('public','wincrea_test') AND table_type = 'BASE TABLE'
            ORDER BY table_schema, table_name`);
        console.log('Mumbai connection successful. Application tables:', rows.length);
        if (process.argv.includes('--check')) {
            if (rows.some(r => r.table_schema === 'public' && r.table_name === 'todos')) {
                const result = await pool.query('SELECT title FROM public.todos WHERE id = 1');
                if (result.rows[0]?.title !== 'WINCREA connection test') {
                    throw Object.assign(new Error(), {code: 'TEST_ROW_MISMATCH'});
                }
                console.log('Verified the WINCREA connection test row');
                return;
            }
            const sample = rows.find(r => r.table_name === 'products') || rows[0];
            if (sample) {
                const id = name => '"' + name.replaceAll('"','""') + '"';
                const result = await pool.query('SELECT * FROM ' + id(sample.table_schema) + '.' + id(sample.table_name) + ' LIMIT 3');
                console.log('Sample rows read:', result.rowCount);
            }
            return;
        }
        if (rows.filter(r => r.table_schema === 'wincrea_test').length < 15) {
            throw Object.assign(new Error(), {code:'TEST_SCHEMA_INCOMPLETE'});
        }
        process.env.WINCREA_SUPABASE_TEST = '1';
        process.env.JWT_SECRET = randomBytes(32).toString('hex');
        delete process.env.RESEND_API_KEY;
        process.env.FRONTEND_URL = 'http://localhost:5173,http://127.0.0.1:5173';
        testPool(pool);
        const app = require('./server');
        app.listen(5056, '127.0.0.1', () => console.log('Supabase test API http://127.0.0.1:5056'));
        serving = true;
    } finally { if (!serving) await pool.end(); }
}
main().catch(err => { console.error('Supabase test failed', err.code || err.name); process.exitCode = 1; });
