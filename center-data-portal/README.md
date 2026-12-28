# Center Data Portal (MVP)

React + Vite portal with Supabase Auth, PostgreSQL RLS, and scheduled Google Sheets → Supabase synchronization.

## Source sheet configured

- Spreadsheet ID: `1AT8pd1zHMuClRo10BkX4sNGb5tcrLXjfQewY7Fa7ywo`
- Tab: `Center List Datewise`
- Header row: `3`
- Data starts: `4`

## 1) Create Supabase database

1. Create a Supabase project (Mumbai region recommended for India).
2. Open **SQL Editor**.
3. Run `supabase/migrations/001_initial_schema.sql`.
4. Create your first user under **Authentication → Users**.
5. Promote your account to admin by running the final UPDATE statement in the SQL file with your email.
6. Create vendor users in Authentication and add their vendor assignments in `public.vendor_assignments`.

Example assignment:
```sql
insert into public.vendor_assignments(user_id, vendor_code, vendor_type)
select id, 'VF1264', 'Local'
from auth.users where email = 'vendor@example.com';
```

The role and vendor assignments must be administered only by trusted staff. The browser uses the publishable/anon key; RLS enforces access.

## 2) Google Sheets access for sync

The sync job uses a Google Cloud service account with read-only Sheets access.

1. Create a Google Cloud project and enable **Google Sheets API**.
2. Create a service account and generate a JSON key.
3. Share the spreadsheet with the service account email as **Viewer**.
4. Store the complete JSON key securely as a GitHub Actions secret named `GOOGLE_SERVICE_ACCOUNT_JSON`.

Do not commit the service-account JSON file.

## 3) GitHub Actions secrets

In GitHub repository → Settings → Secrets and variables → Actions, add:

- `SUPABASE_URL` = Supabase Project URL
- `SUPABASE_SERVICE_ROLE_KEY` = Supabase service-role/secret key (GitHub secret only; never frontend)
- `GOOGLE_SERVICE_ACCOUNT_JSON` = entire service-account JSON contents

The workflow runs every 30 minutes and can also be started manually from Actions → Sync Google Sheet to Supabase → Run workflow.

Scheduled GitHub Actions can start late; it is not an exact real-time scheduler.

## 4) Deploy frontend to Vercel

1. Push this repository to GitHub.
2. Import the repository in Vercel.
3. Add these Vercel Environment Variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` (Supabase publishable key or legacy anon key)
4. Deploy.

Never add the service-role key to a `VITE_` variable.

## 5) Run locally

```bash
npm install
cp .env.example .env
npm run dev
```

For local sync, install dotenv and googleapis:
```bash
npm install googleapis dotenv
npm run sync:sheets
```

## Important MVP notes

- The importer stores each row as JSONB so later sheet tabs/columns can be added without redesigning every column.
- It currently replaces the imported tab as an atomic snapshot. The Google Sheet remains the source of truth.
- The current React table shows a useful initial subset of columns and searches the loaded records in the browser.
- The table currently loads up to 5,000 visible records. Add server-side pagination before using very large datasets.
- Vendor access is enforced in PostgreSQL RLS, not just by hiding rows in React.
- Validate the exact sheet header text, vendor type values, row counts, and vendor-code assignments before giving vendor users access.
- Do not assume the `Vendor Type` values are exactly `Central` and `Local`; verify the sheet's actual values and normalize assignments to match.
- This starter is not yet a complete production system: add audit logging, sync status monitoring, pagination, password reset, admin UI, and tested backup/restore before business-critical rollout.
