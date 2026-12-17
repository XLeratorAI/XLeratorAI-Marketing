// Farmhand, the AI helper on the New Client form (loaded by one line at the end of new-client.html).
// See the plan "Farmhand Comes Alive" (Master Plan folder), Phase 1.
//
// It does nothing at all unless /api/farmhand-config says "on" (everyone) or "test" (only a page opened with ?farmhand=1
// or ?farmhand=rehearse). ?farmhand=rehearse also makes it impossible to send the form or wake the servers, for trying him out.
//
// How it works with the form: it does not replace the form. It fills the form's own boxes (and fires the same events typing
// does, so the form's draft saving and checks run as normal) and presses the form's own Next button. It never ticks the
// agreement and never presses Send: the person does both.
// All text from the server or the person goes on the page with textContent, never as HTML.
(function () {
  'use strict';
  var form = document.getElementById('ncForm');
  if (!form) return;

  var TS_SITEKEY = window.FH_TS_SITEKEY || '0x4AAAAAAF9q_gljmTayigh5';   // the same public Turnstile key the form uses
  var testParam = new URLSearchParams(location.search).get('farmhand');   // '1', 'rehearse' or null
  var rehearse = testParam === 'rehearse';
  var FIELDS = ['yourName', 'email', 'companyName', 'appName', 'idea', 'audience', 'privateInfo', 'notes'];
  var REQUIRED = ['yourName', 'email', 'appName', 'idea', 'audience', 'privateInfo'];
  var STEP_OF = { yourName: 0, email: 0, companyName: 0, appName: 1, idea: 1, audience: 1, privateInfo: 1, notes: 1 };
  var QUESTION = {
    yourName: 'To start, what’s your name?',
    email: 'And what email should we send your first look to?',
    appName: 'What is your app or idea called? A working name is fine.',
    idea: 'In your own words, what does it do?',
    audience: 'Who is it for?',
    privateInfo: 'Last big question: will it need real people’s private information from day one, like health details, children’s information, ID numbers or card details? Yes, no or not sure are all fine. The first look uses sample data only.'
  };
  var REST = {
    ai: 'I need a little rest right now. The regular form is all yours, and anything we filled in is still there.',
    'not-ready': 'I need a little rest right now. The regular form is all yours, and anything we filled in is still there.',
    busy: 'I’ve done all the talking I can for today. The regular form is all yours, and anything we filled in is still there.',
    'visitor-limit': 'That’s all the chatting I can do today. The regular form is all yours, and anything we filled in is still there.',
    'conversation-limit': 'We’ve had a good long chat. Time for you to finish on the form: your answers are all in the boxes.',
    check: 'I couldn’t be sure you’re a person just now, so I’ll step back. The regular form is all yours.',
    session: 'I lost the thread. The regular form is all yours, and anything we filled in is still there.'
  };

  var mode = 'off', store = null, panel = null, chip = null, log = null, input = null, sendBtn = null, btns = null;
  var state = { choice: null, msgs: [], session: '', exp: 0, busy: false, resting: false, reviewOffered: false };

  function $(id) { return document.getElementById(id); }
  function mk(tag, cls, t) { var n = document.createElement(tag); if (cls) n.className = cls; if (t != null) n.textContent = t; return n; }
  function nodes(name) { return [].slice.call(form.querySelectorAll('[name="' + name + '"]')); }
  function val(name) {
    var list = nodes(name); if (!list.length) return '';
    if (list[0].type === 'radio') { var r = list.filter(function (x) { return x.checked; })[0]; return r ? r.value : ''; }
    return (list[0].value || '').trim();
  }
  function currentForm() { var o = {}; FIELDS.forEach(function (f) { o[f] = val(f); }); return o; }
  function firstMissing() { for (var i = 0; i < REQUIRED.length; i++) if (!val(REQUIRED[i])) return REQUIRED[i]; return null; }
  function curStep() { var s = form.querySelector('.nc-step:not([hidden])'); return s ? Number(s.getAttribute('data-step')) - 1 : 0; }

  // ---------- remembering ----------
  function load() {
    try { var raw = store.getItem('fh_state_v1'); if (!raw) return; var d = JSON.parse(raw);
      state.choice = d.choice || null; state.msgs = Array.isArray(d.msgs) ? d.msgs.slice(-40) : []; state.session = d.session || ''; state.exp = d.exp || 0; state.reviewOffered = !!d.reviewOffered;
    } catch (_) {}
  }
  function save() { try { store.setItem('fh_state_v1', JSON.stringify({ choice: state.choice, msgs: state.msgs.slice(-40), session: state.session, exp: state.exp, reviewOffered: state.reviewOffered })); } catch (_) {} }

  // ---------- the page: panel, corner switch ----------
  function build() {
    var css = mk('link'); css.rel = 'stylesheet'; css.href = '/farmhand/farmhand.css'; document.head.appendChild(css);

    panel = mk('aside', 'fh'); panel.setAttribute('aria-label', 'Farmhand, an AI helper'); panel.hidden = true;
    var head = mk('div', 'fh-head');
    head.appendChild(mk('span', 'fh-av'));
    var who = mk('div', 'fh-grow'); who.appendChild(mk('b', null, 'Farmhand')); who.appendChild(mk('small', null, 'AI helper for this form'));
    head.appendChild(who);
    var x = mk('button', 'fh-x', '–'); x.type = 'button'; x.setAttribute('aria-label', 'Put Farmhand away'); x.addEventListener('click', function () { setOpen(false); });
    head.appendChild(x);
    panel.appendChild(head);

    log = mk('div', 'fh-log'); log.setAttribute('role', 'log'); log.setAttribute('aria-live', 'polite'); panel.appendChild(log);
    btns = mk('div', 'fh-btns'); btns.hidden = true; panel.appendChild(btns);

    var f = mk('form', 'fh-in'); f.hidden = true; f.setAttribute('aria-label', 'Talk to Farmhand');
    input = mk('textarea'); input.rows = 1; input.maxLength = 1000; input.placeholder = 'Type here…'; input.setAttribute('aria-label', 'Your message to Farmhand');
    sendBtn = mk('button', 'fh-send', 'Send'); sendBtn.type = 'submit';
    f.appendChild(input); f.appendChild(sendBtn);
    f.addEventListener('submit', function (e) { e.preventDefault(); say(); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); say(); } });
    panel.appendChild(f); panel.fhForm = f;

    var foot = mk('div', 'fh-foot');
    foot.appendChild(mk('p', null, 'Farmhand is an AI. What you type to him is sent to an AI service to help fill in this form. Please don’t type passwords, keys or account numbers.'));
    var off = mk('button', 'fh-link', 'Use the form myself'); off.type = 'button'; off.addEventListener('click', function () { choose('form'); });
    foot.appendChild(off);
    panel.appendChild(foot);
    document.body.appendChild(panel);

    chip = mk('button', 'fh-chip'); chip.type = 'button'; chip.setAttribute('role', 'switch'); chip.setAttribute('aria-checked', 'false');
    chip.appendChild(mk('span', 'fh-av sm')); chip.appendChild(mk('span', null, 'Farmhand')); chip.appendChild(mk('span', 'fh-track'));
    chip.addEventListener('click', function () { if (state.choice === 'farmhand' && !panel.hidden) { setOpen(false); } else if (state.choice === 'farmhand') { setOpen(true); } else { choose('farmhand'); } });
    chip.hidden = true;
    document.body.appendChild(chip);
  }
  // quiet = the page is just loading: do not move the person's focus.
  function setOpen(open, quiet) {
    panel.hidden = !open;
    chip.hidden = open;
    document.body.classList.toggle('fh-open', open);
    chip.setAttribute('aria-checked', String(open && state.choice === 'farmhand'));
    if (quiet) return;
    if (open) { scrollLog(); if (!panel.fhForm.hidden) input.focus(); }
    else chip.focus();
  }
  function scrollLog() { log.scrollTop = log.scrollHeight; }

  // ---------- messages ----------
  function bubble(role, text) { var m = mk('div', 'fh-msg ' + role, text); log.appendChild(m); scrollLog(); return m; }
  function remember(role, text) { state.msgs.push({ role: role, content: text }); save(); }
  function botSays(text) { bubble('bot', text); remember('assistant', text); }
  function setButtons(list) {
    btns.textContent = '';
    list.forEach(function (b) { var el = mk('button', 'fh-btn' + (b.primary ? ' primary' : ''), b.label); el.type = 'button'; el.addEventListener('click', b.run); btns.appendChild(el); });
    btns.hidden = !list.length; scrollLog();
  }
  function showInput(show, quiet) { panel.fhForm.hidden = !show; if (show && !quiet) input.focus(); }

  // ---------- the choice: Farmhand asks, the person answers, the switch brings him back ----------
  function choose(c) {
    state.choice = c; save();
    if (c === 'form') { setButtons([]); showInput(false); setOpen(false); chip.setAttribute('aria-checked', 'false'); return; }
    chip.setAttribute('aria-checked', 'true'); setOpen(true);
    if (!state.msgs.length) { startChat(); } else { replay(); }
  }
  function greet() {
    bubble('bot', 'Hi, I’m Farmhand, an AI helper here at XLeratorAI. I can chat with you through this form and fill in the boxes as we go. You can change anything, and you press the buttons yourself. Would you like me to walk you through it, or would you rather use the form yourself?');
    setButtons([{ label: 'Yes, walk me through it', primary: true, run: function () { choose('farmhand'); } }, { label: 'I’ll use the form', run: function () { choose('form'); } }]);
    showInput(false);
  }
  function replay() {
    log.textContent = '';
    state.msgs.forEach(function (m) { bubble(m.role === 'user' ? 'me' : 'bot', m.content); });
    setButtons([]); showInput(!state.resting, true);
    if (state.reviewOffered) offerReview();
  }
  function startChat(quiet) {
    log.textContent = ''; setButtons([]);
    var miss = firstMissing();
    var opener = miss
      ? (miss === 'yourName' ? 'Lovely. ' : 'Lovely. I can see some boxes are already filled in, so I’ll carry on from there. ') + QUESTION[miss]
      : 'Lovely. Every required box is already filled in. Would you like me to read it back, or go to the review page?';
    botSays(opener); showInput(true, quiet);
    if (!miss) offerReview();
  }

  // ---------- talking to the server ----------
  function post(body) {
    var h = { 'Content-Type': 'application/json' }; if (mode === 'test') h['x-farmhand-test'] = '1';
    return fetch('/api/farmhand', { method: 'POST', headers: h, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { status: r.status, data: d }; }); });
  }
  function token() {
    return new Promise(function (resolve, reject) {
      var tries = 0, id = null, holder = mk('div'); panel.insertBefore(holder, panel.fhForm);
      var done = function (fn, v) { try { if (id !== null && window.turnstile) window.turnstile.remove(id); } catch (_) {} holder.remove(); fn(v); };
      var timer = setTimeout(function () { done(reject, new Error('timeout')); }, 25000);
      (function wait() {
        if (window.turnstile) {
          try { id = window.turnstile.render(holder, { sitekey: TS_SITEKEY, appearance: 'interaction-only', callback: function (t) { clearTimeout(timer); done(resolve, t); }, 'error-callback': function () { clearTimeout(timer); done(reject, new Error('ts')); } }); }
          catch (e) { clearTimeout(timer); done(reject, e); }
          return;
        }
        if (++tries > 60) { clearTimeout(timer); done(reject, new Error('no-ts')); return; }
        setTimeout(wait, 200);
      })();
    });
  }
  function ensureSession() {
    if (state.session && state.exp > Date.now() / 1000 + 60) return Promise.resolve(state.session);
    return token().then(function (t) { return post({ action: 'start', turnstileToken: t }); }).then(function (r) {
      if (r.status !== 200 || !r.data.session) { var e = new Error('start'); e.reason = (r.data && r.data.reason) || 'ai'; throw e; }
      state.session = r.data.session;
      try { state.exp = Number(state.session.split('.')[1]) || 0; } catch (_) { state.exp = 0; }
      save(); return state.session;
    });
  }
  function rest(reason) {
    state.resting = true; showInput(false); setButtons([]);
    bubble('sys', REST[reason] || REST.ai);
  }
  function say() {
    var text = input.value.trim();
    if (!text || state.busy || state.resting) return;
    input.value = ''; state.busy = true; sendBtn.disabled = true; input.disabled = true;
    var history = state.msgs.slice(-10);
    bubble('me', text); remember('user', text);
    var dots = mk('div', 'fh-msg bot fh-dots'); for (var i = 0; i < 3; i++) dots.appendChild(mk('span')); log.appendChild(dots); scrollLog();
    var again = true;
    function turn() {
      return ensureSession().then(function (session) { return post({ action: 'chat', session: session, text: text, form: currentForm(), history: history }); }).then(function (r) {
        if (r.status === 401 && again) { again = false; state.session = ''; state.exp = 0; save(); return turn(); }
        return r;
      });
    }
    turn().then(function (r) {
      dots.remove();
      if (r.status !== 200) { rest((r.data && r.data.reason) || 'ai'); return; }
      var d = r.data;
      if (d.flagged) redactLastUser(text);
      if (d.say) botSays(d.say);
      apply(d.fill || {});
      align(d.asking);
      if (d.ready) offerReview();
    }).catch(function (e) { dots.remove(); rest(e && e.reason ? e.reason : 'ai'); })
      .then(function () { state.busy = false; sendBtn.disabled = false; input.disabled = false; if (!state.resting) input.focus(); });
  }

  // ---------- the form's own boxes ----------
  function fire(node, type) { node.dispatchEvent(new Event(type, { bubbles: true })); }
  function flash(node) { var h = node.closest('.nc-field') || node.closest('.nc-group'); if (!h) return; h.classList.remove('fh-flash'); void h.offsetWidth; h.classList.add('fh-flash'); }
  function apply(fill) {
    FIELDS.forEach(function (name) {
      if (!Object.prototype.hasOwnProperty.call(fill, name)) return;
      var v = String(fill[name]), list = nodes(name); if (!list.length || !v) return;
      if (list[0].type === 'radio') {
        var r = list.filter(function (x) { return x.value === v; })[0]; if (!r || r.checked) return;
        r.checked = true; fire(r, 'input'); fire(r, 'change'); flash(r);
      } else {
        if (list[0].value === v) return;
        list[0].value = v; fire(list[0], 'input'); fire(list[0], 'change'); flash(list[0]);
      }
    });
  }
  // The person typed something that looked like a password, key or card number: it was not sent on and is not kept here either.
  function redactLastUser(text) {
    var note = '(removed: it looked like a private detail)';
    for (var i = state.msgs.length - 1; i >= 0; i--) if (state.msgs[i].role === 'user' && state.msgs[i].content === text) { state.msgs[i].content = note; break; }
    var mine = log.querySelectorAll('.fh-msg.me'); for (var j = mine.length - 1; j >= 0; j--) if (mine[j].textContent === text) { mine[j].textContent = note; break; }
    save();
  }
  // Move the form to the step that holds the box Farmhand is now asking about, using the form's own Next button.
  // It only ever moves forward, and only when the earlier steps are filled in (the form's own checks decide).
  function align(asking) {
    if (!asking || !Object.prototype.hasOwnProperty.call(STEP_OF, asking)) return;
    var want = STEP_OF[asking], guard = 0;
    while (curStep() < want && guard++ < 3) {
      var nb = $('ncNext'); if (!nb || nb.hidden) break;
      var before = curStep(); nb.click(); if (curStep() === before) break;
    }
  }
  function toReview() {
    var guard = 0;
    while (curStep() < 2 && guard++ < 4) { var nb = $('ncNext'); if (!nb || nb.hidden) break; var before = curStep(); nb.click(); if (curStep() === before) break; }
    if (curStep() === 2) {
      setButtons([]);
      botSays(rehearse
        ? 'This is the review page. It’s a rehearsal, so sending is switched off here. Read it through, and tell me if anything needs changing.'
        : 'This is the review page. Read “Before you start”, tick the agreement and press the button yourself when you’re happy. I can’t send it for you. Tell me if anything needs changing first.');
    } else {
      bubble('sys', 'The form still needs something before the review page. It’s marked in red.');
    }
  }
  function offerReview() {
    state.reviewOffered = true; save();
    setButtons([{ label: 'Take me to the review page', primary: true, run: toReview }, { label: 'Not yet', run: function () { setButtons([]); state.reviewOffered = false; save(); input.focus(); } }]);
  }

  // ---------- rehearsal: make sending impossible ----------
  function blockSending() {
    var note = function () { if (log) bubble('sys', 'Rehearsal: sending is switched off on this page.'); };
    document.addEventListener('submit', function (e) { if (e.target === form) { e.preventDefault(); e.stopImmediatePropagation(); note(); } }, true);
    var sb = $('ncSubmit'); if (sb) sb.addEventListener('click', function (e) { e.preventDefault(); e.stopImmediatePropagation(); note(); }, true);
    var realFetch = window.fetch;
    window.fetch = function (u) {
      var s = String((u && u.url) || u);
      if (/\/api\/(application|warm)(\?|$|\/)/.test(s)) return Promise.reject(new Error('Rehearsal: blocked'));
      return realFetch.apply(this, arguments);
    };
    var bar = mk('div', 'fh-rehearse', 'Rehearsal mode: this page cannot send your answers.'); document.body.appendChild(bar);
  }

  // ---------- start ----------
  function start(m) {
    mode = m;
    try { store = (mode === 'test') ? window.sessionStorage : window.localStorage; store.getItem('x'); } catch (_) { store = { getItem: function () { return null; }, setItem: function () {} }; }
    if (rehearse) blockSending();
    build(); load();
    if (state.choice === 'farmhand') { if (state.msgs.length) { replay(); } else { startChat(true); } setOpen(true, true); }
    else if (state.choice === 'form') { setOpen(false, true); }
    else { setOpen(true, true); greet(); }
  }
  fetch('/api/farmhand-config', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (cfg) {
    var m = cfg && cfg.mode;
    if (m === 'on' || (m === 'test' && testParam)) start(m);
  }).catch(function () {});
})();
