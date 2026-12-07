# Backend implementation plan

Assessment of the existing Urban American Development website and the plan used to connect it to Supabase. This document was written from the repository as it existed before backend files were added. Implementation follows this plan; it does not replace the public site.

## Existing stack

- React 19, Vite 8, Tailwind CSS 4, JavaScript/JSX only
- React Router 7 (`src/app/router.jsx`), single `RootLayout` for public pages
- Lucide React icons
- Vercel config: `vercel.json` rewrites every path to `index.html` (this must exclude `/api` so serverless functions can run)
- No TypeScript application code, no existing API routes, no database client
- Environment: no `.env` files; `.gitignore` does not yet ignore `.env`

## Public routes

| Path | Component | Data source today |
| --- | --- | --- |
| `/` | `HomePage` | `PROJECTS` (featured = first four ongoing). News block is empty. Stats are literal strings. |
| `/about` | `AboutPage` | Static copy |
| `/leadership` | `LeadershipPage` | `src/data/leadership.js` |
| `/projects` | `ProjectsPage` | Client filter of `PROJECTS` by name, location, category |
| `/projects/:slug` | `ProjectDetailPage` | `getProjectBySlug`. Gallery map is hardcoded URLs. Enquiry form is a demo timeout. |
| `/apartments` | `ApartmentFinderPage` | `DEMONSTRATION_UNITS` in `src/data/apartments.js` |
| `/landowner-partnership` | `LandownerPartnershipPage` | `LandownerForm` demo timeout |
| `/handover` | `HandoverPage` | `HandoverForm` demo timeout |
| `/news` | `NewsPage` | `NEWS` demonstration articles |
| `/news/:slug` | `NewsDetailPage` | `getArticleBySlug` |
| `/csr` | `CSRPage` | Static copy |
| `/careers` | `CareersPage` | No openings. `CareerApplicationForm` demo timeout. File input does not upload. |
| `/contact` | `ContactPage` | `ContactForm` demo timeout. Branch facts from `src/data/branches.js` |
| `/privacy`, `/terms` | Static pages | Static copy |
| `/search` | `SearchPage` | Filters `PROJECTS` and `NEWS`. The search box does not write the `q` query param. |
| `*` | `NotFoundPage` | Static |

There is no `/admin` route.

## Central data files

- `src/data/projects.js` — 16 projects. `sourceConfirmed: true` for every record. Categories: `ongoing` (9), `upcoming` (4), `handover` (2). Comments state that status is not "completed" or "sold out". Several brochure and image URLs point at `https://urbanbd.com/...`. Mortuza Garden has no image and an inaccessible detail page. Prices are absent.
- `src/data/apartments.js` — explicitly demonstration inventory. `sourceConfirmed: false`. No prices. Must not be imported as real units.
- `src/data/news.js` — four articles flagged `demonstration: true` and `sourceConfirmed: false`. Must not be imported as published company news.
- `src/data/careers.js` — `hasOpenings: false`. A 2018 vacancy is historical and expired. No positions to import.
- `src/data/branches.js`, `leadership.js`, `faqs.js`, `navigation.js` — company facts and chrome. They stay in the frontend. Branch count in the homepage stats should come from `BRANCHES.length` (5), not a new database table.
- `src/lib/constants.js` — site name and default meta tags.

## Forms

All five forms (`ContactForm`, `ProjectEnquiryForm`, `LandownerForm`, `CareerApplicationForm`, `HandoverForm`) validate in the browser and then wait 800ms before showing a message that nothing was sent. `useFormValidation` calls `onSubmit` synchronously and clears `submitting` first, so it cannot represent a real request.

There is no site-visit form and no consent checkbox. Those are added in the existing visual language. A site-visit success message must say the visit was requested, not confirmed.

## Search and filtering

- Projects: in-memory name/location search and category select (`ongoing`, `upcoming`, `handover`).
- Apartments: project, bedrooms, size range, sort. The page copy says the rows are demonstration data.
- News: title/summary search and category.
- Global search: project and news text match against the `q` parameter.

Database-backed pages keep these controls, sync apartment filters to the query string, debounce search, and paginate project and unit lists.

## Assets and layout

- `public/` contains `favicon.svg`, `icons.svg`, `robots.txt`, `sitemap.xml`. Project cards fall back to `/images/placeholder-project.svg`, which is not in the repo. Add that placeholder so image errors have a real target.
- Layout: `Header`, `Footer`, `RootLayout`, `Container`, `Breadcrumbs`.
- UI: `Button`, `Input`, `Select`, `Textarea`, `Modal`, `EmptyState`, `LoadingState`, `StatusBadge`, `SectionHeading`, `Accordion`.
- Admin screens reuse these pieces and the navy/slate palette in `src/index.css`. `Button` does not implement `asChild`; existing public pages pass it anyway. Leave that public behavior in place.

## Deployment

- `npm run build` is `vite build`.
- `vercel.json` SPA rewrite would swallow `/api/*` unless the source excludes `api`.
- Server code stays JavaScript under `/api`, suitable for Vercel Node functions. No Supabase Edge Functions. No Next.js.

## Integration approach

1. Supabase PostgreSQL, Auth, Storage, and RLS, with SQL migrations in `supabase/migrations`.
2. Browser client in `src/lib/supabase.js` using only the publishable key.
3. Service modules under `src/services` and hooks under `src/hooks`. Pages do not run ad-hoc queries.
4. Public writes go to `/api/*`. Those functions use `SUPABASE_SECRET_KEY` and reject client-supplied roles, publication flags, and lead statuses.
5. When `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are missing, public pages keep reading the local catalogue so the site still renders. When they are set, pages read the database and surface errors. They do not silently fall back to demonstration apartments or demonstration news after a failed request.
6. Demonstration apartments and demonstration news are not seeded. Source-confirmed projects, their public image URLs, brochure URLs, and stated specifications are seeded idempotently by slug. Missing numbers stay null. Nothing is marked `completed`. Handover stays `handover` because the catalogue does not call those projects completed. `project_status` therefore allows `upcoming`, `ongoing`, `handover`, and `completed` (the last value is for a later staff decision).
7. Extra catalogue columns (`facing`, `building_height_label`, `units_summary`, `unit_sizes_summary`, `shops_summary`, `shop_sizes_summary`, `parking_summary`, `verification_notes`) preserve wording the public project page already shows. They are not invented amenities or prices.
8. Admin lives under `/admin` with its own layout, outside `RootLayout`. There is no public registration. The first super admin is promoted with SQL after a user exists in Supabase Auth.
9. Future land, entitlement, finance, and construction modules are not built. Projects and units are standalone records so those modules can be added later.

## Access model (summary)

- Anonymous: read published projects, media, published documents, amenities, published units, published news, and active jobs. No inserts.
- `viewer`: read staff-visible catalogue data. No CRM, HR, or role changes.
- `editor`: manage projects, media, documents, amenities, news.
- `sales_agent`: read and update leads assigned to them, and update unit availability only.
- `sales_manager`: CRM, site visits, contact messages, landowner proposals, assignment.
- `hr_manager`: positions, applications, private resumes.
- `admin`: operational data and non-privileged staff role changes.
- `super_admin`: including privileged roles.
- Deactivated profiles fail `is_active_staff()` and lose staff policies.
- Audit log rows are insert-only through definer triggers and cannot be updated or deleted.

## What will not be claimed

Supabase credentials are not in this repository. Migrations, RLS tests, and the import script are written so they can be run after the project is linked. A successful production connection is not assumed.
