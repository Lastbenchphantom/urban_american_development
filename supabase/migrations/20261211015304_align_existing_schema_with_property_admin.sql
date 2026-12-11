-- Forward-only compatibility migration: preserve legacy records and tables.
alter table public.profiles
  add column if not exists phone text,
  add column if not exists department text,
  add column if not exists avatar_url text;
alter table public.profiles alter column is_active set default false;

alter table public.projects
  add column if not exists short_description text,
  add column if not exists project_type text not null default 'residential',
  add column if not exists project_status text not null default 'upcoming',
  add column if not exists address text,
  add column if not exists city text,
  add column if not exists district text,
  add column if not exists total_floors integer,
  add column if not exists total_apartments integer,
  add column if not exists map_latitude numeric(9,6),
  add column if not exists map_longitude numeric(9,6),
  add column if not exists cover_image_path text,
  add column if not exists featured boolean not null default false,
  add column if not exists is_published boolean not null default false,
  add column if not exists meta_title text,
  add column if not exists meta_description text,
  add column if not exists created_by uuid references public.profiles(id) on delete set null,
  add column if not exists updated_by uuid references public.profiles(id) on delete set null;

update public.projects
set project_status = case category::text
      when 'ongoing' then 'ongoing' when 'upcoming' then 'upcoming'
      when 'handover' then 'handover' else 'upcoming' end,
    is_published = (publish_status::text = 'published'),
    project_type = 'residential',
    cover_image_path = coalesce(cover_image_path, image_url),
    short_description = coalesce(short_description, left(description, 240)),
    total_floors = case when storied ~ '^[0-9]+' then substring(storied from '^[0-9]+')::integer else total_floors end;

alter table public.projects add constraint projects_project_status_check
  check (project_status in ('upcoming','ongoing','handover','completed')) not valid;
alter table public.projects add constraint projects_project_type_check
  check (project_type in ('residential','mixed_use','commercial','other')) not valid;
alter table public.projects validate constraint projects_project_status_check;
alter table public.projects validate constraint projects_project_type_check;

alter table public.leads
  add column if not exists whatsapp_number text,
  add column if not exists lead_type text,
  add column if not exists source_page text,
  add column if not exists source_campaign text,
  add column if not exists preferred_contact_method text not null default 'phone',
  add column if not exists consent boolean not null default true,
  add column if not exists lead_status text,
  add column if not exists assigned_to uuid references public.profiles(id) on delete set null,
  add column if not exists next_follow_up_at timestamptz;

update public.leads set
  lead_type = coalesce(lead_type, case source::text
    when 'project_enquiry' then 'project_enquiry' when 'landowner' then 'landowner'
    when 'handover' then 'handover' when 'career' then 'career' else 'contact' end),
  lead_status = coalesce(lead_status, case status::text
    when 'new' then 'new' when 'in_progress' then 'contacted'
    when 'closed' then 'lost' else 'new' end);
alter table public.leads alter column lead_type set not null;
alter table public.leads alter column lead_status set not null;
alter table public.leads add constraint leads_lead_type_check
  check (lead_type in ('project_enquiry','contact','site_visit','brochure','landowner','handover','career')) not valid;
alter table public.leads add constraint leads_lead_status_check
  check (lead_status in ('new','contacted','qualified','site_visit','offer','booking','won','lost')) not valid;
alter table public.leads validate constraint leads_lead_type_check;
alter table public.leads validate constraint leads_lead_status_check;

create table public.units (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete restrict,
  unit_number text not null, block text not null default '', floor integer, bedrooms integer, bathrooms integer,
  area_sqft numeric(10,2), orientation text, parking_available boolean, price numeric(14,2), description text,
  availability_status text not null default 'available', is_published boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  constraint units_identity_unique unique(project_id,block,unit_number),
  constraint units_availability_check check (availability_status in ('available','reserved','sold','allocated','off_market')),
  constraint units_number_present check (char_length(btrim(unit_number)) > 0)
);
create unique index units_normalized_identity_idx on public.units(project_id,lower(block),lower(unit_number));
create index units_project_idx on public.units(project_id,is_published);

create table public.project_amenities (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null, description text, display_order integer not null default 0
);
create index project_amenities_project_idx on public.project_amenities(project_id,display_order);

