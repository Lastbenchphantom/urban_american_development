import { getSupabase } from '../lib/supabase.js';

const RESOURCE_CONFIG = {
  projects: {
    table: 'projects',
    columns: 'id,name,slug,project_status,location,is_published,featured,updated_at',
    order: 'updated_at',
  },
  leads: {
    table: 'leads',
    columns: 'id,full_name,email,phone,lead_type,project_id,lead_status,assigned_to,created_at',
    order: 'created_at',
  },
  units: {
    table: 'units',
    columns: 'id,project_id,unit_number,block,floor,bedrooms,area_sqft,availability_status,is_published,updated_at',
    order: 'updated_at',
  },
  news: {
    table: 'news_posts',
    columns: 'id,title,slug,category,is_published,published_at,updated_at',
    order: 'updated_at',
  },
  staff: {
    table: 'profiles',
    columns: 'id,full_name,email,role,is_active,created_at',
    order: 'created_at',
  },
  activity: {
    table: 'activity_logs',
    columns: 'id,actor_id,action,entity_type,entity_id,metadata,created_at',
    order: 'created_at',
  },
  messages: {
    table: 'contact_messages',
    columns: 'id,full_name,email,phone,subject,status,created_at',
    order: 'created_at',
  },
  landowners: {
    table: 'landowner_proposals',
    columns: 'id,full_name,email,phone,land_location,land_area,status,assigned_to,created_at',
    order: 'created_at',
  },
  applications: {
    table: 'job_applications',
    columns: 'id,full_name,email,phone,position_id,application_status,created_at',
    order: 'created_at',
  },
  visits: {
    table: 'site_visit_requests',
    columns: 'id,full_name,email,phone,preferred_date,preferred_time,status,assigned_to,created_at',
    order: 'created_at',
  },
  brochures: {
    table: 'brochure_requests',
    columns: 'id,full_name,email,phone,project_id,created_at',
    order: 'created_at',
  },
};

export async function listAdminResource(resource) {
  const config = RESOURCE_CONFIG[resource];
  const client = getSupabase();
  if (!client) return { data: null, error: { message: 'Supabase is not configured.' } };
  if (!config) return { data: null, error: { message: 'Unknown admin section.' } };
  const { data, error } = await client.from(config.table)
    .select(config.columns)
    .order(config.order, { ascending: false })
    .limit(100);
  return { data, error };
}

export async function updateAdminResource(resource, id, changes) {
  const config = RESOURCE_CONFIG[resource];
  const client = getSupabase();
  if (!client || !config || ['activity', 'brochures'].includes(resource)) {
    return { error: { message: 'This section cannot be edited.' } };
  }
  const allowed = {
    projects: ['name', 'project_status', 'location', 'is_published', 'featured'],
    leads: ['lead_status', 'assigned_to', 'next_follow_up_at'],
    units: ['availability_status', 'is_published', 'price'],
    news: ['title', 'slug', 'category', 'is_published', 'published_at'],
    staff: ['full_name', 'role', 'is_active'],
    messages: ['status'],
    landowners: ['status', 'assigned_to'],
    applications: ['application_status'],
    visits: ['status', 'assigned_to'],
    brochures: [],
  }[resource] || [];
  const safeChanges = Object.fromEntries(
    Object.entries(changes).filter(([key]) => allowed.includes(key)),
  );
  const { error } = await client.from(config.table).update(safeChanges).eq('id', id);
  return { error };
}

export async function createAdminNews(values) {
  const client = getSupabase();
  if (!client) return { error: { message: 'Supabase is not configured.' } };
  const { error } = await client.from('news_posts').insert({
    title: values.title,
    slug: values.slug,
    excerpt: values.excerpt || null,
    content: values.content || null,
    category: values.category || 'Company',
    is_published: false,
    published_at: null,
  });
  return { error };
}

export async function getDashboardStats() {
  const client = getSupabase();
  if (!client) return { data: null, error: { message: 'Supabase is not configured.' } };
  const { data, error } = await client.rpc('dashboard_stats');
  return { data, error };
}
