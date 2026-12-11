// "Are we taking new first looks right now?" for the New Client form (served at /api/capacity).
// The page asks once, when a person first moves or types, and shows an "at capacity" note if the answer is no.
// The answer comes from the Patch Factory and is remembered for 5 minutes in Cloudflare's cache, so visitors do not keep its container awake.
// Anything wrong (asleep, slow, not set up) counts as open: the note must never turn someone away by mistake, and the Factory checks again itself.

const MARK = 'https://xleratorai.com/__capacity-answer';
const KEEP_SECONDS = 300;
const WAIT_MS = 40000;          // the Factory's container sleeps when idle and takes about half a minute to wake

const respond = (open) => new Response(JSON.stringify({ open }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

// true or false from the Factory, or null if it could not say.
async function askFactory(env) {
  if (!env || !env.PATCH_FACTORY_URL) return null;
  try {
    const url = new URL('/api/patch-factory/open', env.PATCH_FACTORY_URL).toString();
    const res = await fetch(url, { signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(WAIT_MS) : undefined });
    if (!res.ok) return null;
    const data = await res.json();
    return data && typeof data.open === 'boolean' ? data.open : null;
  } catch (_) {
    return null;
  }
}

export async function onRequestGet({ env }) {
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  try {
    const kept = cache && (await cache.match(MARK));
    if (kept) return respond((await kept.text()) !== 'full');
  } catch (_) { /* no cache available: just ask */ }
  const open = await askFactory(env);
  if (open !== null && cache) {
    try { await cache.put(MARK, new Response(open ? 'open' : 'full', { headers: { 'Cache-Control': `max-age=${KEEP_SECONDS}` } })); } catch (_) { /* ask again next time */ }
  }
  return respond(open !== false);
}

export async function onRequest() {
  return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: { 'Content-Type': 'application/json' } });
}
