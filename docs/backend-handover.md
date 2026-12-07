# Backend handover

Written 2026-12-07 after a takeover inspection. The takeover agent inspected the previous agent's work and did **not** edit the migration, add API routes, or connect the frontend. Nothing below was applied to a database.

## What this session did

- Confirmed git state and read the implementation plan, env example, Supabase client, validation helpers, and catalogue mapper.
- Read `supabase/migrations/20261207140000_init.sql` (1664 lines). It ends on a complete `CREATE POLICY`. It is not truncated mid-statement.
- Compared that file with the plan in `docs/backend-implementation-plan.md`.
- Did not run the migration. No Supabase credentials are in the repo. Podman is installed; Postgres was not started.

## Already on disk (previous agent)

Untracked or modified, not committed:

| Path | State |
| --- | --- |
| `supabase/migrations/20261207140000_init.sql` | Schema, helpers, triggers, RLS, grants, storage policies. See gaps below. |
| `docs/backend-implementation-plan.md` | Accepted architecture. Do not redesign. |
| `.env.example` | Publishable key, secret key, optional Turnstile and `SITE_URL`. |
| `src/lib/supabase.js` | Browser client. Returns null when public env vars are missing. |
| `src/lib/result.js` | `ok` / `fail` / `fromSupabase`. |
| `src/lib/validation.js` | Text, email, Bangladesh phone, path, campaign, consent, honeypot. |
| `src/data/catalogueImport.js` | Maps source-confirmed `PROJECTS` to rows. No units, prices, or news. Handover stays `handover`. |
| `.gitignore` | Ignores `.env` and `.env.*`, keeps `.env.example`. |
| `package.json` | `@supabase/supabase-js`. Scripts `test`, `import:data`, `write:seed` point at files that do not exist. |
| `public/images/` | Placeholder image added. |

Empty directories (no files): `src/admin/pages`, `src/admin/components`, `src/server/handlers`, `src/services`, `src/contexts`. Git does not track them.

Not started: `api/`, `scripts/`, `tests/`, admin routes, form submission, dynamic page data. `vercel.json` still rewrites every path to `index.html`.

Public forms still show a demo timeout and never send data: `ContactForm`, `ProjectEnquiryForm`, `LandownerForm`, `CareerApplicationForm`, `HandoverForm`. There is no site-visit form and no consent checkbox. `useFormValidation` clears `submitting` before `onSubmit` and does not await it.

## SQL migration status

File is one migration, `20261207140000_init.sql`. Do not replace it. It has not been applied.

Present and in good shape:

- Tables: `profiles`, `projects`, `project_media`, `project_documents`, `project_amenities`, `units`, `news_posts`, `career_positions`, `leads`, `lead_activities`, `site_visit_requests`, `contact_messages`, `brochure_requests`, `job_applications`, `landowner_proposals`, `activity_logs`, plus `rate_limit_events` and `pending_uploads`.
- Roles: `super_admin`, `admin`, `editor`, `sales_manager`, `sales_agent`, `hr_manager`, `viewer`.
- Helpers `current_profile_role`, `is_active_staff`, `has_role`, `can_edit_content`, `can_manage_sales`, `can_work_sales`, `can_manage_hr`, `is_privileged_admin` are `SECURITY DEFINER` with `search_path = public`, so policies do not recurse through `profiles` RLS.
- RLS enabled and forced on every public table. Anon can select published catalogue rows only. No anon insert grant. Audit log has a select policy for privileged admins and a trigger that rejects update/delete. `log_activity` is revoked from `anon` and `authenticated`.
- Profile trigger blocks self role changes. An `admin` cannot assign `admin` or `super_admin`. `promote_initial_super_admin(email)` is revoked from staff and refuses to run once an active super admin exists.
- Sales agents may update only unit availability (`enforce_unit_change`). Lead policies limit agents to assigned rows. Exact duplicate units are blocked by `unique (project_id, block, unit_number)` with `block` default `''`.
- Buckets: `public-project-media` (public), `public-documents` (private, anon read only when a published document row matches), `private-applications`, `private-business-documents`. No client insert policy on resumes.

Fix these in the same file before applying. Do not add a second migration for them unless this file has already been applied.

