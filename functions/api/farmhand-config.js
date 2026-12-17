// Tells a page whether Farmhand is switched on (served at /api/farmhand-config). Answers { mode: "off" | "test" | "on" }.
// It reveals nothing else: no limits, no model name, no keys. The answer is never cached, so flipping the switch is immediate.

import { farmhandMode } from '../lib/farmhand.js';

const HEADERS = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };

export async function onRequestGet({ env }) {
  return new Response(JSON.stringify({ mode: farmhandMode(env) }), { status: 200, headers: HEADERS });
}

export async function onRequest() {
  return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: HEADERS });
}
