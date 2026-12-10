import test from 'node:test';
import assert from 'node:assert/strict';
import { PROJECTS } from '../src/data/projects.js';
import { catalogueBundle, catalogueProjectRecord } from '../src/data/catalogueImport.js';

test('catalogue contains the documented project set and valid categories', () => {
  assert.equal(PROJECTS.length, 15);
  assert.ok(PROJECTS.every((project) => ['ongoing', 'upcoming', 'handover'].includes(project.category)));
});

test('catalogue import publishes only source-confirmed projects and preserves handover status', () => {
  const bundle = catalogueBundle();
  assert.equal(bundle.projects.length, PROJECTS.length);
  assert.ok(bundle.projects.every((project) => project.is_published === true));
  assert.ok(bundle.projects.every((project) => project.project_status !== 'completed'));
  assert.ok(bundle.projects.filter((project) => project.project_status === 'handover').length >= 2);
});

test('project mapping does not invent prices or coordinates', () => {
  const row = catalogueProjectRecord(PROJECTS[0]);
  assert.equal(row.map_latitude, null);
  assert.equal(row.map_longitude, null);
  assert.equal(Object.hasOwn(row, 'price'), false);
  assert.equal(row.project_status, PROJECTS[0].category);
});
