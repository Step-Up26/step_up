# Production database bootstrap

Use this only when provisioning a **new, empty STEPUP database**. It applies the base schema and registered migrations, inserts the repository's starter catalogue, and verifies the resulting schema.

## One-time Render run

1. Confirm the Render backend service's `DATABASE_URL` and `SUPABASE_CA_CERT` point to the intended new Supabase project. Never paste either secret into GitHub or chat.
2. In the Render backend service environment, temporarily set `ALLOW_PRODUCTION_SEED=true`. This is required because the seed command deliberately blocks production seeding by default.
3. In the Render service settings, temporarily set the Start Command to:
   ```bash
   npm run db:bootstrap && npm start
   ```
   Keep the existing build command and root directory unchanged.
4. Deploy the service. The logs should show migration completion, starter catalogue insertion, and `[verify] OK`.
5. As soon as the bootstrap succeeds, restore the Start Command to `npm start` and remove `ALLOW_PRODUCTION_SEED`. Trigger a normal deploy/restart and confirm `/api/health` reports the database as connected.

If bootstrap fails, do not repeatedly redeploy blindly. Read the first database/migration error in Render logs and fix that cause first. Do not disable TLS certificate verification.

## Safety notes

- `db:migrate` uses the migration ledger and skips migrations already recorded as applied.
- `db:seed` inserts starter records with conflict-safe inserts; it does not overwrite existing products or inventory.
- `db:verify` checks required tables, schema access hardening, checkout settings, and starter catalogue invariants.
- Do not run this against a database containing real customer or business data without a reviewed backup and migration plan.
