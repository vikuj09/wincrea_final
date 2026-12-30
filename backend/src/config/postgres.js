const { Pool } = require('pg');

// Restrict connections to the verified Mumbai session pooler.
function createPool(settings) {
    const databaseUrl = settings?.DATABASE_URL || process.env.DATABASE_URL;
    if (databaseUrl) {
        const pool = new Pool({
            connectionString: databaseUrl,
            max: 4,
            connectionTimeoutMillis: 10000,
            idleTimeoutMillis: 60000,
            ssl: { rejectUnauthorized: true },
            onConnect: async client => {
                await client.query("SET search_path TO wincrea_test, pg_catalog; SET TIME ZONE 'UTC'");
            },
        });
        pool.on('error', err => console.error('PostgreSQL connection error', err.code));
        return pool;
    }
    const env = {
        SUPABASE_DB_HOST: 'aws-0-ap-south-1.pooler.supabase.com',
        SUPABASE_DB_PORT: '5432',
        SUPABASE_DB_USER: 'postgres.irifhewqkocsoipvxejh',
        SUPABASE_DB_NAME: 'postgres',
        ...settings,
    };
    if (env.SUPABASE_DB_HOST !== 'aws-0-ap-south-1.pooler.supabase.com' ||
        env.SUPABASE_DB_USER !== 'postgres.irifhewqkocsoipvxejh' ||
        env.SUPABASE_DB_PORT !== '5432' || env.SUPABASE_DB_NAME !== 'postgres' ||
        !env.SUPABASE_DB_PASSWORD) {
        throw new Error('Missing or unexpected Mumbai database settings');
    }
    const pool = new Pool({
        host: env.SUPABASE_DB_HOST, port: 5432, user: env.SUPABASE_DB_USER,
        password: env.SUPABASE_DB_PASSWORD, database: env.SUPABASE_DB_NAME,
        ssl: {
            rejectUnauthorized: true,
            ca: require('node:fs').readFileSync(require('node:path').resolve(__dirname, '../../supabase/prod-ca-2021.crt'), 'utf8'),
        },
        max: 4, connectionTimeoutMillis: 10000, idleTimeoutMillis: 60000,
        // Session pooler keeps these settings for the lifetime of the connection.
        onConnect: async client => {
            await client.query("SET search_path TO wincrea_test, pg_catalog; SET TIME ZONE 'UTC'");
        },
    });
    pool.on('error', err => console.error('PostgreSQL connection error', err.code));
    return pool;
}

// Translate only the SQL conventions used by the existing controllers.
function statement(sql) {
    let index = 0;
    let text = sql.trim().replace(/;$/, '').replace(
        /'(?:''|[^'])*'|"(?:""|[^"])*"|--[^\n]*|\/\*[\s\S]*?\*\/|`\w+`|\?|\b(?:TRUE|FALSE)\b/gi,
        token => {
            if (token === '?') return '$' + (++index);
            if (token.startsWith('`')) return '"' + token.slice(1, -1) + '"';
            if (/^true$/i.test(token)) return '1';
            if (/^false$/i.test(token)) return '0';
            return token;
        }
    );
    if (/^INSERT\s+INTO\b/i.test(text)) text += ' RETURNING id';
    if (/FROM\s+rolls\s+r\s+LEFT JOIN/i.test(text)) text = text.replace(/FOR UPDATE$/i, 'FOR UPDATE OF r');
    return text;
}

function adapter(pool) {
    async function acquire() {
        const client = await pool.connect();
        let active = false;
        return {
            async query(sql, params = []) {
                try {
                    const result = await client.query(statement(sql), params.map(v => typeof v === 'boolean' ? Number(v) : v));
                    if (result.command === 'SELECT') return [result.rows];
                    return [{ affectedRows: result.rowCount, insertId: result.rows[0]?.id }];
                } catch (err) {
                    if (err.code === '23505') err.code = 'ER_DUP_ENTRY';
                    if (err.code === '23503') err.code = 'ER_ROW_IS_REFERENCED_2';
                    throw err;
                }
            },
            async beginTransaction() { await client.query('BEGIN'); active = true; },
            async commit() { await client.query('COMMIT'); active = false; },
            async rollback() { await client.query('ROLLBACK'); active = false; },
            release() { client.release(active); },
        };
    }
    return {
        dialect: 'postgres',
        getConnection: acquire,
        async query(...args) {
            const conn = await acquire();
            try { return await conn.query(...args); } finally { conn.release(); }
        },
        end: () => pool.end(),
    };
}
module.exports = { createPool, adapter, statement };

let isolatedPool;
module.exports.testPool = function testPool(pool) {
    if (pool && !isolatedPool) isolatedPool = adapter(pool);
    if (!isolatedPool) throw new Error('Run npm run start:supabase to initialize test mode');
    return isolatedPool;
};
