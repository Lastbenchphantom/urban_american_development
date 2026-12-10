import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const migration = await readFile(new URL('../supabase/migrations/20261207140000_init.sql', import.meta.url), 'utf8');

test('new auth profiles are inactive until explicitly promoted', () => {
  assert.match(migration, /insert into public\.profiles[\s\S]*?is_active\)\s*values[\s\S]*?false/i);
});

test('site visit status changes are manager-only', () => {
  assert.match(migration, /create policy site_visits_update[\s\S]*?using\s*\(public\.can_manage_sales\(\)\)\s*with check\s*\(public\.can_manage_sales\(\)\)/i);
});

test('unit identifiers are normalized and unique case-insensitively', () => {
  assert.match(migration, /create or replace function public\.normalize_unit_identity/i);
  assert.match(migration, /unique index units_normalized_identity_idx[\s\S]*?lower\(block\)[\s\S]*?lower\(unit_number\)/i);
});

test('server-inserted leads always start with new status', () => {
  assert.match(migration, /if tg_op = 'INSERT' then\s*new\.lead_status := 'new'/i);
});

test('project documents have editor delete policy and authenticated delete grant', () => {
  assert.match(migration, /create policy project_documents_editor_delete[\s\S]*?can_edit_content\(\)/i);
  assert.match(migration, /grant insert, update, delete on public\.project_documents to authenticated/i);
});

test('submission records protect original content and constrain resume object paths', () => {
  assert.ok(migration.includes('create or replace function public.lock_contact_message()'));
  assert.ok(migration.includes('create or replace function public.lock_landowner_proposal()'));
  assert.ok(migration.includes('create or replace function public.lock_job_application()'));
  assert.match(migration, /resume_path !~/i);
  assert.ok(migration.includes("resume_path ~ '^resumes/"));
});

test('audit logging cannot be forged by direct function calls', () => {
  assert.match(migration, /pg_trigger_depth\(\) = 0/i);
  assert.match(migration, /promote_initial_super_admin[\s\S]*?activity_logs/i);
});
