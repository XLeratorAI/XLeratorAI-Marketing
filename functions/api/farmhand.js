// Farmhand's conversation (served at /api/farmhand). All the logic is in ../lib/farmhand-chat.js, so this file
// only exports request handlers. It does nothing unless FARMHAND_MODE is test or on.
import { handleFarmhand } from '../lib/farmhand-chat.js';

export async function onRequestPost({ request, env }) {
  return handleFarmhand({ request, env });
}

export async function onRequest() {
  return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: { 'Content-Type': 'application/json' } });
}
