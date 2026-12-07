-- Urban American Development initial schema, authorization, and storage policies.
-- Public form inserts are not granted. The serverless API uses the secret key.

create extension if not exists pgcrypto;

alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Roles
-- ---------------------------------------------------------------------------

create type public.staff_role as enum (
  'super_admin',
  'admin',
  'editor',
  'sales_manager',
  'sales_agent',
  'hr_manager',
  'viewer'
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  phone text,
  role public.staff_role not null default 'viewer',
  department text,
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_phone_length check (phone is null or char_length(phone) <= 30),
  constraint profiles_name_length check (char_length(full_name) <= 160)
);

create index profiles_role_active_idx on public.profiles (role) where is_active;
create index profiles_email_idx on public.profiles (lower(email));

-- ---------------------------------------------------------------------------
-- Authorization helpers. SECURITY DEFINER reads profiles directly so policies
-- that call these functions do not recurse through profiles RLS.
-- ---------------------------------------------------------------------------

create or replace function public.current_profile_role()
returns public.staff_role
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.profiles
  where id = auth.uid()
    and is_active = true
$$;

create or replace function public.is_active_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_profile_role() is not null
$$;

create or replace function public.has_role(allowed public.staff_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_profile_role() = any (allowed)
$$;

create or replace function public.can_edit_content()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_role(array['editor', 'admin', 'super_admin']::public.staff_role[])
$$;

create or replace function public.can_manage_sales()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_role(array['sales_manager', 'admin', 'super_admin']::public.staff_role[])
$$;

create or replace function public.can_work_sales()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_role(array['sales_agent', 'sales_manager', 'admin', 'super_admin']::public.staff_role[])
$$;

create or replace function public.can_manage_hr()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_role(array['hr_manager', 'admin', 'super_admin']::public.staff_role[])
$$;

create or replace function public.is_privileged_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_role(array['admin', 'super_admin']::public.staff_role[])
$$;

revoke all on function public.current_profile_role() from public, anon;
revoke all on function public.is_active_staff() from public, anon;
revoke all on function public.has_role(public.staff_role[]) from public, anon;
revoke all on function public.can_edit_content() from public, anon;
revoke all on function public.can_manage_sales() from public, anon;
revoke all on function public.can_work_sales() from public, anon;
revoke all on function public.can_manage_hr() from public, anon;
revoke all on function public.is_privileged_admin() from public, anon;

grant execute on function public.current_profile_role() to authenticated;
grant execute on function public.is_active_staff() to authenticated;
grant execute on function public.has_role(public.staff_role[]) to authenticated;
grant execute on function public.can_edit_content() to authenticated;
grant execute on function public.can_manage_sales() to authenticated;
grant execute on function public.can_work_sales() to authenticated;
grant execute on function public.can_manage_hr() to authenticated;
grant execute on function public.is_privileged_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Catalogue
-- handover is kept distinct from completed: the public catalogue calls those
-- projects handover and does not confirm completion.
-- ---------------------------------------------------------------------------

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  short_description text,
  description text,
  project_type text not null default 'residential',
  project_status text not null default 'upcoming',
  location text,
  address text,
  city text,
  district text,
  land_area text,
  total_floors integer,
  total_apartments integer,
  map_latitude numeric(9, 6),
  map_longitude numeric(9, 6),
  cover_image_path text,
  featured boolean not null default false,
  is_published boolean not null default false,
  meta_title text,
  meta_description text,
  facing text,
  building_height_label text,
  units_summary text,
  unit_sizes_summary text,
  shops_summary text,
  shop_sizes_summary text,
  parking_summary text,
  verification_notes text,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projects_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint projects_status_check check (project_status in ('upcoming', 'ongoing', 'handover', 'completed')),
  constraint projects_type_check check (project_type in ('residential', 'mixed_use', 'commercial', 'other')),
  constraint projects_floors_check check (total_floors is null or total_floors >= 0),
  constraint projects_apartments_check check (total_apartments is null or total_apartments >= 0),
  constraint projects_lat_check check (map_latitude is null or map_latitude between -90 and 90),
  constraint projects_lng_check check (map_longitude is null or map_longitude between -180 and 180)
);

create index projects_published_idx on public.projects (is_published, project_status);
create index projects_featured_idx on public.projects (featured) where is_published;
create index projects_city_idx on public.projects (city);
create index projects_name_idx on public.projects (name);

create table public.project_media (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  storage_path text not null,
  alt_text text,
  media_type text not null default 'image',
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint project_media_type_check check (media_type in ('image', 'video', 'construction'))
);

create index project_media_project_idx on public.project_media (project_id, display_order);

create table public.project_documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete restrict,
  title text not null,
  document_type text not null,
  storage_path text not null,
  version integer not null default 1,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_documents_type_check check (document_type in ('brochure', 'floor_plan', 'specification', 'other')),
  constraint project_documents_version_check check (version >= 1),
  unique (project_id, document_type, title, version)
);

create index project_documents_project_idx on public.project_documents (project_id, is_published);

create table public.project_amenities (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null,
  description text,
  display_order integer not null default 0
);

create index project_amenities_project_idx on public.project_amenities (project_id, display_order);

