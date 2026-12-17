// Farmhand (the AI helper on the website forms): shared helpers. See the plan "Farmhand Comes Alive" in the Master Plan folder.
//
// Phase 0 only: the build switch and a plain call to Anthropic. Nothing here talks to a visitor yet.
//
// The build switch is the Pages variable FARMHAND_MODE:
//   off  - Farmhand does not exist for anyone (the default, and what any unknown value means)
//   test - only people who open the page with ?farmhand=1 (or ?farmhand=rehearse) get him
//   on   - everyone is offered him
// Settings (Pages > Settings > Variables and Secrets): ANTHROPIC_API_KEY (secret), FARMHAND_MODE, FARMHAND_MODEL.

export const MODES = ['off', 'test', 'on'];

export function farmhandMode(env) {
  const m = String((env && env.FARMHAND_MODE) || '').trim().toLowerCase();
  return MODES.includes(m) ? m : 'off';
}

// Compare two secrets without stopping at the first different character.
export function sameSecret(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const API_URL = 'https://api.anthropic.com/v1/messages';
const API_VERSION = '2023-06-01';

// One plain call to the Messages API. Returns { text, usage: { input, output }, model }.
// On failure it throws an Error with .status (the HTTP status, or 0 for a timeout or network error).
// It never puts the provider's reply body into the error, so nothing from it can leak to a visitor.
// Optional: tools + toolChoice make the model answer through one named tool, so its answer is structured data
// (returned as toolInput) instead of free text.
export async function askAnthropic({ apiKey, model, system, messages, maxTokens = 300, timeoutMs = 20000, tools, toolChoice }) {
  const payload = { model, max_tokens: maxTokens, system, messages };
  if (tools) payload.tools = tools;
  if (toolChoice) payload.tool_choice = toolChoice;
  let res;
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'x-api-key': apiKey, 'anthropic-version': API_VERSION, 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (_) {
    const e = new Error('Could not reach the AI service.'); e.status = 0; throw e;
  }
  if (!res.ok) { const e = new Error(`The AI service answered ${res.status}.`); e.status = res.status; throw e; }
  const data = await res.json();
  const blocks = data.content || [];
  const text = blocks.filter((b) => b && b.type === 'text').map((b) => b.text).join('');
  const tool = blocks.find((b) => b && b.type === 'tool_use');
  return { text, toolInput: tool ? tool.input : null, usage: { input: data.usage?.input_tokens ?? 0, output: data.usage?.output_tokens ?? 0 }, model: data.model || model };
}
