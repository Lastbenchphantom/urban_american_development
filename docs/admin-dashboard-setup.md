# Admin dashboard and Supabase setup

The staff console is available at `/admin`. It uses the existing Supabase browser client and database RLS policies. It is a React + Vite application; do not add Next.js server helpers or `@supabase/ssr`.

## Current project configuration

- Supabase project: `dtptiblguhtoulvnmixo`
- Vercel project: `urban-american-development`
- Browser client variables in Vercel:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_PUBLISHABLE_KEY`
- These variables are configured for Production, Preview and Development.
- The first existing Supabase Auth profile has been provisioned as an active `super_admin`. Sign in at `/admin` using that existing Supabase Auth email and password. No password is stored in this repository. Use Supabase Auth password recovery if needed.

## Included dashboard features

- Email/password staff sign-in; no public sign-up.
- Active staff profile and role check.
- Overview counts from `public.dashboard_stats()`.
- Project create, edit, publish/unpublish and delete.
- Apartment/unit create, edit, publish/unpublish and delete.
- Project amenity create and delete.
- Enquiry review and site-visit status management.
- Database RLS policies enforce access; hiding a button is not the security boundary.

## Database migrations

The following forward-only migrations have been applied to the connected project and are tracked in `supabase/migrations`:

1. `20261211015251_extend_staff_role_enum.sql`
2. `20261211015304_align_existing_schema_with_property_admin.sql`
3. `20261211015351_add_public_form_rate_limits.sql`
4. `20261211015409_create_private_career_resume_bucket.sql`
5. `20261211015547_add_catalogue_metadata_columns.sql`
6. `20261211015642_protect_staff_profile_privileges.sql`

The legacy `profiles`, `projects`, `leads`, and `audit_logs` tables were preserved. New property tables and compatible columns were added; no existing rows were deleted. The existing single lead row was retained.

The 15 source-confirmed catalogue projects from `src/data/projects.js` were imported as published projects. No apartment inventory, prices, availability, or demonstration news were invented or seeded. The Apartment Finder will remain empty until staff enter verified units in the dashboard.

## Public forms and private resumes

Public Contact, Project Enquiry, Landowner, Handover, and Career forms submit to the Supabase Edge Function `submit-public-form`. The function validates input and consent, applies a per-IP rate limit, and writes submissions to `public.leads`. It uses Supabase-managed Edge Function secrets on the server; no service-role or secret key is placed in Vercel browser variables or frontend source.

Career resumes (PDF, DOC, DOCX, maximum 5 MB) are uploaded to the private `career-resumes` Storage bucket. They are not publicly readable. A staff-only signed-download workflow should be added before staff need to retrieve uploaded CVs.

The Edge Function allows the Vercel `urban-american-development*.vercel.app` origins. If a custom domain is attached later, add it to the function's origin allowlist and redeploy.

## Roles

- `super_admin`: full staff and content administration.
- `admin`: operational administration; cannot assign privileged roles.
- `editor`: project, apartment and amenity content management.
- `sales_manager`, `sales_agent`: sales lead and site-visit access.
- `hr_manager`: reserved for a future HR module.
- `viewer`: read-only staff access.

## Important catalogue behavior

- Only projects with `is_published = true` appear in the public catalogue.
- Only units that are published, whose parent project is published, and whose availability is not `off_market` appear in the Apartment Finder.
- Prices are optional. Leave them blank unless approved for public display.
- Handover projects remain labelled `handover`; they are not automatically labelled completed.
- The existing demonstration apartment dataset is shown only when the database client is unavailable or the query fails, with explicit demo copy. Do not treat it as real inventory.

## Production verification checklist

- Confirm the latest Vercel production deployment is Ready.
- Sign in at `/admin` with the provisioned Supabase Auth account.
- Create and publish a test project, then verify it appears on `/projects`.
- Create a test unit only when the company has verified the unit details.
- Submit each public form from the live domain and verify it appears in Enquiries.
- Test lower-privilege staff accounts and confirm they cannot elevate their own role.
- Enable Supabase leaked-password protection in Auth settings.
- Review remaining Supabase security/performance advisories before production launch.
