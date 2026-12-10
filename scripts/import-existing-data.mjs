import { writeFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import { catalogueBundle } from '../src/data/catalogueImport.js';

const args = new Set(process.argv.slice(2));
const bundle = catalogueBundle();

function sql(value) {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  if (typeof value === 'number') return String(value);
  return "'" + String(value).replace(/'/g, "''") + "'";
}

function makeSeedSql() {
  const columns = Object.keys(bundle.projects[0]);
  const rows = bundle.projects.map((row) =>
    '(' + columns.map((column) => sql(row[column])).join(', ') + ')'
  );
  return [
    '-- Generated from source-confirmed src/data/projects.js. No demo units/news or prices are included.',
    'insert into public.projects (' + columns.join(', ') + ') values',
    rows.join(',\n'),
    'on conflict (slug) do update set',
    columns.filter((column) => column !== 'slug').map((column) => '  ' + column + ' = excluded.' + column).join(',\n') + ';',
    '',
  ].join('\n');
}

if (args.has('--write-sql')) {
  const output = 'supabase/seed.generated.sql';
  await writeFile(output, makeSeedSql(), 'utf8');
  console.log('Wrote ' + output + ' with ' + bundle.projects.length + ' source-confirmed projects.');
  process.exit(0);
}

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error('Missing SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SECRET_KEY. No data was changed.');
  process.exit(1);
}

const client = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { data: projects, error: projectError } = await client
  .from('projects')
  .upsert(bundle.projects, { onConflict: 'slug' })
  .select('id,slug');
if (projectError) throw projectError;

const idBySlug = new Map(projects.map((project) => [project.slug, project.id]));
const { data: currentMedia, error: mediaReadError } = await client
  .from('project_media')
  .select('project_id,storage_path');
if (mediaReadError) throw mediaReadError;
const existingMedia = new Set((currentMedia || []).map((item) => item.project_id + ':' + item.storage_path));
const mediaToInsert = bundle.media
  .map(({ slug, ...item }) => ({ ...item, project_id: idBySlug.get(slug) }))
  .filter((item) => item.project_id && !existingMedia.has(item.project_id + ':' + item.storage_path));
if (mediaToInsert.length) {
  const { error } = await client.from('project_media').insert(mediaToInsert);
  if (error) throw error;
}

const documents = bundle.documents.map(({ slug, ...item }) => ({
  ...item,
  project_id: idBySlug.get(slug),
})).filter((item) => item.project_id);
if (documents.length) {
  const { error } = await client
    .from('project_documents')
    .upsert(documents, { onConflict: 'project_id,document_type,title,version' });
  if (error) throw error;
}

console.log('Imported ' + projects.length + ' projects, ' + mediaToInsert.length + ' new media records, and ' + documents.length + ' brochure records.');
console.log('No demonstration apartments, prices, availability, or demonstration news were imported.');
