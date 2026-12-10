# Backend implementation handover

Updated 2026-12-10 on branch feat/production-backend.

## Implemented

- Vercel serverless endpoint at api/submit.js for contact, project enquiry, landowner, handover, career-interest, and site-visit submissions.
- Server-side request checks: origin allowlist, body size, required consent, Bangladesh phone/email validation, honeypot spam detection, published-project lookup, and per-email/IP rate limiting.
- Public forms call the API and display the actual response; there are no simulated success timeouts. Site visits are described as requests, not confirmed appointments.
- Auth provider, staff login, protected /admin workspace, dashboard stats, and management pages for projects, leads, apartment units, news, staff, contact messages, landowner proposals, career applications, site visits, brochure requests, and activity logs.
- Public catalogue services and hooks for projects, units, news, and active career positions. Local project data is used only when Supabase is not configured; configured query failures are surfaced.
- Dynamic project media and private brochure signed URLs.
- Search query is synchronized with the q URL parameter. Home page has a latest-news preview.
- Idempotent source-catalogue import script, SQL seed generation, 17 automated tests, updated setup documentation.
- Fixed the site-visit update policy in the existing migration. The other security corrections listed below were already present in the migration when this branch was inspected.
- Updated React Router dependencies; npm audit reports zero known vulnerabilities.

## Migration status

The single migration remains supabase/migrations/20261207140000_init.sql. It has not been applied to a live database.

Security properties covered by the migration include:
- New Auth profiles are inactive until explicit administrator promotion.
- Project-document delete access matches editor permissions.
- Unit identity is normalized and case-insensitively unique.
- Every inserted lead starts with status new.
- Only sales managers and administrators can update site-visit status.
- Contact, landowner, and career application original-submission content is locked against staff rewriting.
- Resume object paths are constrained to server-generated resumes UUID filenames.
- Audit logs cannot be forged by direct calls; initial super-admin promotion is audited.
- RLS is enabled and forced for application tables; public intake uses the server-only secret key.

## Validation performed

- Dependency installation completed.
- Production Vite build passes.
- ESLint passes.
- Automated test suite passes: 17 tests.
- npm audit reports zero vulnerabilities.
- The build emits a non-blocking large-chunk warning; code splitting remains a performance improvement.

## Required external setup

The Vercel project currently has no Supabase environment variables, and no database credentials were present during this implementation. The project therefore cannot yet accept live submissions or authenticate staff.

1. Review and apply the migration in the intended Supabase project.
2. Create the first staff Auth user in the Supabase dashboard, then run the documented promote_initial_super_admin SQL function for that exact email.
3. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in Vercel.
4. Set SUPABASE_URL and SUPABASE_SECRET_KEY in Vercel. Keep the secret key server-only.
5. Set SITE_URL to the canonical production origin.
6. Run npm run import:data with the server-side Supabase variables available.
7. Verify public form inserts, role-specific admin actions, private storage access, and production domain routing.

No production database migration or production deployment was performed. Public forms intentionally return a service-unavailable message until server credentials are configured.

## Known scope limitations

- CV upload is not enabled. The career form saves application details and directs applicants to email their CV to hrd@urbanbd.com.
- Apartment inventory remains sample data when Supabase is not configured. It is never imported as real availability.
- News demo articles remain explicitly labelled as samples when the local fallback is active. No demo news is imported.
- Admin resource pages provide core list/status editing. Advanced rich-text editing, media upload workflows, lead-activity timelines, and staff invitation workflows remain future enhancements.
- Turnstile variables are documented as optional but the widget integration is not active.