create table public.units (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete restrict,
  unit_number text not null,
  block text not null default '',
  floor integer,
  bedrooms integer,
  bathrooms integer,
  area_sqft numeric(10, 2),
  orientation text,
  parking_available boolean,
  price numeric(14, 2),
  description text,
  availability_status text not null default 'available',
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint units_identity_unique unique (project_id, block, unit_number),
  constraint units_availability_check check (
    availability_status in ('available', 'reserved', 'sold', 'allocated', 'off_market')
  ),
  constraint units_floor_check check (floor is null or floor >= 0),
  constraint units_bedrooms_check check (bedrooms is null or bedrooms >= 0),
  constraint units_bathrooms_check check (bathrooms is null or bathrooms >= 0),
  constraint units_area_check check (area_sqft is null or area_sqft >= 0),
  constraint units_price_check check (price is null or price >= 0),
  constraint units_number_present check (char_length(btrim(unit_number)) > 0)
);

create index units_project_idx on public.units (project_id, is_published);
create index units_filter_idx on public.units (bedrooms, bathrooms, availability_status);
create index units_area_idx on public.units (area_sqft);
-- Catches A-101 vs a-101 after the normalize trigger trims whitespace.
create unique index units_normalized_identity_idx
  on public.units (project_id, lower(block), lower(unit_number));

create table public.news_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  excerpt text,
  content text,
  cover_image_path text,
  category text,
  published_at timestamptz,
  is_published boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint news_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

create index news_published_idx on public.news_posts (is_published, published_at desc);

create table public.career_positions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  department text,
  employment_type text,
  location text,
  description text,
  requirements text,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint career_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint career_employment_check check (
    employment_type is null or employment_type in ('full_time', 'part_time', 'contract', 'internship')
  )
);

create index career_positions_active_idx on public.career_positions (is_active);

-- ---------------------------------------------------------------------------
-- CRM and private submissions
-- ---------------------------------------------------------------------------

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  phone text not null,
  whatsapp_number text,
  lead_type text not null,
  project_id uuid references public.projects (id) on delete set null,
  source_page text,
  source_campaign text,
  message text,
  preferred_contact_method text not null default 'phone',
  consent boolean not null,
  lead_status text not null default 'new',
  assigned_to uuid references public.profiles (id) on delete set null,
  next_follow_up_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint leads_consent_check check (consent),
  constraint leads_type_check check (
    lead_type in ('project_enquiry', 'contact', 'site_visit', 'brochure', 'landowner', 'handover', 'career')
  ),
  constraint leads_status_check check (
    lead_status in ('new', 'contacted', 'qualified', 'site_visit', 'offer', 'booking', 'won', 'lost')
  ),
  constraint leads_contact_method_check check (
    preferred_contact_method in ('phone', 'email', 'whatsapp', 'any')
  ),
  constraint leads_name_length check (char_length(full_name) between 1 and 120),
  constraint leads_message_length check (message is null or char_length(message) <= 4000)
);

create index leads_assigned_idx on public.leads (assigned_to);
create index leads_status_idx on public.leads (lead_status, created_at desc);
create index leads_project_idx on public.leads (project_id);
create index leads_follow_up_idx on public.leads (next_follow_up_at);
create index leads_email_created_idx on public.leads (lower(email), lead_type, created_at desc);

create table public.lead_activities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  activity_type text not null,
  body text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint lead_activities_type_check check (
    activity_type in ('note', 'status_change', 'assignment', 'follow_up', 'system')
  ),
  constraint lead_activities_body_length check (body is null or char_length(body) <= 4000)
);

create index lead_activities_lead_idx on public.lead_activities (lead_id, created_at desc);

create table public.site_visit_requests (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads (id) on delete set null,
  project_id uuid references public.projects (id) on delete set null,
  full_name text not null,
  phone text not null,
  email text not null,
  preferred_date date,
  preferred_time text,
  additional_message text,
  consent boolean not null default true,
  status text not null default 'requested',
  assigned_to uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint site_visits_status_check check (
    status in ('requested', 'confirmed', 'rejected', 'completed', 'cancelled')
  ),
  constraint site_visits_consent_check check (consent),
  constraint site_visits_message_length check (additional_message is null or char_length(additional_message) <= 4000)
);

create index site_visits_status_idx on public.site_visit_requests (status, created_at desc);
create index site_visits_assigned_idx on public.site_visit_requests (assigned_to);
create index site_visits_lead_idx on public.site_visit_requests (lead_id);

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  phone text,
  subject text,
  message text not null,
  department text,
  consent boolean not null,
  status text not null default 'new',
  created_at timestamptz not null default now(),
  constraint contact_status_check check (status in ('new', 'read', 'resolved')),
  constraint contact_consent_check check (consent),
  constraint contact_message_length check (char_length(message) between 1 and 4000)
);

create index contact_messages_status_idx on public.contact_messages (status, created_at desc);

create table public.brochure_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects (id) on delete set null,
  lead_id uuid references public.leads (id) on delete set null,
  full_name text not null,
  email text not null,
  phone text,
  consent boolean not null default true,
  created_at timestamptz not null default now(),
  constraint brochure_consent_check check (consent)
);

