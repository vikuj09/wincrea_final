const { adapter, createPool, testPool } = require('./postgres');

if (process.env.WINCREA_SUPABASE_TEST === '1') {
    module.exports = testPool();
} else {
    // Render provides secrets directly. Local development keeps DB and app secrets separate.
    if (!process.env.RENDER && process.env.NODE_ENV !== 'production') {
        require('dotenv').config({ path: require('node:path').resolve(__dirname, '../../.env.supabase') });
    }
    module.exports = adapter(createPool(process.env));
}
