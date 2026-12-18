# XLeratorAI-Marketing
Company web site and marketing


## Hosting

The site is hosted on **Cloudflare Pages** (project `xleratorai-marketing`), deployed from the `main` branch. Push to `main` and it goes live; there is nothing else to run.

- The pages are plain HTML files in the repo root. `build.js` copies the public files into `dist/` (it skips `api/`, `functions/`, package files and dot-files, so a new page or image is picked up automatically).
- The contact form posts to `/api/contact`, which is the Pages Function in `functions/api/contact.js`. It uses Cloudflare Turnstile for the spam check and Resend to send the two emails. Its secrets (`RESEND_API_KEY`, `TURNSTILE_SECRET_KEY`) live in the Pages project settings, not in the repo.
- Cloudflare serves `contact.html` at `/contact` (and redirects the old `.html` address).
- Do not add a `build` script to `package.json`.

## New Client Application (`/new-client`)

An unlisted, `noindex` page (`new-client.html`) where a prospective client applies in seven steps: about you, company, name and web address, the idea, care and rules, help wanted, review. It is not linked from the navigation yet; give people the address directly.

- **Web address check.** The page calls `/api/domain-check` (`functions/api/domain-check.js`, logic in `functions/lib/domain.js`). It uses free public lookups (RDAP through rdap.org, plus DNS over HTTPS at Cloudflare), so it needs no key or account. It says whether a name looks available or is registered (registrar, expiry, whether the name servers are at Cloudflare). The answer is information only: price and availability are confirmed at registration. rdap.org returns 403 without a User-Agent, so the code sends one, and it rate-limits heavy use (429), in which case the DNS check alone answers and the result is marked "not confirmed".
- **Submit.** `/api/application` (`functions/api/application.js`, rules and email in `functions/lib/application.js`) re-checks every field on the server, verifies Turnstile (fails closed), re-runs the domain checks, stores a record if a KV namespace is bound, and emails **newclient@xleratorai.com**. **It sends nothing to the applicant**: they are shown a reference number (`NC-YYYYMMDD-XXXXXXXX`) on screen and we contact them ourselves. A hidden trap field catches bots (it answers "success" and does nothing).
- **Settings.** Uses the same Pages secrets as the contact form (`RESEND_API_KEY`, `TURNSTILE_SECRET_KEY`). Optional: bind a KV namespace named `APPLICATIONS` (Pages > Settings > Bindings) to keep a record of each application; without it the team email is the only record. Keys are `application:<reference>`.
- **Patch Factory hand-off.** After the team email succeeds, `functions/lib/forward.js` posts a signed copy of the record (HMAC-SHA256 over `<timestamp>.<body>`) to Data Orchestrator (`PATCH_FACTORY_URL`, `PATCH_FACTORY_SECRET`, both Pages secrets; nothing is sent if either is missing). The receiving container sleeps when idle and answers 502 while it wakes (about 26 seconds), so the function tries up to 3 times, 20 seconds apart (only for 408, 429, 502, 503, 504, a timeout or a network error; a 400, 401 or 413 is not retried), signing each try again. The applicant's page waits for this ("Still sending… up to a minute" appears after 6 seconds) and always ends on success, because the team email and the stored record already exist. If every try fails, `functions/lib/forward-alert.js` emails **gardenalerts@xleratorai.com** straight from Resend (override with `GARDEN_ALERT_EMAIL`) and the stored record, if there is one, is marked `not-forwarded`. The first time a person types in the form the page also calls `/api/warm` (`functions/api/warm.js`), which pings the Factory's `/api/version` at most once every 4 minutes so it is awake by the time they press Send. The receiver stores a reference only once, so a repeat try is safe. Tests: `node --test "tests/*.test.js"` (no network). The receiving side is `DataOrchestrator/backend/intake_routes.py` in the Accelerators repo.
- **Mail setup.** `newclient@xleratorai.com` is a Google Group. For the emails to arrive, the group must accept posts from outside (the sender is noreply@xleratorai.com through Resend), the same as `info@`.
- **Sensitive answers.** Ticking health, children, ID numbers, other people's accounts, or storing card or bank details yourselves puts `[SENSITIVE]` in the subject and a red banner in the email. Those applications are reviewed first. Taking payments through a provider (Stripe, Square) is recorded in the email but is not flagged.
- **Draft saving.** The page keeps unsent answers in the browser's local storage (never the security check or passwords) and clears them on submit.
- **Privacy notice.** `privacy.html` (served at `/privacy`, also noindex for now) is linked from the form's notes, the agree tick-box and the footer of these two pages. It describes what we collect, the providers (Cloudflare, Resend, Google Workspace, public lookup services, Google Fonts), retention (12 months for applications not taken forward, 24 months for contact messages) and how to ask for removal (info@xleratorai.com, within 30 days). Keep it in step with what the code really does, and have a lawyer read it before the pages are linked publicly.