1. `handle_new_user` inserts `role = viewer`, `is_active = true`. A public signup would pass `is_active_staff()` and read unpublished projects and staff profiles. New profiles should be inactive until promoted. Keep Auth sign-ups disabled in the Supabase dashboard as well.
2. `project_documents` audits deletes, but there is no delete policy and no `DELETE` grant for `authenticated`. Editors are supposed to manage documents. Storage delete for `public-documents` allows only `is_privileged_admin()`, so a table delete and a file delete do not match.
3. Unit identity is case- and whitespace-sensitive. `A-101` and `a-101` are both allowed. Add a normalize-on-write trigger and a unique index on `(project_id, lower(block), lower(unit_number))`, plus a non-blank unit number check.
4. `guard_lead` forces `lead_status = 'new'` only when `auth.uid()` is not null. The service-role API can insert another status. Force `new` on every insert.
5. Sales agents can update site visits, including status, when `assigned_to` is themselves or null (`site_visits_update`). The plan limits agents to assigned leads and unit availability. Restrict confirm/close to sales managers.
6. Staff who can update `contact_messages`, `landowner_proposals`, or `job_applications` can rewrite the original submission, including `resume_path`. Lock content columns and allow status (and landowner `assigned_to`) only.
7. `FORCE ROW LEVEL SECURITY` is on `profiles`, and there is no delete policy. Deleting `auth.users` can fail the cascade for `supabase_auth_admin`. Add a delete policy for that role only if the role exists.
8. `promote_initial_super_admin` does not write `activity_logs`. `log_activity` should reject calls when `pg_trigger_depth()` is 0 so a later execute grant cannot forge rows.
9. `resume_path` is unconstrained. Expected shape is a server-chosen object path under `resumes/`, with no `..`.

Local validation still required: apply the file on Postgres 15+ with stub `auth` and `storage` schemas and roles `anon`, `authenticated`, and `service_role`. Do not apply it to production from this repo.

## Security status

| Item | Status |
| --- | --- |
| Browser uses publishable key only | Client helper done. No secret in `src/`. |
| Service role stays on the server | No server code yet. `.env.example` documents `SUPABASE_SECRET_KEY` without `VITE_`. |
| RLS on exposed tables | Written, not executed or tested. |
| No public admin registration | No signup UI. Database still activates new users as viewers. See gap 1. |
| Private resumes | Bucket is private. No upload route yet. |
| Privileged SQL functions | `promote_initial_super_admin` and `log_activity` revoked from `authenticated`. Not tested. |

## Remaining work (original order)

1. Patch the nine SQL gaps in `20261207140000_init.sql`. Validate syntax locally. Do not claim it was applied.
2. `scripts/import-existing-data.mjs` for `npm run import:data` and `npm run write:seed`. Idempotent upsert by slug from `catalogueImport.js`. No demonstration apartments or news. Missing numbers stay null. Nothing marked `completed`.
3. Server handlers under `src/server/` and Vercel routes under `api/`. Public writes only: contact, project enquiry, site visit, brochure, handover, landowner, career application. Reject client-supplied roles, publication flags, and lead statuses. Honeypot, consent, rate limit via `rate_limit_events`, optional Turnstile. Resume upload through a service-role signed URL into `private-applications`, path stored in `pending_uploads`. Exclude `/api` from the `vercel.json` SPA rewrite.
4. Make `useFormValidation` await `onSubmit`. Add consent and honeypot fields. Add a site-visit form. Success copy for visits must say the visit was requested, not confirmed. When Supabase env is missing, keep the current local catalogue. When it is set, pages read the database and show errors. Do not fall back to demonstration apartments or demonstration news after a failed request.
5. Services in `src/services/` and hooks in `src/hooks/`. Pages must not query Supabase directly. Map database rows back to the existing project card shape. Apartment filters belong in the query string, with debounce and pagination for projects and units. Homepage branch count stays `BRANCHES.length`.
6. Admin under `/admin`, outside `RootLayout`. Login only. Dashboard via `dashboard_stats()`. Projects, units, leads, site visits, messages, brochures, careers, applications, landowners, news, staff, activity log. RLS is the authorization layer. Resume links are user-scoped signed URLs for HR.
7. `node --test` for validation, catalogue mapping, and submission handlers with a fake client. `npm run build` must pass.
8. Manual, after credentials exist: link the Supabase project, run the migration, disable public sign-up, create the first Auth user, run `select public.promote_initial_super_admin('email');`, run the import, set Vercel env vars from `.env.example`.

## Tests performed

None. The migration was not executed. `npm test` and `npm run build` were not run in this session.
