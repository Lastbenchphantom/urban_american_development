# Urban American Development Company Ltd. website

A responsive company website for Urban American Development Company Ltd. (UADCL), built with React 19, Vite, Tailwind CSS 4, React Router, Supabase, and Vercel.

## Features

- Company profile, leadership, CSR, careers, news, and contact pages
- Searchable project catalogue and project detail pages
- Apartment catalogue UI (clearly marked as sample data until live unit inventory is supplied)
- Project enquiry, contact, landowner, handover, career-interest, and site-visit forms
- Server-side form validation, privacy consent, honeypot spam check, rate limiting, and server-only Supabase credentials
- Supabase schema and row-level security migration
- Source-confirmed project catalogue import script

## Local development

    npm ci
    cp .env.example .env
    npm run dev

## Required environment variables

Set these in local .env and in Vercel:

- VITE_SUPABASE_URL — Supabase project URL (browser-readable)
- VITE_SUPABASE_PUBLISHABLE_KEY — Supabase publishable key (browser-readable)
- SUPABASE_URL — same Supabase project URL for server functions
- SUPABASE_SECRET_KEY — Supabase secret/service key; server only, never prefix with VITE_

Optional:

- SITE_URL — canonical website origin for API origin checks
- VITE_TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY — reserved for Cloudflare Turnstile integration

Do not commit .env files or expose SUPABASE_SECRET_KEY to the browser.

## Supabase setup

1. Create or select the Supabase project.
2. Disable public Auth sign-ups. The database creates new profiles inactive by default.
3. Review and apply supabase/migrations/20261207140000_init.sql in the Supabase SQL editor.
4. Create the first staff Auth user, then promote it from the SQL editor with: select public.promote_initial_super_admin('staff@example.com');
5. Configure the four required environment variables in Vercel.
6. Run npm run import:data once to import source-confirmed projects, media, and brochure links.

The migration has not been applied to any production database by this repository. Review it before applying it to your Supabase project.

## Data integrity

- Project catalogue records are based on the source-confirmed company website information in src/data/projects.js.
- Sample apartment units are not real availability and are not imported.
- Demonstration news is not imported or presented as verified company announcements.
- Prices, completion claims, live inventory, and availability are not invented.
- Career submissions collect application details; CV upload is not enabled. Applicants are directed to email their CV to hrd@urbanbd.com.
- A site-visit form creates a request only; it does not confirm an appointment.

## Commands

    npm run dev
    npm run build
    npm run lint
    npm test
    npm run import:data
    npm run write:seed

npm run write:seed generates supabase/seed.generated.sql from the source-confirmed project catalogue without connecting to Supabase.

## Staff administration

- Staff sign-in: /admin/login
- Workspace: /admin
- Sections: projects, leads, units, news, staff, contact messages, landowner proposals, career applications, site visits, brochure requests, and activity log.
- Access is controlled by Supabase Auth profiles and database RLS. Creating an Auth user alone does not grant staff access.
- Staff accounts are not self-registered. The first super administrator must be promoted using the SQL function described above.

The admin workspace requires the migration and public Supabase environment variables. It cannot be used in an unconfigured local preview.

## Deployment checklist

- [ ] Apply and verify the SQL migration in Supabase.
- [ ] Promote the first super administrator.
- [ ] Add the required environment variables to Vercel (Production, Preview, and Development as appropriate).
- [ ] Import the source-confirmed project catalogue.
- [ ] Verify contact and enquiry submissions arrive in the intended tables.
- [ ] Verify staff role restrictions with test accounts for each role.
- [ ] Verify project images, brochures, and private storage access.
- [ ] Confirm the canonical domain, redirects, and SEO metadata.
