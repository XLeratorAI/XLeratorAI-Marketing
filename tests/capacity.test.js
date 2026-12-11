// Run with: node --test "tests/*.test.js"
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { onRequestGet } from '../functions/api/capacity.js';

const ENV = { PATCH_FACTORY_URL: 'https://demo.example.test/api/do/intake/new-client' };

function setup(answer) {
  const realFetch = globalThis.fetch;
  const realCaches = globalThis.caches;
  const store = new Map();
  const calls = [];
  globalThis.caches = { default: { match: async (k) => store.get(k)?.clone(), put: async (k, v) => { store.set(k, v); } } };
  globalThis.fetch = async (url) => { calls.push(String(url)); return answer(); };
  return { calls, restore: () => { globalThis.fetch = realFetch; globalThis.caches = realCaches; } };
}

const ask = async (env = ENV) => (await onRequestGet({ env })).json();

test('it passes on a "full" answer and remembers it, so the Factory is asked once', async () => {
  const s = setup(() => new Response('{"open":false}'));
  try {
    assert.deepEqual(await ask(), { open: false });
    assert.deepEqual(await ask(), { open: false });
    assert.deepEqual(s.calls, ['https://demo.example.test/api/patch-factory/open']);
  } finally { s.restore(); }
});

for (const [why, answer] of [
  ['a sleeping container', () => new Response('bad gateway', { status: 502 })],
  ['a network failure', () => { throw new Error('offline'); }],
  ['nonsense', () => new Response('{"open":"no"}')],
]) {
  test(`${why} counts as open and is not remembered`, async () => {
    const s = setup(answer);
    try {
      assert.deepEqual(await ask(), { open: true });
      assert.deepEqual(await ask(), { open: true });
      assert.equal(s.calls.length, 2);
    } finally { s.restore(); }
  });
}

test('with no Factory set up it is open and calls nothing', async () => {
  const s = setup(() => new Response('{"open":false}'));
  try {
    assert.deepEqual(await ask({}), { open: true });
    assert.equal(s.calls.length, 0);
  } finally { s.restore(); }
});

test('the form has the at-capacity note and asks only after a person does something', () => {
  const page = readFileSync(new URL('../new-client.html', import.meta.url), 'utf8');
  assert.match(page, /id="ncFull" hidden/);
  assert.match(page, /Sorry, we&rsquo;re at capacity right now\./);
  assert.match(page, /fetch\('\/api\/capacity'\)/);
  assert.match(page, /'pointerdown', 'pointermove', 'keydown', 'touchstart'/);
});