create index brochure_requests_project_idx on public.brochure_requests (project_id, created_at desc);

create table public.job_applications (
  id uuid primary key default gen_random_uuid(),
  position_id uuid references public.career_positions (id) on delete set null,
  full_name text not null,
  email text not null,
  phone text not null,
  cover_note text,
  resume_path text,
  consent boolean not null,
  application_status text not null default 'received',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint job_applications_status_check check (
    application_status in ('received', 'reviewing', 'shortlisted', 'rejected', 'hired')
  ),
  constraint job_applications_consent_check check (consent),
  constraint job_applications_cover_length check (cover_note is null or char_length(cover_note) <= 4000),
  constraint job_applications_resume_path_check check (
    resume_path is null
    or (
      resume_path !~ '\.\.'
      and resume_path ~ '^resumes/[0-9a-f-]{36}\.(pdf|doc|docx)$'
    )
  )
);

create index job_applications_status_idx on public.job_applications (application_status, created_at desc);
create index job_applications_position_idx on public.job_applications (position_id);

create table public.landowner_proposals (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  email text not null,
  land_location text,
  land_area text,
  proposal_details text not null,
  consent boolean not null,
  status text not null default 'new',
  assigned_to uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint landowner_status_check check (status in ('new', 'reviewing', 'closed')),
  constraint landowner_consent_check check (consent),
  constraint landowner_details_length check (char_length(proposal_details) between 1 and 4000)
);

create index landowner_status_idx on public.landowner_proposals (status, created_at desc);
create index landowner_assigned_idx on public.landowner_proposals (assigned_to);

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index activity_logs_entity_idx on public.activity_logs (entity_type, entity_id, created_at desc);
create index activity_logs_actor_idx on public.activity_logs (actor_id, created_at desc);

create table public.rate_limit_events (
  id uuid primary key default gen_random_uuid(),
  action text not null,
  identifier_hash text not null,
  created_at timestamptz not null default now()
);

create index rate_limit_lookup_idx on public.rate_limit_events (action, identifier_hash, created_at desc);

create table public.pending_uploads (
  id uuid primary key default gen_random_uuid(),
  purpose text not null,
  storage_path text not null,
  payload jsonb not null,
  expires_at timestamptz not null default (now() + interval '30 minutes'),
  created_at timestamptz not null default now(),
  constraint pending_uploads_purpose_check check (purpose in ('resume'))
);

create index pending_uploads_expiry_idx on public.pending_uploads (expires_at);

-- ---------------------------------------------------------------------------
-- Audit writer and immutability
-- ---------------------------------------------------------------------------

create or replace function public.log_activity(
  p_action text,
  p_entity_type text,
  p_entity_id uuid,
  p_metadata jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if pg_trigger_depth() = 0 then
    raise exception 'activity logs are written by database triggers';
  end if;

  insert into public.activity_logs (actor_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), p_action, p_entity_type, p_entity_id, coalesce(p_metadata, '{}'::jsonb));
end;
$$;

revoke all on function public.log_activity(text, text, uuid, jsonb) from public, anon, authenticated;

create or replace function public.reject_activity_log_change()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  raise exception 'activity logs cannot be modified';
end;
$$;

create trigger activity_logs_no_update
  before update or delete on public.activity_logs
  for each row execute function public.reject_activity_log_change();

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profile protection
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role, is_active)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, 'staff'), '@', 1)),
    'viewer',
    false
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.sync_profile_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles
  set email = coalesce(new.email, email),
      updated_at = now()
  where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_updated
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.sync_profile_email();

create or replace function public.protect_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor public.staff_role;
begin
  if tg_op = 'UPDATE' and auth.uid() is not null then
    actor := public.current_profile_role();
    if actor is null then
      raise exception 'inactive staff cannot update profiles';
    end if;

    if old.id = auth.uid() and (new.role is distinct from old.role or new.is_active is distinct from old.is_active) then
      raise exception 'cannot modify own role or active status';
    end if;

    if new.role is distinct from old.role or new.is_active is distinct from old.is_active then
      if actor = 'admin' then
        if old.role in ('super_admin', 'admin') or new.role in ('super_admin', 'admin') then
          raise exception 'only a super admin can assign privileged roles';
        end if;
      elsif actor is distinct from 'super_admin' then
        raise exception 'not allowed to change role or active status';
      end if;
    end if;

    if actor is distinct from 'super_admin' and new.email is distinct from old.email then
      new.email := old.email;
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_protect
  before update on public.profiles
  for each row execute function public.protect_profile();

create or replace function public.audit_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role or new.is_active is distinct from old.is_active then
    perform public.log_activity(
      'staff.access_changed',
      'profile',
      new.id,
      jsonb_build_object(
        'from_role', old.role,
        'to_role', new.role,
        'from_active', old.is_active,
        'to_active', new.is_active
      )
    );
  end if;
  return new;
end;
$$;

create trigger profiles_audit
  after update on public.profiles
  for each row execute function public.audit_profile();