## Farmhand (the AI helper on the forms): Phase 0

Plan: `Patch Automation\Master Plan\Farmhand-Comes-Alive\` (Documents repo, not here). Nothing here is visible to visitors yet.

- `functions/lib/farmhand.js`: the build switch (`farmhandMode`) and one plain call to the Anthropic Messages API (`askAnthropic`). Provider error bodies are never passed on.
- `functions/api/farmhand-config.js` (`/api/farmhand-config`): answers `{ mode: "off" | "test" | "on" }` from the Pages variable `FARMHAND_MODE`. Unset or unknown means `off`.
- `functions/api/farmhand-ping.js` (`/api/farmhand-ping`): owner-only connection test. It returns 404 unless `FARMHAND_PING_SECRET` is set, needs that value in the header `x-farmhand-ping`, and sends one fixed tiny message. Remove the secret or the file once Farmhand's own endpoint exists.
- Pages settings: `ANTHROPIC_API_KEY` (secret), `FARMHAND_MODE`, `FARMHAND_MODEL`, `FARMHAND_PING_SECRET` (secret). Later phases add a KV binding for counters and a second Turnstile widget.
- Rule for every phase: with `FARMHAND_MODE=off` the forms behave exactly as before, and Farmhand never sends a form or ticks the agreement for a person.

## Farmhand: Phase 1 (the new-client form)

Visible only when `FARMHAND_MODE` is `test` (a page opened with `?farmhand=1` or `?farmhand=rehearse`) or `on` (everyone). With `off` the page loads nothing extra.

- **One line in `new-client.html`**: `<script src="/farmhand/farmhand.js" defer>`. Everything else is new files: `farmhand/farmhand.js` and `farmhand/farmhand.css` (the panel, the corner switch, the form filler), `functions/api/farmhand.js` and `functions/lib/farmhand-chat.js` (`/api/farmhand`: the conversation, limits and safety checks).
- **He asks, he does not decide.** On arrival he asks "walk me through it, or use the form yourself?". The answer is remembered (`localStorage`, or `sessionStorage` in test mode, key `fh_state_v1`) and the corner switch brings him back. The form is never replaced: he fills its own boxes, fires the events typing fires, and presses its own Next button. He never ticks the agreement and never presses Send.
- **`?farmhand=rehearse`** also blocks the form's submit and its `/api/application` and `/api/warm` calls, so nothing can be sent while trying him out.
- **Server.** `POST /api/farmhand` with `action: "start"` (needs a passed Turnstile check, uses the same site key and secret as the form; returns a signed session) or `action: "chat"` (one turn). The model answers through one forced tool (`reply`: what to say, answers to put in boxes, which box it is asking about, ready). Answers are validated (known keys only, email shape, `privateInfo` one of no/yes/not_sure, no secrets) and the session count and cost live in KV under keys that start `fh:`.
- **Limits** (all can be set with Pages variables): 30 messages and $0.25 per conversation, 3 conversations per visitor per day, $5 per day for the whole site (`FARMHAND_MAX_MESSAGES`, `FARMHAND_CONVO_USD`, `FARMHAND_STARTS_PER_DAY`, `FARMHAND_DAILY_USD`). Prices used to count cost: `FARMHAND_PRICE_IN` / `FARMHAND_PRICE_OUT` in dollars per million tokens (defaults 1 and 5 are guesses). When a limit or an error hits, he says he needs a rest and the regular form carries on.
- **Counters use the `FARMHAND_LIMITS` KV binding if there is one, otherwise the existing `APPLICATIONS` binding** (counters only; keys all start `fh:`). Sessions are signed with `FARMHAND_SESSION_SECRET`, or `FARMHAND_PING_SECRET` if that is not set.
- **Secrets typed to him** (passwords, keys, card or ID numbers) are caught on the server, never sent to the AI, removed from his history and from the page.
- **Before turning it `on` for visitors:** the privacy notice must say that what people type to Farmhand is sent to an AI service (Anthropic), and a lawyer should read it. Also give Farmhand a separate Anthropic key with its own spend limit.
- **Trying it without Cloudflare:** the test bench is not in the repo (it lived in the session's scratch folder). Tests: `node --test "tests/*.test.js"`.

## Farmhand: voice (Phase 1b)

On the new-client form Farmhand can now talk. At the greeting the person picks **Yes, let's talk**, **Type with Farmhand** or **I'll use the form**. A speaker button in his header switches voice on and off at any time, and the corner switch still brings him back or puts him away.

- **How it works.** He speaks with the browser's own voice (`speechSynthesis`) and listens with the browser's own speech recognition (`SpeechRecognition`, or `webkitSpeechRecognition`). What he hears goes through exactly the same path as typing, so the server only ever receives text. No audio is recorded or stored by us; the browser's speech service hears the voice (in Chrome that is a Google service). The panel says so in its footer. **The privacy notice must say this before `FARMHAND_MODE=on`.**
- **Hands-free loop.** He speaks, then listens automatically; the mic button stops listening and sends what was heard, or starts it again. After two silent listens he waits for a tap. Starting to type stops listening. A page reload needs one tap ("Tap to talk with Farmhand") because browsers do not allow sound before a tap.
- **No support or no microphone.** Browsers without speech recognition (Firefox) get the typed Farmhand, unchanged. A blocked microphone gives a plain message and typing.
- **Server.** `/api/farmhand` `chat` takes `voice: true`, which adds `VOICE_NOTE` to the prompt (two short sentences, spoken emails turned into addresses and read back, no lists). The reply tool gained `speak` (what to say aloud when it differs from the text, such as an email read back) and `action: "review"` (only honoured when every required answer is in). `action: "review"` moves to the review page only; it never ticks the agreement or sends.
- **Character.** His face is the cropped Farmhand art, bigger in voice mode, bobbing while he speaks and ringed in blue while he listens. Lip-sync and a drawn character are a later stage.
- **Security check.** The session (Turnstile) is now fetched while he asks his first question, so the first spoken answer is not kept waiting.
- **Not tested with a real microphone in a headless browser.** The bench uses stand-ins for the two speech services (`stubvoice.js` in the session scratch folder). A real try in Chrome is the first real test of the audio.

### Farmhand: the cartoon face

When the voice is on, the panel shows an animated cartoon Farmhand (`farmhand/farmhand-avatar.js`, about 18 KB of hand-drawn vector art, fetched only when someone turns the voice on; it replaces the old photo with a pulsing ring). He blinks, glances, breathes, sways, waves hello, tilts his head to listen and looks up while thinking. His mouth follows the words he is saying: the browser's voice gives us no sound to measure, so the mouth is driven from the spoken text (vowel and consonant shapes) and re-synced at each word the browser reports. It does no work while hidden, and `prefers-reduced-motion` turns off the swaying and waving. The source drawing and the recorded-voice test page live in the Patch Automation `Farmhand-Comes-Alive\Talking-Test` folder; edit the drawing there and regenerate.
