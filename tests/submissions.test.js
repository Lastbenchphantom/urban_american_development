import test from 'node:test';
import assert from 'node:assert/strict';
import { processSubmission } from '../api/submit.js';

function fakeClient(projectId = 'project-uuid') {
  const inserted = [];
  return {
    inserted,
    from(table) {
      return {
        select() {
          const query = {
            eq() { return query; },
            gte() { return Promise.resolve({ count: 0, error: null }); },
            maybeSingle() { return Promise.resolve({ data: { id: projectId }, error: null }); },
          };
          return query;
        },
        insert(row) {
          inserted.push({ table, row });
          return {
            select() {
              return { single: async () => ({ data: { id: 'lead-uuid' }, error: null }) };
            },
            then(resolve, reject) {
              return Promise.resolve({ error: null }).then(resolve, reject);
            },
          };
        },
      };
    },
  };
}

const request = { headers: {}, socket: { remoteAddress: '127.0.0.1' } };
const base = {
  name: 'Test Customer', email: 'test@example.com',
  phone: '+8801712345678', consent: true, website: '',
};

test('contact submission is saved and never reports a fake success', async () => {
  const client = fakeClient();
  const result = await processSubmission(client, {
    ...base, action: 'contact', topic: 'general', message: 'Please call me.',
  }, request);
  assert.equal(result.status, 201);
  assert.equal(client.inserted.at(-1).table, 'contact_messages');
  assert.equal(client.inserted.at(-1).row.message, 'Please call me.');
});

test('project enquiry resolves the selected published project server-side', async () => {
  const client = fakeClient('resolved-project-id');
  const result = await processSubmission(client, {
    ...base, action: 'project_enquiry', projectSlug: 'park-hill', message: 'Interested.',
  }, request);
  assert.equal(result.status, 201);
  assert.equal(client.inserted.at(-1).row.project_id, 'resolved-project-id');
  assert.equal(client.inserted.at(-1).row.lead_status, undefined);
});

test('submission is rejected when privacy consent is missing', async () => {
  const client = fakeClient();
  const result = await processSubmission(client, {
    ...base, consent: false, action: 'contact', message: 'Hello',
  }, request);
  assert.equal(result.status, 400);
  assert.equal(client.inserted.length, 0);
});
