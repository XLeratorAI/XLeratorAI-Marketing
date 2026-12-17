// Run with: node --test tests/
// No network: every outside call is a stand-in.
import test from 'node:test';
import assert from 'node:assert/strict';

import { forwardApplication, wakeFactory, signBody } from '../functions/lib/forward.js';
import { alertForwardFailed, buildForwardAlert, ALERT_TO } from '../functions/lib/forward-alert.js';

const ENV = { PATCH_FACTORY_URL: 'https://demo.example.test/api/do/intake/new-client', PATCH_FACTORY_SECRET: 's3cret' };
const RECORD = { id: 'NC-20261201-ABCDEF12', appName: 'Tell-a-Tale', companyName: 'John Parker LLC', email: 'a@b.test' };

// A fetch that answers from a script: a number is a status, an Error is thrown.
function scripted(...answers) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    const a = answers.length > 1 ? answers.shift() : answers[0];
    if (a instanceof Error) throw a;
    return { ok: a >= 200 && a < 300, status: a };
  };
  return { fetchImpl, calls };
}
// A sleep that records the wait and moves a pretend clock forward by it (a try that answers at once takes no time).
function clockedSleeps() {
  const sleeps = [];
  let t = 0;
  return { sleeps, clock: () => t, sleepImpl: async (ms) => { sleeps.push(ms); t += ms; } };
}

test('a first try that works sends once and waits for nothing', async () => {
  const { fetchImpl, calls } = scripted(200);
  const { sleeps, sleepImpl } = clockedSleeps();
  const r = await forwardApplication(ENV, RECORD, { fetchImpl, sleepImpl });
  assert.deepEqual(r, { sent: true, attempts: 1 });
  assert.equal(calls.length, 1);
  assert.deepEqual(sleeps, []);
});

test('a container that is asleep (502, 502, then up) is tried 3 times with a wait between', async () => {
  const { fetchImpl, calls } = scripted(502, 502, 200);
  const { sleeps, sleepImpl } = clockedSleeps();
  const r = await forwardApplication(ENV, RECORD, { fetchImpl, sleepImpl, waitMs: 20000 });
  assert.deepEqual(r, { sent: true, attempts: 3 });
  assert.equal(calls.length, 3);
  assert.deepEqual(sleeps, [20000, 20000]);
});

test('cold failures are tried again until the time budget is used, then give up and say why, with no wait after the last try', async () => {
  const { fetchImpl, calls } = scripted(502);
  const { sleeps, sleepImpl, clock } = clockedSleeps();
  const r = await forwardApplication(ENV, RECORD, { fetchImpl, sleepImpl, clock, waitMs: 8000, budgetMs: 100000 });
  assert.equal(r.sent, false);
  assert.equal(r.reason, 'status-502');
  assert.equal(r.attempts, calls.length);
  assert.equal(sleeps.length, calls.length - 1);
  const waited = sleeps.reduce((a, b) => a + b, 0);
  assert.ok(waited <= 100000 && waited >= 80000, `waited ${waited}`);
});

test('a container that needs 75 seconds to wake (the 2026-12-17 case) is still reached', async () => {
  // Every try before the 75-second mark is refused with 503; the pretend clock only moves while the code waits.
  const calls = [];
  let t = 0;
  const fetchImpl = async (url, init) => { calls.push(t); return t >= 75000 ? { ok: true, status: 200 } : { ok: false, status: 503 }; };
  const r = await forwardApplication(ENV, RECORD, { fetchImpl, clock: () => t, sleepImpl: async (ms) => { t += ms; } });
  assert.equal(r.sent, true);
  assert.ok(r.attempts > 3);
});

test('a try that hangs is cut off at the time left, so the whole hand-off stays inside the budget', async () => {
  const timeouts = [];
  let t = 0;
  const fetchImpl = async (url, init) => { timeouts.push(init.signal ? 'signal' : 'none'); t += 15000; throw new Error('timed out'); };
  const r = await forwardApplication(ENV, RECORD, { fetchImpl, clock: () => t, sleepImpl: async (ms) => { t += ms; } });
  assert.equal(r.sent, false);
  assert.ok(t <= 100000 + 15000, `used ${t}`);
});

test('a network error or timeout counts as asleep and is tried again', async () => {
  const { fetchImpl } = scripted(new Error('connection reset'), 200);
  const { sleepImpl } = clockedSleeps();
  const r = await forwardApplication(ENV, RECORD, { fetchImpl, sleepImpl });
  assert.deepEqual(r, { sent: true, attempts: 2 });
});