-- First super admin only. Executable by the database owner / SQL editor, not by staff.
create or replace function public.promote_initial_super_admin(target_email text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  updated_count integer;
begin
  if exists (
    select 1 from public.profiles
    where role = 'super_admin' and is_active = true
  ) then
    raise exception 'a super admin already exists';
  end if;

  update public.profiles
  set role = 'super_admin',
      is_active = true
  where lower(email) = lower(target_email);

  get diagnostics updated_count = row_count;
  if updated_count = 0 then
    raise exception 'no profile found for that email';
  end if;

  insert into public.activity_logs (actor_id, action, entity_type, entity_id, metadata)
  select
    p.id,
    'staff.initial_super_admin',
    'profile',
    p.id,
    jsonb_build_object('email', p.email)
  from public.profiles p
  where lower(p.email) = lower(target_email)
    and p.role = 'super_admin';
end;
$$;

revoke all on function public.promote_initial_super_admin(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Catalogue guards and audit
-- ---------------------------------------------------------------------------

create or replace function public.stamp_editor()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.created_by := auth.uid();
    end if;
  end if;
  if auth.uid() is not null then
    new.updated_by := auth.uid();
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger projects_stamp
  before insert or update on public.projects
  for each row execute function public.stamp_editor();

create or replace function public.audit_project()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  action_name text;
begin
  if tg_op = 'INSERT' then
    action_name := 'project.created';
  elsif new.is_published is distinct from old.is_published then
    action_name := case when new.is_published then 'project.published' else 'project.unpublished' end;
  else
    action_name := 'project.updated';
  end if;

  perform public.log_activity(
    action_name,
    'project',
    coalesce(new.id, old.id),
    jsonb_build_object('slug', coalesce(new.slug, old.slug), 'status', new.project_status)
  );
  return coalesce(new, old);
end;
$$;

create trigger projects_audit
  after insert or update on public.projects
  for each row execute function public.audit_project();

create or replace function public.audit_document()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  row_id uuid;
  project uuid;
  doc_type text;
  ver integer;
  published boolean;
begin
  if tg_op = 'DELETE' then
    row_id := old.id;
    project := old.project_id;
    doc_type := old.document_type;
    ver := old.version;
    published := old.is_published;
  else
    row_id := new.id;
    project := new.project_id;
    doc_type := new.document_type;
    ver := new.version;
    published := new.is_published;
  end if;

  perform public.log_activity(
    case
      when tg_op = 'INSERT' then 'document.created'
      when tg_op = 'DELETE' then 'document.deleted'
      else 'document.updated'
    end,
    'project_document',
    row_id,
    jsonb_build_object(
      'project_id', project,
      'document_type', doc_type,
      'version', ver,
      'is_published', published
    )
  );
  return coalesce(new, old);
end;
$$;

create trigger project_documents_audit
  after insert or update or delete on public.project_documents
  for each row execute function public.audit_document();

create or replace function public.touch_document()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger project_documents_touch
  before update on public.project_documents
  for each row execute function public.touch_document();

create or replace function public.enforce_unit_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null
     and public.has_role(array['sales_agent']::public.staff_role[])
     and not public.can_manage_sales()
     and not public.can_edit_content() then
    if new.project_id is distinct from old.project_id
       or new.unit_number is distinct from old.unit_number
       or new.block is distinct from old.block
       or new.floor is distinct from old.floor
       or new.bedrooms is distinct from old.bedrooms
       or new.bathrooms is distinct from old.bathrooms
       or new.area_sqft is distinct from old.area_sqft
       or new.orientation is distinct from old.orientation
       or new.parking_available is distinct from old.parking_available
       or new.price is distinct from old.price
       or new.description is distinct from old.description
       or new.is_published is distinct from old.is_published then
      raise exception 'sales agents may only change availability';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create trigger units_enforce
  before update on public.units
  for each row execute function public.enforce_unit_change();

create or replace function public.normalize_unit_identity()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.block := btrim(coalesce(new.block, ''));
  new.unit_number := btrim(new.unit_number);
  return new;
end;
$$;

create trigger units_normalize_identity
  before insert or update on public.units
  for each row execute function public.normalize_unit_identity();

create or replace function public.audit_unit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and new.availability_status is distinct from old.availability_status then
    perform public.log_activity(
      'unit.availability_changed',
      'unit',
      new.id,
      jsonb_build_object(
        'project_id', new.project_id,
        'from', old.availability_status,
        'to', new.availability_status
      )
    );
  elsif tg_op = 'INSERT' then
    perform public.log_activity(
      'unit.created',
      'unit',
      new.id,
      jsonb_build_object('project_id', new.project_id, 'availability', new.availability_status)
    );
  elsif tg_op = 'DELETE' then
    perform public.log_activity(
      'unit.deleted',
      'unit',
      old.id,
      jsonb_build_object('project_id', old.project_id)
    );
  end if;
  return coalesce(new, old);
end;
$$;

create trigger units_audit
  after insert or update or delete on public.units
  for each row execute function public.audit_unit();

create or replace function public.guard_lead()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.lead_status := 'new';
    if auth.uid() is not null
       and public.has_role(array['sales_agent']::public.staff_role[])
       and not public.can_manage_sales() then
      new.assigned_to := auth.uid();
    end if;
  end if;

  if tg_op = 'UPDATE' and auth.uid() is not null then
    if public.has_role(array['sales_agent']::public.staff_role[])
       and not public.can_manage_sales()
       and new.assigned_to is distinct from old.assigned_to then
      raise exception 'sales agents cannot reassign leads';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create trigger leads_guard
  before insert or update on public.leads
  for each row execute function public.guard_lead();

create or replace function public.audit_lead()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform public.log_activity('lead.created', 'lead', new.id, jsonb_build_object('lead_type', new.lead_type));
  else
    if new.lead_status is distinct from old.lead_status then
      perform public.log_activity(
        'lead.status_changed',
        'lead',
        new.id,
        jsonb_build_object('from', old.lead_status, 'to', new.lead_status)
      );
      insert into public.lead_activities (lead_id, actor_id, activity_type, metadata)
      values (
        new.id,
        auth.uid(),
        'status_change',
        jsonb_build_object('from', old.lead_status, 'to', new.lead_status)
      );
    end if;
    if new.assigned_to is distinct from old.assigned_to then
      perform public.log_activity(
        'lead.assigned',
        'lead',
        new.id,
        jsonb_build_object('assigned_to', new.assigned_to)
      );
      insert into public.lead_activities (lead_id, actor_id, activity_type, metadata)
      values (
        new.id,
        auth.uid(),
        'assignment',
        jsonb_build_object('assigned_to', new.assigned_to)
      );
    end if;
  end if;
  return new;
end;
$$;

create trigger leads_audit
  after insert or update on public.leads
  for each row execute function public.audit_lead();

create or replace function public.audit_lead_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.activity_type = 'note' then
    perform public.log_activity(
      'lead.note',
      'lead',
      new.lead_id,
      jsonb_build_object('activity_id', new.id)
    );
  end if;
  return new;
end;
$$;

create trigger lead_activities_audit
  after insert on public.lead_activities
  for each row execute function public.audit_lead_activity();

create or replace function public.guard_site_visit()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.status := 'requested';
  end if;

  if tg_op = 'UPDATE'
     and auth.uid() is not null
     and public.has_role(array['sales_agent']::public.staff_role[])
     and not public.can_manage_sales() then
    if new.status is distinct from old.status
       and new.status not in ('requested', 'cancelled') then
      raise exception 'sales agents cannot confirm or close site visits';
    end if;
    if new.assigned_to is distinct from old.assigned_to
       and new.assigned_to is distinct from auth.uid() then
      raise exception 'sales agents cannot reassign site visits';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create trigger site_visits_guard
  before insert or update on public.site_visit_requests
  for each row execute function public.guard_site_visit();

create or replace function public.guard_application()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.application_status := 'received';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger job_applications_guard
  before insert or update on public.job_applications
  for each row execute function public.guard_application();

create or replace function public.lock_contact_message()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.full_name is distinct from old.full_name
     or new.email is distinct from old.email
     or new.phone is distinct from old.phone
     or new.subject is distinct from old.subject
     or new.message is distinct from old.message
     or new.department is distinct from old.department
     or new.consent is distinct from old.consent
     or new.created_at is distinct from old.created_at then
    raise exception 'contact message content cannot be changed';
  end if;
  return new;
end;
$$;

create trigger contact_messages_lock
  before update on public.contact_messages
  for each row execute function public.lock_contact_message();

create or replace function public.lock_landowner_proposal()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.full_name is distinct from old.full_name
     or new.phone is distinct from old.phone
     or new.email is distinct from old.email
     or new.land_location is distinct from old.land_location
     or new.land_area is distinct from old.land_area
     or new.proposal_details is distinct from old.proposal_details
     or new.consent is distinct from old.consent
     or new.created_at is distinct from old.created_at then
    raise exception 'landowner proposal content cannot be changed';
  end if;
  return new;
end;
$$;

create trigger landowner_lock_content
  before update on public.landowner_proposals
  for each row execute function public.lock_landowner_proposal();

create or replace function public.lock_job_application()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.position_id is distinct from old.position_id
     or new.full_name is distinct from old.full_name
     or new.email is distinct from old.email
     or new.phone is distinct from old.phone
     or new.cover_note is distinct from old.cover_note
     or new.resume_path is distinct from old.resume_path
     or new.consent is distinct from old.consent
     or new.created_at is distinct from old.created_at then
    raise exception 'application content cannot be changed';
  end if;
  return new;
end;
$$;

create trigger job_applications_lock_content
  before update on public.job_applications
  for each row execute function public.lock_job_application();

create or replace function public.guard_news_delete()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.is_published then
    raise exception 'unpublish a news post before deleting it';
  end if;
  return old;
end;
$$;

create trigger news_guard_delete
  before delete on public.news_posts
  for each row execute function public.guard_news_delete();

create or replace function public.stamp_news()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' and auth.uid() is not null then
    new.created_by := auth.uid();
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger news_stamp
  before insert or update on public.news_posts
  for each row execute function public.stamp_news();

create trigger careers_touch
  before update on public.career_positions
  for each row execute function public.touch_updated_at();

create trigger landowner_touch
  before update on public.landowner_proposals
  for each row execute function public.touch_updated_at();

create or replace function public.audit_publish_news()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' or new.is_published is distinct from old.is_published then
    perform public.log_activity(
      case
        when tg_op = 'INSERT' then 'news.created'
        when new.is_published then 'news.published'
        else 'news.unpublished'
      end,
      'news_post',
      new.id,
      jsonb_build_object('slug', new.slug)
    );
  end if;
  return new;
end;
$$;

create trigger news_audit
  after insert or update on public.news_posts
  for each row execute function public.audit_publish_news();

-- ---------------------------------------------------------------------------
-- Dashboard counts. SECURITY INVOKER so row level security still applies.
-- ---------------------------------------------------------------------------

create or replace function public.dashboard_stats()
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  result jsonb;
begin
  if not public.is_active_staff() then
    raise exception 'not authorized';
  end if;

  select jsonb_build_object(
    'projects_total', (select count(*) from public.projects),
    'projects_published', (select count(*) from public.projects where is_published),
    'projects_ongoing', (select count(*) from public.projects where project_status = 'ongoing'),
    'projects_upcoming', (select count(*) from public.projects where project_status = 'upcoming'),
    'projects_completed', (select count(*) from public.projects where project_status = 'completed'),
    'projects_handover', (select count(*) from public.projects where project_status = 'handover'),
    'units_total', (select count(*) from public.units),
    'units_available', (select count(*) from public.units where availability_status = 'available'),
    'units_reserved', (select count(*) from public.units where availability_status = 'reserved'),
    'units_sold', (select count(*) from public.units where availability_status = 'sold'),
    'leads_new', (select count(*) from public.leads where lead_status = 'new'),
    'leads_follow_up', (
      select count(*) from public.leads
      where next_follow_up_at is not null
        and next_follow_up_at <= now()
        and lead_status not in ('won', 'lost')
    ),
    'site_visits_pending', (select count(*) from public.site_visit_requests where status = 'requested'),
    'messages_unread', (select count(*) from public.contact_messages where status = 'new'),
    'applications_pending', (select count(*) from public.job_applications where application_status = 'received')
  ) into result;

  return result;
end;
$$;

revoke all on function public.dashboard_stats() from public, anon;
grant execute on function public.dashboard_stats() to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_media enable row level security;
alter table public.project_documents enable row level security;
alter table public.project_amenities enable row level security;
alter table public.units enable row level security;
alter table public.news_posts enable row level security;
alter table public.career_positions enable row level security;
alter table public.leads enable row level security;
alter table public.lead_activities enable row level security;
alter table public.site_visit_requests enable row level security;
alter table public.contact_messages enable row level security;
alter table public.brochure_requests enable row level security;
alter table public.job_applications enable row level security;
alter table public.landowner_proposals enable row level security;
alter table public.activity_logs enable row level security;
alter table public.rate_limit_events enable row level security;
alter table public.pending_uploads enable row level security;

alter table public.profiles force row level security;
alter table public.projects force row level security;
alter table public.project_media force row level security;
alter table public.project_documents force row level security;
alter table public.project_amenities force row level security;
alter table public.units force row level security;
alter table public.news_posts force row level security;
alter table public.career_positions force row level security;
alter table public.leads force row level security;
alter table public.lead_activities force row level security;
alter table public.site_visit_requests force row level security;
alter table public.contact_messages force row level security;
alter table public.brochure_requests force row level security;
alter table public.job_applications force row level security;
alter table public.landowner_proposals force row level security;
alter table public.activity_logs force row level security;
alter table public.rate_limit_events force row level security;
alter table public.pending_uploads force row level security;

-- Profiles
create policy profiles_select_staff on public.profiles
  for select to authenticated
  using (public.is_active_staff());

create policy profiles_update_self_or_admin on public.profiles
  for update to authenticated
  using (public.is_active_staff() and (id = auth.uid() or public.is_privileged_admin()))
  with check (public.is_active_staff() and (id = auth.uid() or public.is_privileged_admin()));

-- Projects
create policy projects_public_read on public.projects
  for select to anon, authenticated
  using (is_published = true);

create policy projects_staff_read on public.projects
  for select to authenticated
  using (public.is_active_staff());

create policy projects_editor_insert on public.projects
  for insert to authenticated
  with check (public.can_edit_content());

create policy projects_editor_update on public.projects
  for update to authenticated
  using (public.can_edit_content())
  with check (public.can_edit_content());

create policy projects_editor_delete on public.projects
  for delete to authenticated
  using (public.can_edit_content());

-- Media
create policy project_media_public_read on public.project_media
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_media.project_id and p.is_published = true
    )
  );

