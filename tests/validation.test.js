import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanText, isEmail, isBangladeshPhone, safePath, safeCampaign,
  requireConsent, honeypotTripped,
} from '../src/lib/validation.js';

test('cleanText normalizes whitespace and enforces limits', () => {
  assert.equal(cleanText('  Hello\n  Urban   American ', 40), 'Hello Urban American');
  assert.equal(cleanText('abcdef', 3), 'abc');
});

test('email and Bangladesh phone validation normalize accepted values', () => {
  assert.equal(isEmail(' SALES@EXAMPLE.COM '), 'sales@example.com');
  assert.equal(isEmail('not-an-email'), null);
  assert.equal(isBangladeshPhone('+880 1712-345678'), '+8801712345678');
  assert.equal(isBangladeshPhone('01912-345678'), '01912345678');
  assert.equal(isBangladeshPhone('12345'), null);
});

test('safe path and campaign validation reject unsafe input', () => {
  assert.equal(safePath('/projects/park-hill'), '/projects/park-hill');
  assert.equal(safePath('//example.com'), null);
  assert.equal(safePath('/../../private'), null);
  assert.equal(safeCampaign('winter-2026'), 'winter-2026');
  assert.equal(safeCampaign('bad campaign'), null);
});

test('consent and honeypot checks are explicit', () => {
  assert.equal(requireConsent(true), true);
  assert.equal(requireConsent('true'), false);
  assert.equal(honeypotTripped({ website: 'bot-value' }), true);
  assert.equal(honeypotTripped({ website: '' }), false);
});