create table public.site_visit_requests (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  full_name text not null, phone text not null, email text not null,
  preferred_date date, preferred_time text, additional_message text,
  consent boolean not null default true, status text not null default 'requested',
  assigned_to uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  constraint site_visits_status_check check (status in ('requested','confirmed','rejected','completed','cancelled'))
);
create index site_visits_status_idx on public.site_visit_requests(status,created_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path=public as $$
begin new.updated_at=now(); return new; end $$;
create trigger units_set_updated_at before update on public.units for each row execute function public.set_updated_at();
create trigger site_visits_set_updated_at before update on public.site_visit_requests for each row execute function public.set_updated_at();

create or replace function public.dashboard_stats()
returns jsonb language sql stable security invoker set search_path=public as $$
 select jsonb_build_object(
 'projects_total',(select count(*) from public.projects),
 'projects_published',(select count(*) from public.projects where is_published),
 'units_total',(select count(*) from public.units),
 'units_available',(select count(*) from public.units where availability_status='available'),
 'leads_new',(select count(*) from public.leads where lead_status='new'),
 'site_visits_pending',(select count(*) from public.site_visit_requests where status='requested'))
$$;

drop policy projects_public_read_published on public.projects;
drop policy projects_staff_insert on public.projects;
drop policy projects_staff_update on public.projects;
drop policy projects_admin_delete on public.projects;
drop policy leads_staff_select on public.leads;
drop policy leads_staff_update on public.leads;
drop policy profiles_select_own_or_staff on public.profiles;
drop policy profiles_admin_update_all on public.profiles;
drop policy audit_logs_elevated_select on public.audit_logs;

create policy projects_public_published_select on public.projects
for select to anon, authenticated using (is_published=true);
create policy projects_staff_select on public.projects
for select to authenticated using (public.is_active_staff());
create policy projects_content_insert on public.projects
for insert to authenticated with check (public.staff_has_role(array['super_admin','admin','editor']::public.staff_role[]));
create policy projects_content_update on public.projects
for update to authenticated using (public.staff_has_role(array['super_admin','admin','editor']::public.staff_role[]))
with check (public.staff_has_role(array['super_admin','admin','editor']::public.staff_role[]));
create policy projects_content_delete on public.projects
for delete to authenticated using (public.staff_has_role(array['super_admin','admin']::public.staff_role[]));

alter table public.units enable row level security;
alter table public.project_amenities enable row level security;
alter table public.site_visit_requests enable row level security;

create policy units_public_published_select on public.units for select to anon, authenticated
using (is_published=true and availability_status<>'off_market'
and exists(select 1 from public.projects p where p.id=project_id and p.is_published=true));
create policy units_staff_select on public.units for select to authenticated using (public.is_active_staff());
create policy units_content_insert on public.units for insert to authenticated
with check (public.staff_has_role(array['super_admin','admin','editor']::public.staff_role[]));
create policy units_content_update on public.units for update to authenticated
using (public.staff_has_role(array['super_admin','admin','editor']::public.staff_role[]))
with check (public.staff_has_role(array['super_admin','admin','editor']::public.staff_role[]));
create policy units_content_delete on public.units for delete to authenticated
using (public.staff_has_role(array['super_admin','admin']::public.staff_role[]));

create policy amenities_public_select on public.project_amenities for select to anon, authenticated
using (exists(select 1 from public.projects p where p.id=project_id and p.is_published=true));
create policy amenities_staff_select on public.project_amenities for select to authenticated using (public.is_active_staff());
create policy amenities_staff_insert on public.project_amenities for insert to authenticated
with check (public.staff_has_role(array['super_admin','admin','editor']::public.staff_role[]));
create policy amenities_staff_delete on public.project_amenities for delete to authenticated
using (public.staff_has_role(array['super_admin','admin','editor']::public.staff_role[]));

create policy profiles_select_own_or_staff on public.profiles for select to authenticated
using (id=auth.uid() or public.is_active_staff());
create policy profiles_privileged_update on public.profiles for update to authenticated
using (public.staff_has_role(array['super_admin','admin']::public.staff_role[]))
with check (public.staff_has_role(array['super_admin','admin']::public.staff_role[]));

create policy leads_staff_select on public.leads for select to authenticated using (public.is_active_staff());
create policy leads_staff_update on public.leads for update to authenticated
using (public.staff_has_role(array['super_admin','admin','sales_manager','sales_agent']::public.staff_role[]))
with check (public.staff_has_role(array['super_admin','admin','sales_manager','sales_agent']::public.staff_role[]));
create policy site_visits_staff_select on public.site_visit_requests for select to authenticated
using (public.staff_has_role(array['super_admin','admin','sales_manager','sales_agent']::public.staff_role[]));
create policy site_visits_staff_update on public.site_visit_requests for update to authenticated
using (public.staff_has_role(array['super_admin','admin','sales_manager','sales_agent']::public.staff_role[]))
with check (public.staff_has_role(array['super_admin','admin','sales_manager','sales_agent']::public.staff_role[]));

revoke all on function public.handle_new_user() from public,anon,authenticated;
revoke all on function public.is_active_staff() from public,anon;
revoke all on function public.staff_has_role(public.staff_role[]) from public,anon;
grant execute on function public.is_active_staff() to authenticated;
grant execute on function public.staff_has_role(public.staff_role[]) to authenticated;
revoke all on function public.dashboard_stats() from public,anon;
grant execute on function public.dashboard_stats() to authenticated;