create policy project_media_staff_read on public.project_media
  for select to authenticated
  using (public.is_active_staff());

create policy project_media_editor_write on public.project_media
  for insert to authenticated
  with check (public.can_edit_content());

create policy project_media_editor_update on public.project_media
  for update to authenticated
  using (public.can_edit_content())
  with check (public.can_edit_content());

create policy project_media_editor_delete on public.project_media
  for delete to authenticated
  using (public.can_edit_content());

-- Documents
create policy project_documents_public_read on public.project_documents
  for select to anon, authenticated
  using (
    is_published = true
    and exists (
      select 1 from public.projects p
      where p.id = project_documents.project_id and p.is_published = true
    )
  );

create policy project_documents_staff_read on public.project_documents
  for select to authenticated
  using (public.can_edit_content() or public.can_work_sales() or public.has_role(array['viewer']::public.staff_role[]));

create policy project_documents_editor_insert on public.project_documents
  for insert to authenticated
  with check (public.can_edit_content());

create policy project_documents_editor_update on public.project_documents
  for update to authenticated
  using (public.can_edit_content())
  with check (public.can_edit_content());

create policy project_documents_editor_delete on public.project_documents
  for delete to authenticated
  using (public.can_edit_content());

-- Amenities
create policy amenities_public_read on public.project_amenities
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_amenities.project_id and p.is_published = true
    )
  );

