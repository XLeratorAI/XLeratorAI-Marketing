// Run with: node --test tests/
// The whole /api/application handler with every outside call replaced by a stand-in.
// Waits are made instant so a "20 second" wait does not slow the test.
import test from 'node:test';
import assert from 'node:assert/strict';

import { onRequestPost } from '../functions/api/application.js';

const BODY = {
  yourName: 'John Parker', email: 'john+tale@example.test', companyName: 'John Parker LLC', appName: 'Tell-a-Tale',
  idea: 'A children’s storybook where each child is the hero of the story.', audience: 'Parents of children aged 3 to 8',
  privateInfo: 'no', notes: '', agree: true, turnstileToken: 'tok',
};
const ENV = { TURNSTILE_SECRET_KEY: 't', RESEND_API_KEY: 'r', PATCH_FACTORY_URL: 'https://demo.example.test/api/do/intake/new-client', PATCH_FACTORY_SECRET: 's' };

function run(intakeAnswers, { env = ENV, body = BODY } = {}) {
  const realFetch = globalThis.fetch;
  const realTimeout = globalThis.setTimeout;
  const log = { intake: 0, emails: [], waits: 0 };
  const answers = [...intakeAnswers];
  globalThis.setTimeout = (fn, ms, ...a) => { log.waits += 1; return realTimeout(fn, 0, ...a); };
  globalThis.fetch = async (url, init) => {
    url = String(url);
    if (url.includes('turnstile')) return new Response(JSON.stringify({ success: true }));
    if (url.includes('api.resend.com')) { log.emails.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: 'e' })); }
    if (url.includes('/api/do/intake/new-client')) {
      log.intake += 1;
      const a = answers.length > 1 ? answers.shift() : answers[0];
      return new Response('{}', { status: a });
    }
    return new Response('{}', { status: 404 }); // domain lookups and anything else: no answer
  };
  const request = new Request('https://xleratorai.com/api/application', { method: 'POST', body: JSON.stringify(body) });
  return onRequestPost({ request, env }).then(async (res) => ({ res, json: await res.json(), log }))
    .finally(() => { globalThis.fetch = realFetch; globalThis.setTimeout = realTimeout; });
}

test('a Factory that wakes on the third try: the applicant sees success and nobody is alerted', async () => {
  const { res, json, log } = await run([502, 502, 200]);
  assert.equal(res.status, 200);
  assert.equal(json.success, true);
  assert.match(json.id, /^NC-\d{8}-[A-F0-9]{8}$/);
  assert.equal(log.intake, 3);
  assert.equal(log.emails.length, 1);
  assert.deepEqual(log.emails[0].to, ['newclient@xleratorai.com']);
});

test('a Factory that never answers: the applicant still sees success and gardenalerts is emailed once', async () => {
  const { res, json, log } = await run([502]);
  assert.equal(res.status, 200);
  assert.equal(json.success, true);
  // The waits are shortened to nothing here, so the time budget never runs out and the ceiling on tries ends it.
  assert.ok(log.intake > 3);
  assert.equal(log.emails.length, 2);
  const alert = log.emails[1];
  assert.deepEqual(alert.to, ['gardenalerts@xleratorai.com']);
  assert.match(alert.subject, /did NOT reach the Patch Factory/);
  assert.ok(alert.subject.includes(json.id));
});

test('a refusal that is not about sleeping is alerted after one try, not three', async () => {
  const { json, log } = await run([401]);
  assert.equal(json.success, true);
  assert.equal(log.intake, 1);
  assert.equal(log.emails.length, 2);
});

test('a website that is not set up for the Factory sends nothing and alerts nobody (as before)', async () => {
  const { json, log } = await run([200], { env: { TURNSTILE_SECRET_KEY: 't', RESEND_API_KEY: 'r' } });
  assert.equal(json.success, true);
  assert.equal(log.intake, 0);
  assert.equal(log.emails.length, 1);
});

test('an autofilled leftover field never throws a real application away', async () => {
  const { json, log } = await run([200], { body: { ...BODY, companyWebsite: 'https://example.test' } });
  assert.equal(json.success, true);
  assert.equal(log.intake, 1);
  assert.equal(log.emails.length, 1);
});
