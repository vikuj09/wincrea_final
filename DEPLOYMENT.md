# WINCREA deployment

Vercel serves the React application from frontend. Render runs the Express API from backend. The API uses the existing private wincrea_test schema in the Mumbai wincrea-latest Supabase project. Despite its original name, this schema now holds live business data. Never reset or seed it.

## Backend

Install with `npm ci --omit=dev` and run `npm start`. The production API requires SUPABASE_DB_PASSWORD and JWT_SECRET in Render. Keep RESEND_API_KEY and RESEND_FROM for OTP delivery. FRONTEND_URL accepts a comma-separated origin list. The host, project username and verified root certificate are configured in src/config/postgres.js. The API does not read legacy DB_* settings. Health reports PostgreSQL and the deployed revision after successful startup checks.

Use `npm test` for isolated backend tests. Do not run write tests with the live Supabase connection. The existing local .env.supabase file points at production. Keep credentials outside Git. Legacy MySQL schema and migration files are historical only. Supabase migrations in backend/supabase/migrations are already applied to the live project. Review the target and preview migrations before applying any future changes.

## Frontend

Use `npm ci`, `npm test` and `npm run build` from frontend. Set VITE_API_URL to https://wincrea-final.onrender.com/api. Publish dist through the existing Vercel Git integration. When changing the API contract, deploy the backward-compatible API first.

## Backups

The separate wincrea-db-backups repository manages encrypted nightly exports of the application schema to WINCREA_Backups on Google Drive. Preserve the encryption key separately. Restore into an isolated database first and verify records before recovery. Provider accounts, JWT secrets and email credentials are outside the application schema.