create policy amenities_staff_read on public.project_amenities
  for select to authenticated
  using (public.is_active_staff());

create policy amenities_editor_insert on public.project_amenities
  for insert to authenticated
  with check (public.can_edit_content());

create policy amenities_editor_update on public.project_amenities
  for update to authenticated
  using (public.can_edit_content())
  with check (public.can_edit_content());

create policy amenities_editor_delete on public.project_amenities
  for delete to authenticated
  using (public.can_edit_content());

-- Units
create policy units_public_read on public.units
  for select to anon, authenticated
  using (
    is_published = true
    and availability_status <> 'off_market'
    and exists (
      select 1 from public.projects p
      where p.id = units.project_id and p.is_published = true
    )
  );

create policy units_staff_read on public.units
  for select to authenticated
  using (public.is_active_staff());

create policy units_editor_insert on public.units
  for insert to authenticated
  with check (public.can_edit_content() or public.can_manage_sales());

create policy units_staff_update on public.units
  for update to authenticated
  using (public.can_edit_content() or public.can_work_sales())
  with check (public.can_edit_content() or public.can_work_sales());

create policy units_editor_delete on public.units
  for delete to authenticated
  using (public.can_edit_content());

-- News
create policy news_public_read on public.news_posts
  for select to anon, authenticated
  using (is_published = true and (published_at is null or published_at <= now()));

