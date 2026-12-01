// Sends a signed copy of a new application to Data Orchestrator, which hands it to the Patch Factory.
// Used by ../api/application.js after the team has been emailed. It never changes what the applicant sees:
// the result comes back to the caller, which decides whether to tell a person (see alertForwardFailed).
//
// The receiving container sleeps when nobody is using it, and the first request after it has slept gets a 502
// while it wakes (about 26 seconds). So a failure that looks like "asleep" is tried again after a wait:
//   * retried: 502, 503, 504, 408, 429, a network error, a timeout;
//   * never retried: anything else (400, 401, 403, 413 ... mean the call is wrong, not that the app is asleep).
// Every try is signed again, because the receiver refuses a signature older than five minutes. The receiver stores a
// reference only once (it answers "duplicate"), so a try that arrives after an earlier one that timed out is safe.
//
// Signature: hex( HMAC-SHA256( secret, "<timestamp>.<body>" ) ), timestamp in seconds, sent as
// X-Timestamp and X-Signature. The receiver is DataOrchestrator/backend/intake_signing.py.
//
// Settings (Pages > Settings > Variables and Secrets): PATCH_FACTORY_URL (the full intake address),
// PATCH_FACTORY_SECRET (the shared secret). If either is missing, nothing is sent.

const enc = new TextEncoder();
const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export const RETRY_STATUSES = new Set([408, 429, 502, 503, 504]);
export const DEFAULTS = { attempts: 3, waitMs: 20000, timeoutMs: 15000 };

export async function signBody(secret, timestamp, body) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return toHex(await crypto.subtle.sign('HMAC', key, enc.encode(`${timestamp}.${body}`)));
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// One try. Returns { sent } or { sent: false, reason, retry }.
async function tryOnce(env, body, { fetchImpl, now, timeoutMs, id }) {
  try {
    const timestamp = String(Math.floor(now() / 1000));
    const signature = await signBody(env.PATCH_FACTORY_SECRET, timestamp, body);
    const res = await fetchImpl(env.PATCH_FACTORY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Timestamp': timestamp, 'X-Signature': signature },
      body,
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined,
    });
    if (res.ok) return { sent: true };
    console.error('Patch Factory intake responded', res.status, 'for', id);
    return { sent: false, reason: `status-${res.status}`, retry: RETRY_STATUSES.has(res.status) };
  } catch (err) {
    console.error('Could not reach the Patch Factory intake for', id, ':', err && err.message ? err.message : err);
    return { sent: false, reason: 'error', retry: true };
  }
}

export async function forwardApplication(env, record, opts = {}) {
  const { fetchImpl = fetch, now = () => Date.now(), sleepImpl = sleep } = opts;
  const attempts = opts.attempts || DEFAULTS.attempts;
  const waitMs = opts.waitMs != null ? opts.waitMs : DEFAULTS.waitMs;
  const timeoutMs = opts.timeoutMs || DEFAULTS.timeoutMs;
  if (!env || !env.PATCH_FACTORY_URL || !env.PATCH_FACTORY_SECRET) return { sent: false, reason: 'not-configured', attempts: 0 };

  const id = record && record.id;
  const body = JSON.stringify(record);
  let last = { sent: false, reason: 'error', retry: true };
  for (let n = 1; n <= attempts; n += 1) {
    last = await tryOnce(env, body, { fetchImpl, now, timeoutMs, id });
    if (last.sent) return { sent: true, attempts: n };
    if (!last.retry) return { sent: false, reason: last.reason, attempts: n };
    if (n < attempts) await sleepImpl(waitMs);
  }
  return { sent: false, reason: last.reason, attempts };
}

// The "wake up" call: a plain GET to the same container, so it is already awake when the application arrives.
// Returns nothing useful; the answer is ignored.
export async function wakeFactory(env, { fetchImpl = fetch } = {}) {
  if (!env || !env.PATCH_FACTORY_URL) return false;
  try {
    const url = new URL('/api/version', env.PATCH_FACTORY_URL);
    await fetchImpl(url.toString(), { method: 'GET', signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(30000) : undefined });
    return true;
  } catch (_) {
    return false;
  }
}