test('a refusal that is not about sleeping (401, 400, 413) is not tried again', async () => {
  for (const status of [400, 401, 403, 413]) {
    const { fetchImpl, calls } = scripted(status);
    const { sleeps, sleepImpl } = clockedSleeps();
    const r = await forwardApplication(ENV, RECORD, { fetchImpl, sleepImpl });
    assert.deepEqual(r, { sent: false, reason: `status-${status}`, attempts: 1 });
    assert.equal(calls.length, 1);
    assert.deepEqual(sleeps, []);
  }
});

test('503 (asleep, or intake not set up) is tried again', async () => {
  const { fetchImpl, calls } = scripted(503);
  const { sleepImpl, clock } = clockedSleeps();
  const r = await forwardApplication(ENV, RECORD, { fetchImpl, sleepImpl, clock });
  assert.ok(r.attempts > 3);
  assert.equal(calls.length, r.attempts);
});

test('every try is signed again, so a late try is not older than the receiver allows', async () => {
  const { fetchImpl, calls } = scripted(502, 502, 200);
  const { sleepImpl } = clockedSleeps();
  let t = 1_700_000_000_000;
  const now = () => { t += 20000; return t; };
  await forwardApplication(ENV, RECORD, { fetchImpl, sleepImpl, now });
  const stamps = calls.map((c) => c.init.headers['X-Timestamp']);
  assert.equal(new Set(stamps).size, 3);
  const body = JSON.stringify(RECORD);
  for (const c of calls) {
    assert.equal(c.init.headers['X-Signature'], await signBody(ENV.PATCH_FACTORY_SECRET, c.init.headers['X-Timestamp'], body));
    assert.equal(c.init.body, body);
  }
});

test('nothing is sent when the website is not set up for the Factory', async () => {
  const { fetchImpl, calls } = scripted(200);
  const r = await forwardApplication({}, RECORD, { fetchImpl });
  assert.deepEqual(r, { sent: false, reason: 'not-configured', attempts: 0 });
  assert.equal(calls.length, 0);
});

test('the wake-up call is a plain GET of /api/version on the same host and never throws', async () => {
  const { fetchImpl, calls } = scripted(200);
  assert.equal(await wakeFactory(ENV, { fetchImpl }), true);
  assert.equal(calls[0].url, 'https://demo.example.test/api/version');
  assert.equal(calls[0].init.method, 'GET');
  assert.equal(await wakeFactory(ENV, { fetchImpl: async () => { throw new Error('down'); } }), false);
  assert.equal(await wakeFactory({}, { fetchImpl }), false);
});

test('the alert says which application, how many tries and why, and escapes what the applicant typed', () => {
  const m = buildForwardAlert({ ...RECORD, appName: '<b>Tell</b>' }, { sent: false, reason: 'status-502', attempts: 3 });
  assert.match(m.subject, /^\[Garden alert\] An application did NOT reach the Patch Factory: NC-20261201-ABCDEF12/);
  assert.match(m.text, /Tried 3 times/);
  assert.match(m.text, /bad gateway/);
  assert.ok(!m.html.includes('<b>Tell</b>'));
  assert.ok(m.html.includes('&lt;b&gt;Tell&lt;/b&gt;'));
});

test('the alert goes to the garden alerts address through Resend, and a failure to send never throws', async () => {
  const { fetchImpl, calls } = scripted(200);
  const r = await alertForwardFailed({ RESEND_API_KEY: 'k' }, RECORD, { sent: false, reason: 'error', attempts: 3 }, { fetchImpl });
  assert.equal(r.sent, true);
  assert.equal(calls[0].url, 'https://api.resend.com/emails');
  assert.deepEqual(JSON.parse(calls[0].init.body).to, [ALERT_TO]);
  assert.equal(ALERT_TO, 'gardenalerts@xleratorai.com');

  assert.equal((await alertForwardFailed({ RESEND_API_KEY: 'k' }, RECORD, {}, { fetchImpl: scripted(500).fetchImpl })).sent, false);
  assert.equal((await alertForwardFailed({ RESEND_API_KEY: 'k' }, RECORD, {}, { fetchImpl: scripted(new Error('x')).fetchImpl })).sent, false);
  assert.equal((await alertForwardFailed({}, RECORD, {}, { fetchImpl })).sent, false);
});
