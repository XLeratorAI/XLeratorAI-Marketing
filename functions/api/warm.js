// Quiet "wake up" call for the New Client form (served at /api/warm).
// The page calls it once, the first time a person types in the form, so the Patch Factory's container is already
// awake by the time they press Send. It answers at once (204) and makes the call in the background.
// It sends no data and reads nothing back. To stop scanners keeping the container awake, at most one call is made
// every 4 minutes (the last call is remembered in Cloudflare's cache).

import { wakeFactory } from '../lib/forward.js';

const MARK = 'https://xleratorai.com/__warm-marker';
const EVERY_SECONDS = 240;

export async function onRequestPost(context) {
  const { env } = context;
  try {
    const cache = typeof caches !== 'undefined' ? caches.default : null;
    if (cache && (await cache.match(MARK))) return new Response(null, { status: 204 });
    if (cache) await cache.put(MARK, new Response('1', { headers: { 'Cache-Control': `max-age=${EVERY_SECONDS}` } }));
  } catch (_) { /* no cache available: just make the call */ }
  const wake = wakeFactory(env);
  if (typeof context.waitUntil === 'function') context.waitUntil(wake);
  return new Response(null, { status: 204 });
}

export async function onRequest() {
  return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: { 'Content-Type': 'application/json' } });
}
