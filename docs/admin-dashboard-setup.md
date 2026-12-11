# Admin dashboard setup

The staff console is available at `/admin`. It uses the existing Supabase browser client and the database tables/RLS policies in the initial schema.

## Included in this first admin release

- Email/password staff sign-in (no public sign-up).
- Staff profile and active-account check.
- Project create, edit, publish/unpublish and delete.
- Apartment/unit create, edit, publish/unpublish and delete.
- Project amenity create and delete.
- Sales views for customer enquiries and site visit requests, including visit-status updates.
- Overview counts from `public.dashboard_stats()`.

## Required deployment configuration

Set these Vite environment variables in the deployment project:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Never put a Supabase secret/service-role key in a `VITE_*` variable or browser code.

## Database setup

1. Review and apply the existing initial schema migration `supabase/migrations/20261207140000_init.sql` to a fresh Supabase project. It was previously prepared but not confirmed applied. Review it against the current Supabase project before applying; do not blindly re-run it against a database that already has objects.
2. Apply `supabase/migrations/20261211100000_protect_profile_privileges.sql` after the initial schema. It prevents a staff member from changing their own role or reactivating their account through the profile update policy.
3. Create the first administrator in Supabase Authentication (invite/create the staff user's email and set a secure password).
4. In the Supabase SQL editor, create the corresponding profile. Replace the example email and name:

```sql
insert into public.profiles (id, full_name, email, role, is_active)
select id, 'Company Administrator', email, 'super_admin', true
from auth.users
where lower(email) = lower('admin@example.com')
on conflict (id) do update
set full_name = excluded.full_name,
    email = excluded.email,
    role = 'super_admin',
    is_active = true;
```

Run this as a trusted database administrator. Do not expose SQL editor access to ordinary staff. Add subsequent staff profiles with the least-privileged role needed.

## Roles used by the dashboard

- `super_admin`, `admin`, `editor`: project, apartment and amenity content management.
- `sales_manager`, `sales_agent`: sales enquiry and site-visit access according to the database RLS policies.
- Other roles are read-only or department-specific; the dashboard does not grant permissions by hiding controls alone. PostgreSQL RLS remains the enforcement boundary.

## Important behavior

- A project is only visible to public catalogue queries when `is_published = true`.
- An apartment is only visible to public inventory queries when it is published, its parent project is published, and its availability is not `off_market`.
- The public catalogue must not treat an apartment as available merely because a record exists. Keep availability current and approved by the company.
- Apartment prices are optional. Leave them blank when the company does not approve public price display.
- Project cover image currently accepts a URL. A private media upload workflow and signed document access should be added before storing confidential files.
- Deleting a project with linked apartment units or documents may be rejected by database foreign-key constraints. Archive/unpublish it instead where records must be retained.

## Verification checklist before production

- Apply/review migrations in a non-production Supabase project first.
- Create a test super-admin and test lower-privilege staff accounts.
- Verify that unauthorised users cannot access `/admin` data through direct Supabase requests.
- Verify project/unit CRUD, duplicate unit protection, publication visibility and site-visit status changes.
- Confirm website public pages read published database records; static legacy catalogue fallback remains available when Supabase is not configured.
- Configure production environment variables and run build/lint/tests before deployment.