create policy news_staff_read on public.news_posts
  for select to authenticated
  using (public.can_edit_content() or public.is_privileged_admin() or public.has_role(array['viewer']::public.staff_role[]));

create policy news_editor_insert on public.news_posts
  for insert to authenticated
  with check (public.can_edit_content());

create policy news_editor_update on public.news_posts
  for update to authenticated
  using (public.can_edit_content())
  with check (public.can_edit_content());

create policy news_editor_delete on public.news_posts
  for delete to authenticated
  using (public.can_edit_content());

-- Careers
create policy careers_public_read on public.career_positions
  for select to anon, authenticated
  using (is_active = true);

create policy careers_hr_read on public.career_positions
  for select to authenticated
  using (public.can_manage_hr());

create policy careers_hr_insert on public.career_positions
  for insert to authenticated
  with check (public.can_manage_hr());

create policy careers_hr_update on public.career_positions
  for update to authenticated
  using (public.can_manage_hr())
  with check (public.can_manage_hr());

create policy careers_hr_delete on public.career_positions
  for delete to authenticated
  using (public.can_manage_hr() and is_active = false);

create policy applications_hr_read on public.job_applications
  for select to authenticated
  using (public.can_manage_hr());

create policy applications_hr_update on public.job_applications
  for update to authenticated
  using (public.can_manage_hr())
  with check (public.can_manage_hr());

-- Leads. Agents see only assigned rows. WITH CHECK stops them reassigning.
create policy leads_sales_select on public.leads
  for select to authenticated
  using (
    public.can_manage_sales()
    or (public.has_role(array['sales_agent']::public.staff_role[]) and assigned_to = auth.uid())
  );

create policy leads_sales_insert on public.leads
  for insert to authenticated
  with check (
    public.can_manage_sales()
    or (public.has_role(array['sales_agent']::public.staff_role[]) and assigned_to = auth.uid())
  );

create policy leads_sales_update on public.leads
  for update to authenticated
  using (
    public.can_manage_sales()
    or (public.has_role(array['sales_agent']::public.staff_role[]) and assigned_to = auth.uid())
  )
  with check (
    public.can_manage_sales()
    or (public.has_role(array['sales_agent']::public.staff_role[]) and assigned_to = auth.uid())
  );

create policy lead_activities_select on public.lead_activities
  for select to authenticated
  using (
    exists (
      select 1 from public.leads l
      where l.id = lead_activities.lead_id
    )
  );

create policy lead_activities_insert on public.lead_activities
  for insert to authenticated
  with check (
    actor_id = auth.uid()
    and exists (
      select 1 from public.leads l
      where l.id = lead_activities.lead_id
    )
  );

-- Site visits
create policy site_visits_select on public.site_visit_requests
  for select to authenticated
  using (
    public.can_manage_sales()
    or (
      public.has_role(array['sales_agent']::public.staff_role[])
      and (
        assigned_to = auth.uid()
        or exists (
          select 1 from public.leads l
          where l.id = site_visit_requests.lead_id and l.assigned_to = auth.uid()
        )
      )
    )
  );

create policy site_visits_insert on public.site_visit_requests
  for insert to authenticated
  with check (public.can_manage_sales());

