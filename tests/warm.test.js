// Run with: node --test "tests/*.test.js"
import test from 'node:test';
import assert from 'node:assert/strict';

import { onRequestPost } from '../functions/api/warm.js';

const ENV = { PATCH_FACTORY_URL: 'https://demo.example.test/api/do/intake/new-client', PATCH_FACTORY_SECRET: 's' };

function setup() {
  const realFetch = globalThis.fetch;
  const realCaches = globalThis.caches;
  const store = new Map();
  const calls = [];
  globalThis.caches = { default: { match: async (k) => store.get(k), put: async (k, v) => { store.set(k, v); } } };
  globalThis.fetch = async (url) => { calls.push(String(url)); return new Response('{}'); };
  const pending = [];
  const ctx = () => ({ env: ENV, waitUntil: (p) => pending.push(p) });
  const restore = () => { globalThis.fetch = realFetch; globalThis.caches = realCaches; };
  return { calls, pending, ctx, restore };
}

test('the first call wakes the Factory and answers at once; a second call within minutes does nothing', async () => {
  const s = setup();
  try {
    const a = await onRequestPost(s.ctx());
    assert.equal(a.status, 204);
    await Promise.all(s.pending);
    assert.deepEqual(s.calls, ['https://demo.example.test/api/version']);
    const b = await onRequestPost(s.ctx());
    assert.equal(b.status, 204);
    await Promise.all(s.pending);
    assert.equal(s.calls.length, 1);
  } finally { s.restore(); }
});
