import { getSupabase, isSupabaseConfigured } from '../lib/supabase.js';
import { ok, fail } from '../lib/result.js';
import { PROJECTS } from '../data/projects.js';
import { DEMONSTRATION_UNITS } from '../data/apartments.js';
import { NEWS } from '../data/news.js';

function publicMediaUrl(client, path) {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return client.storage.from('public-project-media').getPublicUrl(path).data.publicUrl;
}

async function mapProject(row, client) {
  const media = Array.isArray(row.project_media) ? row.project_media : [];
  const documents = Array.isArray(row.project_documents) ? row.project_documents : [];
  const brochure = documents.find((item) => item.document_type === 'brochure' && item.is_published);
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.project_status,
    location: row.location || row.address || '',
    landArea: row.land_area || null,
    storied: row.building_height_label || (row.total_floors ? row.total_floors + ' Storied' : null),
    facing: row.facing || null,
    units: row.units_summary || (row.total_apartments ? row.total_apartments + ' apartments' : null),
    unitSizes: row.unit_sizes_summary || null,
    shops: row.shops_summary || null,
    shopSizes: row.shop_sizes_summary || null,
    parking: row.parking_summary || null,
    image: publicMediaUrl(client, row.cover_image_path || media[0]?.storage_path),
    imageAlt: media[0]?.alt_text || row.name,
    gallery: media.map((item) => ({
      src: publicMediaUrl(client, item.storage_path),
      alt: item.alt_text || row.name,
    })).filter((item) => item.src),
    brochure: brochure?.storage_path || null,
    sourceConfirmed: true,
    statusLabel: row.project_status === 'upcoming' ? 'Upcoming project'
      : row.project_status === 'handover' ? 'Handover project'
        : 'Contact for details',
    description: row.short_description || row.description || '',
  };
}

function mapNews(row) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.excerpt || '',
    content: row.content || '',
    date: row.published_at || null,
    image: row.cover_image_path || null,
    imageAlt: row.title,
    category: row.category || 'Company',
    sourceConfirmed: true,
    demonstration: false,
  };
}

export async function getProjects() {
  if (!isSupabaseConfigured()) return ok(PROJECTS);
  const client = getSupabase();
  const { data, error } = await client
    .from('projects')
    .select('*, project_media(*), project_documents(*)')
    .eq('is_published', true)
    .order('featured', { ascending: false })
    .order('name', { ascending: true });
  if (error) return fail(error);
  const projects = await Promise.all((data || []).map(async (row) => {
    const project = await mapProject(row, client);
    if (project.brochure && !/^https?:\/\//i.test(project.brochure)) {
      const { data: signed } = await client.storage.from('public-documents').createSignedUrl(project.brochure, 600);
      project.brochure = signed?.signedUrl || null;
    }
    return project;
  }));
  return ok(projects);
}

export async function getProject(slug) {
  const result = await getProjects();
  if (result.error) return result;
  return ok(result.data.find((project) => project.slug === slug) || null);
}

export async function getNews() {
  if (!isSupabaseConfigured()) return ok(NEWS);
  const client = getSupabase();
  const { data, error } = await client
    .from('news_posts')
    .select('*')
    .eq('is_published', true)
    .or('published_at.is.null,published_at.lte.' + new Date().toISOString())
    .order('published_at', { ascending: false, nullsFirst: false });
  if (error) return fail(error);
  return ok((data || []).map((row) => ({
    ...mapNews(row),
    image: publicMediaUrl(client, row.cover_image_path),
  })));
}

export async function getArticle(slug) {
  const result = await getNews();
  if (result.error) return result;
  return ok(result.data.find((article) => article.slug === slug) || null);
}

export async function getUnits() {
  if (!isSupabaseConfigured()) {
    const units = [];
    for (const [slug, entries] of Object.entries(DEMONSTRATION_UNITS)) {
      const project = PROJECTS.find((item) => item.slug === slug);
      if (!project) continue;
      for (const unit of entries) {
        units.push({ ...unit, projectSlug: slug, projectName: project.name, demonstration: true });
      }
    }
    return ok(units);
  }

  const client = getSupabase();
  const { data, error } = await client
    .from('units')
    .select('id,unit_number,block,floor,bedrooms,area_sqft,orientation,availability_status,projects!inner(name,slug,is_published)')
    .eq('is_published', true)
    .neq('availability_status', 'off_market')
    .eq('projects.is_published', true)
    .order('area_sqft', { ascending: true });
  if (error) return fail(error);
  return ok((data || []).map((row) => {
    const project = Array.isArray(row.projects) ? row.projects[0] : row.projects;
    return {
      id: row.id,
      type: row.block ? row.block + ' ' + row.unit_number : row.unit_number,
      bedrooms: row.bedrooms || 0,
      sizeSft: Number(row.area_sqft || 0),
      floor: row.floor || 0,
      facing: row.orientation || 'Not specified',
      projectSlug: project?.slug,
      projectName: project?.name,
      availability: row.availability_status,
      demonstration: false,
    };
  }));
}

export async function getCareerPositions() {
  if (!isSupabaseConfigured()) return ok([]);
  const client = getSupabase();
  const { data, error } = await client
    .from('career_positions')
    .select('id,title,slug,department,employment_type,location,description,requirements')
    .eq('is_active', true)
    .order('created_at', { ascending: false });
  if (error) return fail(error);
  return ok(data || []);
}