create policy site_visits_update on public.site_visit_requests
  for update to authenticated
  using (
    public.can_manage_sales()
    or (
      public.has_role(array['sales_agent']::public.staff_role[])
      and (assigned_to = auth.uid() or assigned_to is null)
    )
  )
  with check (
    public.can_manage_sales()
    or (
      public.has_role(array['sales_agent']::public.staff_role[])
      and assigned_to = auth.uid()
    )
  );

-- Messages, brochures, landowners
create policy contact_messages_select on public.contact_messages
  for select to authenticated
  using (public.can_manage_sales());

create policy contact_messages_update on public.contact_messages
  for update to authenticated
  using (public.can_manage_sales())
  with check (public.can_manage_sales());

create policy brochure_requests_select on public.brochure_requests
  for select to authenticated
  using (public.can_manage_sales());

create policy landowner_select on public.landowner_proposals
  for select to authenticated
  using (public.can_manage_sales());

create policy landowner_update on public.landowner_proposals
  for update to authenticated
  using (public.can_manage_sales())
  with check (public.can_manage_sales());

-- Audit logs: read-only for admins. No insert/update/delete policies.
create policy activity_logs_admin_read on public.activity_logs
  for select to authenticated
  using (public.is_privileged_admin());

-- rate_limit_events and pending_uploads: RLS on, no policies.

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated;

grant select on public.projects, public.project_media, public.project_documents,
  public.project_amenities, public.units, public.news_posts, public.career_positions
  to anon;

grant select on public.profiles, public.projects, public.project_media, public.project_documents,
  public.project_amenities, public.units, public.news_posts, public.career_positions,
  public.leads, public.lead_activities, public.site_visit_requests, public.contact_messages,
  public.brochure_requests, public.job_applications, public.landowner_proposals, public.activity_logs
  to authenticated;

grant insert, update, delete on public.projects, public.project_media, public.project_amenities, public.units, public.news_posts
  to authenticated;
grant insert, update, delete on public.project_documents to authenticated;
grant update on public.profiles to authenticated;
grant insert, update on public.leads to authenticated;
grant insert on public.lead_activities to authenticated;
grant insert, update on public.site_visit_requests to authenticated;
grant update on public.contact_messages, public.landowner_proposals, public.job_applications to authenticated;
grant insert, update, delete on public.career_positions to authenticated;

grant all on all tables in schema public to service_role;

-- ---------------------------------------------------------------------------
-- Storage buckets and policies
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'public-project-media',
    'public-project-media',
    true,
    10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'image/gif']::text[]
  ),
  (
    'public-documents',
    'public-documents',
    false,
    20971520,
    array['application/pdf']::text[]
  ),
  (
    'private-applications',
    'private-applications',
    false,
    5242880,
    array[
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]::text[]
  ),
  (
    'private-business-documents',
    'private-business-documents',
    false,
    26214400,
    array['application/pdf']::text[]
  )
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy storage_public_media_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'public-project-media');

create policy storage_public_media_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'public-project-media'
    and (
      public.can_edit_content()
      or (public.is_active_staff() and name like ('avatars/' || auth.uid()::text || '/%'))
    )
  );

create policy storage_public_media_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'public-project-media'
    and (
      public.can_edit_content()
      or (public.is_active_staff() and name like ('avatars/' || auth.uid()::text || '/%'))
    )
  )
  with check (
    bucket_id = 'public-project-media'
    and (
      public.can_edit_content()
      or (public.is_active_staff() and name like ('avatars/' || auth.uid()::text || '/%'))
    )
  );

create policy storage_public_media_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'public-project-media'
    and (
      public.can_edit_content()
      or (public.is_active_staff() and name like ('avatars/' || auth.uid()::text || '/%'))
    )
  );

create policy storage_public_documents_read on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'public-documents'
    and exists (
      select 1
      from public.project_documents d
      join public.projects p on p.id = d.project_id
      where d.storage_path = storage.objects.name
        and d.is_published = true
        and p.is_published = true
    )
  );

create policy storage_documents_staff_read on storage.objects
  for select to authenticated
  using (bucket_id = 'public-documents' and public.can_edit_content());

create policy storage_documents_staff_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'public-documents' and public.can_edit_content());

create policy storage_documents_staff_update on storage.objects
  for update to authenticated
  using (bucket_id = 'public-documents' and public.can_edit_content())
  with check (bucket_id = 'public-documents' and public.can_edit_content());

create policy storage_documents_staff_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'public-documents' and public.can_edit_content());

create policy storage_resumes_hr_read on storage.objects
  for select to authenticated
  using (bucket_id = 'private-applications' and public.can_manage_hr());

create policy storage_resumes_hr_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'private-applications' and public.is_privileged_admin());

create policy storage_business_admin_all on storage.objects
  for all to authenticated
  using (bucket_id = 'private-business-documents' and public.is_privileged_admin())
  with check (bucket_id = 'private-business-documents' and public.is_privileged_admin());

-- Auth user deletion cascades into profiles. supabase_auth_admin is not the
-- table owner and does not bypass forced RLS, so it needs an explicit delete.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    execute 'grant delete on public.profiles to supabase_auth_admin';
    execute 'create policy profiles_delete_auth_admin on public.profiles for delete to supabase_auth_admin using (true)';
  end if;
end;
$$;
