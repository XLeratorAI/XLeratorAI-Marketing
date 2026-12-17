// Run with: node --test "tests/*.test.js"
import test from 'node:test';
import assert from 'node:assert/strict';

import { farmhandMode, sameSecret, askAnthropic } from '../functions/lib/farmhand.js';
import { onRequestGet as configGet, onRequest as configAny } from '../functions/api/farmhand-config.js';
import { onRequestPost as ping } from '../functions/api/farmhand-ping.js';

function fakeFetch(handler) {
  const real = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => { calls.push({ url: String(url), init }); return handler(url, init); };
  return { calls, restore: () => { globalThis.fetch = real; } };
}
const req = (headers = {}) => new Request('https://xleratorai.com/api/farmhand-ping', { method: 'POST', headers });
const OK = { ANTHROPIC_API_KEY: 'sk-test-key', FARMHAND_MODEL: 'test-model', FARMHAND_PING_SECRET: 'long-secret' };

test('the build switch is off unless it says test or on, whatever else is there', () => {
  assert.equal(farmhandMode({}), 'off');
  assert.equal(farmhandMode(undefined), 'off');
  assert.equal(farmhandMode({ FARMHAND_MODE: '' }), 'off');
  assert.equal(farmhandMode({ FARMHAND_MODE: 'yes' }), 'off');
  assert.equal(farmhandMode({ FARMHAND_MODE: 'true' }), 'off');
  assert.equal(farmhandMode({ FARMHAND_MODE: ' ON ' }), 'on');
  assert.equal(farmhandMode({ FARMHAND_MODE: 'Test' }), 'test');
});

test('the config answer carries only the mode and is never cached', async () => {
  const res = await configGet({ env: { FARMHAND_MODE: 'test', ANTHROPIC_API_KEY: 'sk-secret', FARMHAND_MODEL: 'm' } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await res.json(), { mode: 'test' });
  assert.equal((await configAny()).status, 405);
});

test('secrets compare equal only when identical', () => {
  assert.equal(sameSecret('abc', 'abc'), true);
  assert.equal(sameSecret('abc', 'abd'), false);
  assert.equal(sameSecret('abc', 'abcd'), false);
  assert.equal(sameSecret('', ''), false);
  assert.equal(sameSecret(undefined, 'x'), false);
});

test('the ping does not exist unless its secret is set, and needs the right header', async () => {
  const f = fakeFetch(() => { throw new Error('must not be called'); });
  try {
    assert.equal((await ping({ request: req(), env: { ...OK, FARMHAND_PING_SECRET: undefined } })).status, 404);
    assert.equal((await ping({ request: req(), env: OK })).status, 401);
    assert.equal((await ping({ request: req({ 'x-farmhand-ping': 'wrong-secret' }), env: OK })).status, 401);
    assert.equal(f.calls.length, 0);
  } finally { f.restore(); }
});

test('the ping names what is missing, never a value', async () => {
  const f = fakeFetch(() => { throw new Error('must not be called'); });
  try {
    const res = await ping({ request: req({ 'x-farmhand-ping': 'long-secret' }), env: { FARMHAND_PING_SECRET: 'long-secret' } });
    assert.equal(res.status, 500);
    const body = await res.json();
    assert.deepEqual(body.missing, ['ANTHROPIC_API_KEY', 'FARMHAND_MODEL']);
  } finally { f.restore(); }
});

test('the ping makes one small fixed call to Anthropic with the key and model from settings', async () => {
  const f = fakeFetch(() => new Response(JSON.stringify({ model: 'test-model', content: [{ type: 'text', text: 'Hello there, nice to meet' }], usage: { input_tokens: 21, output_tokens: 7 } })));
  try {
    const res = await ping({ request: req({ 'x-farmhand-ping': 'long-secret' }), env: OK });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.reply, 'Hello there, nice to meet');
    assert.deepEqual(body.usage, { input: 21, output: 7 });
    assert.equal(f.calls.length, 1);
    const { url, init } = f.calls[0];
    assert.equal(url, 'https://api.anthropic.com/v1/messages');
    assert.equal(init.headers['x-api-key'], 'sk-test-key');
    const sent = JSON.parse(init.body);
    assert.equal(sent.model, 'test-model');
    assert.equal(sent.max_tokens, 30);
    assert.equal(JSON.stringify(body).includes('sk-test-key'), false);
  } finally { f.restore(); }
});

test('when Anthropic refuses, the ping says so without passing on its reply', async () => {
  const f = fakeFetch(() => new Response('{"error":{"message":"invalid x-api-key sk-test-key"}}', { status: 401 }));
  try {
    const res = await ping({ request: req({ 'x-farmhand-ping': 'long-secret' }), env: OK });
    assert.equal(res.status, 502);
    const text = await res.text();
    assert.equal(text.includes('sk-test-key'), false);
    assert.equal(JSON.parse(text).upstreamStatus, 401);
  } finally { f.restore(); }
});

test('a network failure becomes status 0, not a crash', async () => {
  const f = fakeFetch(() => { throw new Error('boom'); });
  try {
    await assert.rejects(() => askAnthropic({ apiKey: 'k', model: 'm', system: 's', messages: [] }), (e) => e.status === 0);
  } finally { f.restore(); }
});
