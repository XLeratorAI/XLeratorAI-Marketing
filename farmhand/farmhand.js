// Farmhand, the AI helper on the New Client form (loaded by one line at the end of new-client.html).
// See the plan "Farmhand Comes Alive" (Master Plan folder), Phase 1.
//
// It does nothing at all unless /api/farmhand-config says "on" (everyone) or "test" (only a page opened with ?farmhand=1
// or ?farmhand=rehearse). ?farmhand=rehearse also makes it impossible to send the form or wake the servers, for trying him out.
//
// How it works with the form: it does not replace the form. It fills the form's own boxes (and fires the same events typing
// does, so the form's draft saving and checks run as normal) and presses the form's own Next button. It never ticks the
// agreement and never presses Send: the person does both.
// Voice (Phase 1b): if the person chooses "talk", Farmhand speaks his questions with the browser's own speech voice and listens
// with the browser's own speech recognition, then puts what he heard through exactly the same path as typing. Typing always
// still works. The browser's speech service hears the voice; Farmhand's server only ever receives the text.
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

  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, TTS = window.speechSynthesis;
  var canListen = !!(SR && TTS && window.SpeechSynthesisUtterance);
  var ICON_MIC = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 0 0-7 0v6A3.5 3.5 0 0 0 12 15Zm6-3.5a1 1 0 1 0-2 0 4 4 0 0 1-8 0 1 1 0 1 0-2 0 6 6 0 0 0 5 5.9V20H9.5a1 1 0 1 0 0 2h5a1 1 0 1 0 0-2H13v-2.6a6 6 0 0 0 5-5.9Z"/></svg>';
  var ICON_SPK = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M4 9v6h4l5 4V5L8 9H4Zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4Zm-2.5-8.2v2.1a7 7 0 0 1 0 12.2v2.1a9 9 0 0 0 0-16.4Z"/></svg>';
  var mode = 'off', store = null, panel = null, chip = null, log = null, input = null, sendBtn = null, btns = null;
  var stage = null, status = null, heardEl = null, mic = null, spk = null, scene = null, avatar = null, avatarLoading = false;
  var state = { choice: null, voice: false, msgs: [], session: '', exp: 0, busy: false, resting: false, reviewOffered: false };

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
      state.choice = d.choice || null; state.voice = !!d.voice; state.msgs = Array.isArray(d.msgs) ? d.msgs.slice(-40) : []; state.session = d.session || ''; state.exp = d.exp || 0; state.reviewOffered = !!d.reviewOffered;
    } catch (_) {}
  }
  function save() { try { store.setItem('fh_state_v1', JSON.stringify({ choice: state.choice, voice: state.voice, msgs: state.msgs.slice(-40), session: state.session, exp: state.exp, reviewOffered: state.reviewOffered })); } catch (_) {} }

  // ---------- the page: panel, corner switch ----------
  function build() {
    var css = mk('link'); css.rel = 'stylesheet'; css.href = '/farmhand/farmhand.css'; document.head.appendChild(css);

    panel = mk('aside', 'fh'); panel.setAttribute('aria-label', 'Farmhand, an AI helper'); panel.hidden = true;
    var head = mk('div', 'fh-head');
    head.appendChild(mk('span', 'fh-av'));
    var who = mk('div', 'fh-grow'); who.appendChild(mk('b', null, 'Farmhand')); who.appendChild(mk('small', null, 'AI helper for this form'));
    head.appendChild(who);
    if (canListen) {
      spk = mk('button', 'fh-x fh-spk'); spk.type = 'button'; spk.innerHTML = ICON_SPK;
      spk.addEventListener('click', function () { setVoice(!state.voice); });
      head.appendChild(spk);
    }
    var x = mk('button', 'fh-x', '–'); x.type = 'button'; x.setAttribute('aria-label', 'Put Farmhand away'); x.addEventListener('click', function () { setOpen(false); });
    head.appendChild(x);
    panel.appendChild(head);

    stage = mk('div', 'fh-stage'); stage.hidden = true;
    scene = mk('div', 'fh-scene'); scene.setAttribute('aria-hidden', 'true'); stage.appendChild(scene);
    var stext = mk('div', 'fh-stagetext'); status = mk('div', 'fh-status'); status.setAttribute('aria-live', 'polite'); heardEl = mk('div', 'fh-heard');
    stext.appendChild(status); stext.appendChild(heardEl); stage.appendChild(stext);
    panel.appendChild(stage);

    log = mk('div', 'fh-log'); log.setAttribute('role', 'log'); log.setAttribute('aria-live', 'polite'); panel.appendChild(log);
    btns = mk('div', 'fh-btns'); btns.hidden = true; panel.appendChild(btns);

    var f = mk('form', 'fh-in'); f.hidden = true; f.setAttribute('aria-label', 'Talk to Farmhand');
    input = mk('textarea'); input.rows = 1; input.maxLength = 1000; input.placeholder = 'Type here…'; input.setAttribute('aria-label', 'Your message to Farmhand');
    sendBtn = mk('button', 'fh-send', 'Send'); sendBtn.type = 'submit';
    if (canListen) {
      mic = mk('button', 'fh-mic'); mic.type = 'button'; mic.hidden = true; mic.innerHTML = ICON_MIC;
      mic.addEventListener('click', onMic); f.appendChild(mic);
    }
    f.appendChild(input); f.appendChild(sendBtn);
    input.addEventListener('input', function () { if (vs.listening) stopListening(true); });
    f.addEventListener('submit', function (e) { e.preventDefault(); say(); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); say(); } });
    panel.appendChild(f); panel.fhForm = f;

    var foot = mk('div', 'fh-foot');
    foot.appendChild(mk('p', null, canListen
      ? 'Farmhand is an AI. What you type or say to him is sent to an AI service to help fill in this form. If you talk, your browser’s own speech service turns your voice into text first. Please don’t say or type passwords, keys or account numbers.'
      : 'Farmhand is an AI. What you type to him is sent to an AI service to help fill in this form. Please don’t type passwords, keys or account numbers.'));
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
    if (!open) { stopSpeaking(); stopListening(true); }
    if (stage) applyVoiceUI();
    chip.setAttribute('aria-checked', String(open && state.choice === 'farmhand'));
    if (quiet) return;
    if (open) { scrollLog(); if (!panel.fhForm.hidden && !state.voice) input.focus(); }
    else chip.focus();
  }
  function scrollLog() { log.scrollTop = log.scrollHeight; }

  // ---------- messages ----------
  function bubble(role, text) { var m = mk('div', 'fh-msg ' + role, text); log.appendChild(m); scrollLog(); return m; }
  function remember(role, text) { state.msgs.push({ role: role, content: text }); save(); }
  function botSays(text, spoken) { bubble('bot', text); remember('assistant', text); if (state.voice) speak(spoken || text); }
  function setButtons(list) {
    btns.textContent = '';
    list.forEach(function (b) { var el = mk('button', 'fh-btn' + (b.primary ? ' primary' : ''), b.label); el.type = 'button'; el.addEventListener('click', b.run); btns.appendChild(el); });
    btns.hidden = !list.length; scrollLog();
  }
  function showInput(show, quiet) { panel.fhForm.hidden = !show; if (show && !quiet && !state.voice) input.focus(); }

  // ---------- the choice: Farmhand asks, the person answers, the switch brings him back ----------
  function choose(c, voice) {
    state.choice = c;
    if (voice !== undefined) state.voice = !!voice && canListen;
    save();
    if (c === 'form') { stopSpeaking(); stopListening(true); setButtons([]); showInput(false); setOpen(false); chip.setAttribute('aria-checked', 'false'); return; }
    chip.setAttribute('aria-checked', 'true'); setOpen(true); applyVoiceUI();
    if (!state.msgs.length) { startChat(); } else { replay(); }
  }
  function greet() {
    if (canListen) {
      bubble('bot', 'Hi, I’m Farmhand, an AI helper here at XLeratorAI. I can talk this through with you out loud, listen to your answers and fill in the boxes as we go. Or we can type, or you can use the form yourself. You can change anything, and you press the buttons yourself. What would you like?');
      setButtons([{ label: 'Yes, let’s talk', primary: true, run: function () { choose('farmhand', true); } }, { label: 'Type with Farmhand', run: function () { choose('farmhand', false); } }, { label: 'I’ll use the form', run: function () { choose('form'); } }]);
    } else {
      bubble('bot', 'Hi, I’m Farmhand, an AI helper here at XLeratorAI. I can chat with you through this form and fill in the boxes as we go. You can change anything, and you press the buttons yourself. Would you like me to walk you through it, or would you rather use the form yourself?');
      setButtons([{ label: 'Yes, walk me through it', primary: true, run: function () { choose('farmhand', false); } }, { label: 'I’ll use the form', run: function () { choose('form'); } }]);
    }
    showInput(false);
  }
  function replay() {
    log.textContent = '';
    state.msgs.forEach(function (m) { bubble(m.role === 'user' ? 'me' : 'bot', m.content); });
    setButtons([]); showInput(!state.resting, true);
    if (state.reviewOffered) offerReview();
    if (state.voice && !state.resting) {
      // A reload is not a tap, so the browser will not let him speak yet: one tap puts him back on the air.
      var tap = { label: 'Tap to talk with Farmhand', primary: true, run: resumeVoice };
      setButtons([tap].concat(state.reviewOffered ? reviewButtons() : []));
    }
  }
  function startChat(quiet) {
    log.textContent = ''; setButtons([]);
    var miss = firstMissing();
    var opener = miss
      ? (miss === 'yourName' ? 'Lovely. ' : 'Lovely. I can see some boxes are already filled in, so I’ll carry on from there. ') + QUESTION[miss]
      : 'Lovely. Every required box is already filled in. Would you like me to read it back, or go to the review page?';
    botSays(opener); showInput(true, quiet);
    if (!miss) offerReview();
    ensureSession().catch(function () {});   // do the security check while he is asking, so the first answer is not kept waiting
    if (state.voice) afterTurn();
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
    state.resting = true; showInput(false); setButtons([]); stopListening(true);
    bubble('sys', REST[reason] || REST.ai);
    if (state.voice) speak(REST[reason] || REST.ai);
    updateStatus();
  }
  function say() {
    var text = input.value.trim();
    if (!text || state.busy || state.resting) return;
    input.value = ''; state.busy = true; sendBtn.disabled = true; input.disabled = true; stopSpeaking(); stopListening(true); updateStatus();
    var history = state.msgs.slice(-10);
    bubble('me', text); remember('user', text);
    var dots = mk('div', 'fh-msg bot fh-dots'); for (var i = 0; i < 3; i++) dots.appendChild(mk('span')); log.appendChild(dots); scrollLog();
    var again = true;
    function turn() {
      return ensureSession().then(function (session) { return post({ action: 'chat', session: session, text: text, form: currentForm(), history: history, voice: !!state.voice }); }).then(function (r) {
        if (r.status === 401 && again) { again = false; state.session = ''; state.exp = 0; save(); return turn(); }
        return r;
      });
    }
    turn().then(function (r) {
      dots.remove();
      if (r.status !== 200) { rest((r.data && r.data.reason) || 'ai'); return; }
      var d = r.data;
      if (d.flagged) redactLastUser(text);
      if (d.say) botSays(d.say, d.speak);
      apply(d.fill || {});
      align(d.asking);
      if (d.action === 'review') toReview(); else if (d.ready) offerReview();
    }).catch(function (e) { dots.remove(); rest(e && e.reason ? e.reason : 'ai'); })
      .then(function () { state.busy = false; sendBtn.disabled = false; input.disabled = false; if (!state.resting) afterTurn(); updateStatus(); });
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
  function reviewButtons() {
    return [{ label: 'Take me to the review page', primary: true, run: toReview }, { label: 'Not yet', run: function () { setButtons([]); state.reviewOffered = false; save(); if (!state.voice) input.focus(); } }];
  }
  function offerReview() { state.reviewOffered = true; save(); setButtons(reviewButtons()); }

  // ---------- voice: he speaks, and he listens ----------
  var vs = { greeted: false, speaking: false, listening: false, rec: null, queue: 0, epoch: 0, idle: [], empties: 0, blocked: false, chosen: null };

  function pickVoice() {
    var list = TTS ? TTS.getVoices() : []; if (!list.length) return null;
    if (vs.chosen && list.indexOf(vs.chosen) >= 0) return vs.chosen;
    var best = null, bestScore = -1;
    list.forEach(function (v) {
      var sc = 0, n = v.name || '', l = (v.lang || '').toLowerCase();
      if (l.indexOf('en') !== 0) return;
      sc += 10; if (l === 'en-us') sc += 4; else if (l === 'en-gb' || l === 'en-au' || l === 'en-ca') sc += 2;
      if (/natural|online|neural/i.test(n)) sc += 8;
      if (/google/i.test(n)) sc += 3;
      if (/guy|davis|ryan|daniel|alex|david|mark|male/i.test(n) && !/female/i.test(n)) sc += 5;
      if (v.default) sc += 1;
      if (sc > bestScore) { best = v; bestScore = sc; }
    });
    vs.chosen = best; return best;
  }
  // The cartoon face: a small separate file, fetched only when someone turns the voice on.
  function ensureAvatar() {
    if (avatar || avatarLoading || !scene) return;
    var make = function () { try { avatar = window.FarmhandAvatar.create(scene); syncAvatar(); } catch (_) { avatar = null; } };
    if (window.FarmhandAvatar) return make();
    avatarLoading = true;
    var sc = mk('script'); sc.src = '/farmhand/farmhand-avatar.js'; sc.async = true;
    sc.onload = function () { avatarLoading = false; make(); }; sc.onerror = function () { avatarLoading = false; };
    document.head.appendChild(sc);
  }
  function syncAvatar() {
    if (!avatar) return;
    avatar.mood(vs.speaking ? 'talk' : vs.listening ? 'listen' : state.busy ? 'think' : 'idle');
    if (!vs.speaking) avatar.endSay();
  }
  function setSpeaking(b) { vs.speaking = b; if (panel) panel.classList.toggle('speaking', b); updateStatus(); }
  function whenQuiet(fn) { if (!vs.speaking && vs.queue === 0) fn(); else vs.idle.push(fn); }
  function flushIdle() { var l = vs.idle; vs.idle = []; l.forEach(function (f) { try { f(); } catch (_) {} }); }
  function stopSpeaking() {
    vs.epoch++; vs.queue = 0; vs.idle = [];
    if (TTS) { try { TTS.cancel(); } catch (_) {} }
    if (avatar) avatar.endSay();
    if (vs.speaking) setSpeaking(false);
  }
  function speak(text) {
    if (!TTS || !text || !state.voice) return;
    var chunks = String(text).replace(/\s+/g, ' ').trim().match(/[^.!?]+[.!?]*/g) || [String(text)];
    var ep = vs.epoch, voice = pickVoice();
    chunks.forEach(function (c) {
      c = c.trim(); if (!c) return;
      var u = new SpeechSynthesisUtterance(c);
      if (voice) { u.voice = voice; u.lang = voice.lang; } else { u.lang = 'en-US'; }
      u.rate = 0.98; u.pitch = 1;
      var done = false, t = null;
      var fin = function () { if (done || ep !== vs.epoch) return; done = true; clearTimeout(t); vs.queue = Math.max(0, vs.queue - 1); if (vs.queue === 0) { setSpeaking(false); flushIdle(); } };
      u.onstart = function () { if (ep !== vs.epoch) return; setSpeaking(true); if (avatar) { avatar.say(c); if (!vs.greeted) { vs.greeted = true; avatar.wave(2.6); } } };
      u.onboundary = function (ev) { if (ep === vs.epoch && avatar) avatar.boundary(ev.charIndex); };
      u.onend = fin; u.onerror = fin;
      vs.queue++;
      t = setTimeout(fin, Math.max(7000, c.length * 130));   // never wait forever on a voice that does not report back
      try { TTS.speak(u); } catch (_) { fin(); }
    });
    if (vs.queue > 0) setSpeaking(true);
  }
  function heardLine(t) { if (heardEl) heardEl.textContent = t || ''; }
  function updateStatus() {
    if (!status) return;
    var t = '';
    if (state.resting) t = '';
    else if (vs.speaking) t = 'Farmhand is talking…';
    else if (vs.listening) t = 'Listening… go ahead';
    else if (state.busy) t = 'Thinking…';
    else if (vs.blocked) t = 'I can’t hear you right now. Tap the mic to try again, or type.';
    else t = 'Tap the mic when you’re ready to talk.';
    status.textContent = t;
    panel.classList.toggle('listening', vs.listening); syncAvatar();
    if (mic) { mic.classList.toggle('on', vs.listening); mic.setAttribute('aria-pressed', String(vs.listening)); mic.setAttribute('aria-label', vs.listening ? 'Stop listening and send' : 'Talk to Farmhand'); }
  }
  function applyVoiceUI() {
    var on = !!state.voice && canListen;
    panel.classList.toggle('fh-voice', on); document.body.classList.toggle('fh-voice-on', on && !panel.hidden);
    stage.hidden = !on; if (mic) mic.hidden = !on;
    if (on) ensureAvatar();
    if (spk) { spk.setAttribute('aria-pressed', String(on)); spk.setAttribute('aria-label', on ? 'Turn Farmhand’s voice off and type instead' : 'Talk with Farmhand out loud'); spk.title = spk.getAttribute('aria-label'); spk.classList.toggle('off', !on); }
    updateStatus();
  }
  function setVoice(on) {
    state.voice = !!on && canListen; save();
    if (!state.voice) { stopSpeaking(); stopListening(true); setButtons(state.reviewOffered ? reviewButtons() : []); applyVoiceUI(); input.focus(); return; }
    vs.blocked = false; applyVoiceUI(); resumeVoice();
  }
  // Say the last thing Farmhand said (or the next question), then listen. Always started by a tap, so the browser allows sound.
  function resumeVoice() {
    setButtons(state.reviewOffered ? reviewButtons() : []);
    var last = null; for (var i = state.msgs.length - 1; i >= 0; i--) if (state.msgs[i].role === 'assistant') { last = state.msgs[i].content; break; }
    var miss = firstMissing();
    speak(last || (miss ? QUESTION[miss] : 'Shall I take you to the review page?'));
    afterTurn();
  }
  function afterTurn() { if (state.voice && canListen && !state.resting) whenQuiet(function () { listen(); }); }

  function listen() {
    if (!state.voice || !canListen || vs.listening || state.busy || state.resting || !panel || panel.hidden || document.hidden) return;
    var rec; try { rec = new SR(); } catch (_) { return; }
    rec.lang = 'en-US'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    var finalText = '';
    vs.rec = rec; vs.listening = true; heardLine(''); updateStatus();
    rec.onresult = function (e) {
      var interim = '';
      for (var i = e.resultIndex; i < e.results.length; i++) { var r = e.results[i]; if (r.isFinal) finalText += ' ' + r[0].transcript; else interim += r[0].transcript; }
      heardLine((finalText + ' ' + interim).trim());
    };
    rec.onerror = function (e) {
      var err = e && e.error;
      if (err === 'not-allowed' || err === 'service-not-allowed' || err === 'audio-capture') {
        vs.blocked = true;
        bubble('sys', err === 'audio-capture' ? 'I can’t find a microphone, so we’ll type instead.' : 'I can’t use your microphone yet, so we’ll type for now. If you’d like to talk, allow the microphone for this site in your browser, then tap the mic.');
      } else if (err === 'network') {
        vs.blocked = true; bubble('sys', 'Your browser’s speech service isn’t reachable just now, so we’ll type for now. Tap the mic to try again.');
      }
    };
    rec.onend = function () {
      var mine = vs.rec === rec; if (mine) { vs.listening = false; vs.rec = null; }
      heardLine('');
      if (rec.fhIgnore || !mine) { updateStatus(); return; }
      var t = finalText.trim();
      if (t) { vs.empties = 0; input.value = t; say(); }
      else if (!vs.blocked && ++vs.empties < 2) setTimeout(function () { if (!vs.listening && !vs.speaking) listen(); }, 250);
      updateStatus();
    };
    try { rec.start(); } catch (_) { vs.listening = false; vs.rec = null; updateStatus(); }
  }
  // send = true: stop and send what was heard so far; ignore = true: throw it away.
  function stopListening(ignore) {
    var rec = vs.rec; if (!rec) return;
    if (ignore) rec.fhIgnore = true;
    try { if (ignore) rec.abort(); else rec.stop(); } catch (_) {}
    vs.listening = false; vs.rec = null; heardLine(''); updateStatus();
  }
  function onMic() {
    if (vs.listening) { var rec = vs.rec; try { rec.stop(); } catch (_) {} return; }   // stop: what was heard is sent
    vs.blocked = false; vs.empties = 0; stopSpeaking(); listen();
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) { stopSpeaking(); stopListening(true); } });
  window.addEventListener('pagehide', function () { stopSpeaking(); stopListening(true); });
  if (TTS && TTS.addEventListener) TTS.addEventListener('voiceschanged', function () { vs.chosen = null; });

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
    if (state.choice === 'farmhand') { if (!canListen) state.voice = false; applyVoiceUI(); if (state.msgs.length) { replay(); } else { startChat(true); } setOpen(true, true); }
    else if (state.choice === 'form') { setOpen(false, true); }
    else { setOpen(true, true); greet(); }
  }
  fetch('/api/farmhand-config', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (cfg) {
    var m = cfg && cfg.mode;
    if (m === 'on' || (m === 'test' && testParam)) start(m);
  }).catch(function () {});
})();
