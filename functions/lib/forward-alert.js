// The email sent to the garden alerts address when an application could not be handed to the Patch Factory.
// The applicant is NOT told: the team already has the application (the team email and the stored record), and the
// applicant's screen says it was received, which is true. This tells a person that the Factory never got it.
// Kept out of the route file so the route only exports request handlers.

export const ALERT_TO = 'gardenalerts@xleratorai.com';

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clip = (s, n) => String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').slice(0, n);

const REASONS = {
  error: 'it could not be reached (no answer)',
  'status-401': 'it refused the signature (the shared secret may be out of step)',
  'status-400': 'it refused the application as invalid',
  'status-413': 'it refused the application as too large',
  'status-502': 'it answered "bad gateway" every time (still waking, or down)',
  'status-503': 'it answered "unavailable" every time (asleep, or intake is not set up)',
  'status-504': 'it timed out every time',
};
export const reasonText = (reason) => REASONS[reason] || `it answered "${reason}"`;

export function buildForwardAlert(record, result) {
  const id = record && record.id ? record.id : 'unknown';
  const app = clip(record && record.appName, 120);
  const company = clip(record && record.companyName, 120);
  const who = clip(record && record.email, 160);
  const tries = result && result.attempts ? result.attempts : 0;
  const why = reasonText(result && result.reason);
  const subject = clip(`[Garden alert] An application did NOT reach the Patch Factory: ${id}${app ? ', ' + app : ''}`, 200);

  const text = [
    `Application ${id} was received and the team was emailed, but it was not handed to the Patch Factory.`,
    `Tried ${tries} time${tries === 1 ? '' : 's'}; ${why}.`,
    '',
    company ? `Company: ${company}` : '',
    app ? `App: ${app}` : '',
    who ? `Applicant: ${who}` : '',
    '',
    `The full application is in the "New client application ${id}" email to newclient@xleratorai.com`,
    `(and in the stored record application:${id} if that is set up). The applicant has been told it was received.`,
    '',
    'What to do: open the Patch Factory and check Applications. If this reference is not there, the run has not started.',
  ].filter((l, i, a) => l !== '' || (a[i - 1] !== '' && i !== 0)).join('\n');

  const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;color:#0f1f38">
<p style="margin:0 0 6px;font-size:12px;color:#6b7a90">Patch Factory &middot; Garden alerts</p>
<h2 style="margin:0 0 12px;font-size:18px;color:#b3261e">An application did not reach the Patch Factory</h2>
<p style="margin:0 0 10px"><strong>${esc(id)}</strong> was received and the team was emailed, but it was not handed to the Patch Factory.
Tried ${tries} time${tries === 1 ? '' : 's'}; ${esc(why)}.</p>
<table style="font-size:14px;margin:0 0 12px">
${company ? `<tr><td style="padding:2px 12px 2px 0;color:#5a6e8a">Company</td><td>${esc(company)}</td></tr>` : ''}
${app ? `<tr><td style="padding:2px 12px 2px 0;color:#5a6e8a">App</td><td>${esc(app)}</td></tr>` : ''}
${who ? `<tr><td style="padding:2px 12px 2px 0;color:#5a6e8a">Applicant</td><td>${esc(who)}</td></tr>` : ''}
</table>
<p style="margin:0 0 10px">The full application is in the <em>New client application ${esc(id)}</em> email to newclient@xleratorai.com
(and in the stored record <code>application:${esc(id)}</code> if that is set up). The applicant has been told it was received.</p>
<p style="margin:0">What to do: open the Patch Factory and check Applications. If this reference is not there, the run has not started.</p>
</div>`;

  return { subject, text, html };
}

// Sends the alert straight from the website's function (not through the Factory, which is what is down).
// Never throws: returns { sent, error }.
export async function alertForwardFailed(env, record, result, { fetchImpl = fetch, from = 'XLeratorAI <noreply@xleratorai.com>' } = {}) {
  if (!env || !env.RESEND_API_KEY) return { sent: false, error: 'no-resend-key' };
  const m = buildForwardAlert(record, result);
  try {
    const res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [env.GARDEN_ALERT_EMAIL || ALERT_TO], subject: m.subject, html: m.html, text: m.text }),
    });
    if (!res.ok) { console.error('Garden alert email failed:', res.status); return { sent: false, error: `status-${res.status}` }; }
    return { sent: true };
  } catch (err) {
    console.error('Garden alert email failed:', err && err.message ? err.message : err);
    return { sent: false, error: 'error' };
  }
}
