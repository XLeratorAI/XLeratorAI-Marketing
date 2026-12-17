// Phase 0 connection test for Farmhand (served at /api/farmhand-ping). Proves the host can reach Anthropic with the key and model
// that were set in Pages, and tells you what the call cost in tokens. It is for the site owner, not visitors:
//   - it does not exist (404) unless the secret FARMHAND_PING_SECRET is set,
//   - it needs that secret in the header x-farmhand-ping,
//   - it sends a fixed tiny message, so a visitor can never choose what is asked.
// Remove the secret (or this file) once Farmhand's own endpoint exists.

import { askAnthropic, sameSecret } from '../lib/farmhand.js';

const HEADERS = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const respond = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: HEADERS });

export async function onRequestPost({ request, env }) {
  if (!env.FARMHAND_PING_SECRET) return respond({ error: 'Not found' }, 404);
  if (!sameSecret(request.headers.get('x-farmhand-ping') || '', env.FARMHAND_PING_SECRET)) return respond({ error: 'Not allowed' }, 401);

  const missing = ['ANTHROPIC_API_KEY', 'FARMHAND_MODEL'].filter((k) => !env[k]);
  if (missing.length) return respond({ ok: false, error: 'Not set up yet', missing }, 500);

  const started = Date.now();
  try {
    const r = await askAnthropic({
      apiKey: env.ANTHROPIC_API_KEY,
      model: env.FARMHAND_MODEL,
      system: 'This is a connection test. Reply with exactly five words.',
      messages: [{ role: 'user', content: 'Say hello.' }],
      maxTokens: 30,
      timeoutMs: 15000,
    });
    return respond({ ok: true, model: r.model, reply: r.text, usage: r.usage, ms: Date.now() - started });
  } catch (e) {
    return respond({ ok: false, error: 'The AI service did not answer', upstreamStatus: e.status ?? 0 }, 502);
  }
}

export async function onRequest() {
  return respond({ error: 'Method not allowed' }, 405);
}
