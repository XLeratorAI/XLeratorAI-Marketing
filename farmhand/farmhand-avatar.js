/* Farmhand's animated cartoon face for the new-client form. Hand-drawn vector art, no image files and no network calls.
   FarmhandAvatar.create(hostElement) -> { mood(name), say(text), boundary(charIndex), endSay(), wave(seconds) }
   He blinks, glances, breathes, sways, waves, tilts his head to listen, and his mouth follows the words he is saying.
   The browser's voice gives us no sound to measure, so the mouth is driven from the spoken text (vowel and consonant shapes),
   re-synced at every word the browser reports. Generated from the Talking-Test source: edit that, not this. */
(function () {
  'use strict';
  var SVG = "<svg viewBox=\"10 70 400 312\" preserveAspectRatio=\"xMidYMid meet\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\" focusable=\"false\"> <defs> <linearGradient id=\"fa-sky\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#bfe0f0\"/><stop offset=\".7\" stop-color=\"#f6f1d7\"/></linearGradient> <linearGradient id=\"fa-hill1\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#8fbf6c\"/><stop offset=\"1\" stop-color=\"#6aa352\"/></linearGradient> <linearGradient id=\"fa-hill2\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#a9cf7f\"/><stop offset=\"1\" stop-color=\"#86b660\"/></linearGradient> <radialGradient id=\"fa-faceShade\" cx=\".5\" cy=\".42\" r=\".65\"><stop offset=\".6\" stop-color=\"#f2c49c\"/><stop offset=\"1\" stop-color=\"#e2a678\"/></radialGradient> <clipPath id=\"fa-fhclip\"><rect x=\"-600\" y=\"-400\" width=\"1620\" height=\"920\"/></clipPath> <clipPath id=\"fa-mclip\"><path id=\"fa-mclipPath\" d=\"\"/></clipPath> <clipPath id=\"fa-eyeL\"><ellipse cx=\"172\" cy=\"230\" rx=\"16\" ry=\"13\"/></clipPath> <clipPath id=\"fa-eyeR\"><ellipse cx=\"248\" cy=\"230\" rx=\"16\" ry=\"13\"/></clipPath> </defs> <!-- scenery --> <rect x=\"-600\" y=\"-400\" width=\"1620\" height=\"920\" fill=\"url(#fa-sky)\"/> <circle cx=\"338\" cy=\"82\" r=\"34\" fill=\"#ffe59a\" opacity=\".9\"/> <circle cx=\"338\" cy=\"82\" r=\"48\" fill=\"#ffe59a\" opacity=\".25\"/> <g class=\"fa-cloud\" opacity=\".95\"><ellipse cx=\"70\" cy=\"70\" rx=\"44\" ry=\"15\" fill=\"#fff\"/><ellipse cx=\"96\" cy=\"60\" rx=\"28\" ry=\"16\" fill=\"#fff\"/><ellipse cx=\"50\" cy=\"62\" rx=\"22\" ry=\"12\" fill=\"#fff\"/></g> <g class=\"fa-cloud b\" opacity=\".9\"><ellipse cx=\"40\" cy=\"130\" rx=\"38\" ry=\"12\" fill=\"#fff\"/><ellipse cx=\"62\" cy=\"122\" rx=\"24\" ry=\"13\" fill=\"#fff\"/></g> <path d=\"M-600 330 L0 330 C 80 270 170 290 250 300 C 330 310 380 280 420 270 L1020 270 L1020 520 L-600 520 Z\" fill=\"url(#fa-hill2)\"/> <!-- barn --> <g transform=\"translate(300 232)\"> <rect x=\"0\" y=\"22\" width=\"78\" height=\"52\" fill=\"#b5463b\"/> <path d=\"M-6 24 L39 -6 L84 24 Z\" fill=\"#8f3329\"/> <rect x=\"26\" y=\"42\" width=\"26\" height=\"32\" fill=\"#f6e9d2\"/> <path d=\"M26 42 L52 74 M52 42 L26 74\" stroke=\"#b5463b\" stroke-width=\"3\"/> </g> <path d=\"M-600 360 L0 360 C 100 320 190 340 280 350 C 350 358 390 340 420 330 L1020 330 L1020 560 L-600 560 Z\" fill=\"url(#fa-hill1)\"/> <!-- fence --> <g fill=\"#e8dcc0\" stroke=\"#bfae86\" stroke-width=\"1.5\"><rect x=\"12\" y=\"372\" width=\"12\" height=\"60\" rx=\"3\"/><rect x=\"62\" y=\"368\" width=\"12\" height=\"62\" rx=\"3\"/><rect x=\"346\" y=\"370\" width=\"12\" height=\"62\" rx=\"3\"/><rect x=\"394\" y=\"364\" width=\"12\" height=\"64\" rx=\"3\"/> <rect x=\"6\" y=\"386\" width=\"86\" height=\"8\" rx=\"3\"/><rect x=\"330\" y=\"384\" width=\"90\" height=\"8\" rx=\"3\"/></g> <!-- ============ FARMHAND ============ --> <g id=\"fa-fh\" clip-path=\"url(#fa-fhclip)\"> <g id=\"fa-torso\"> <!-- standing (left) arm --> <path d=\"M104 392 C 80 410 72 470 74 520 L 128 520 C 124 480 128 440 138 410 Z\" fill=\"#7d8e9e\"/> <path d=\"M96 400 C 82 430 76 480 78 520\" stroke=\"#6c7c8b\" stroke-width=\"3\" fill=\"none\" opacity=\".6\"/> <!-- shirt --> <path d=\"M76 520 C 76 440 104 392 156 360 L 264 360 C 316 392 344 440 344 520 Z\" fill=\"#93a4b4\"/> <path d=\"M156 360 C 140 380 128 430 126 520 M 264 360 C 280 380 292 430 294 520\" stroke=\"#7f91a2\" stroke-width=\"2\" fill=\"none\" opacity=\".6\"/> <!-- apron bib + straps --> <path d=\"M162 430 L258 430 L270 520 L150 520 Z\" fill=\"#4f7a4a\"/> <path d=\"M162 430 L176 366 L196 372 L184 434 Z\" fill=\"#456d41\"/> <path d=\"M258 430 L244 366 L224 372 L236 434 Z\" fill=\"#456d41\"/> <circle cx=\"180\" cy=\"436\" r=\"5\" fill=\"#d9b25a\"/><circle cx=\"240\" cy=\"436\" r=\"5\" fill=\"#d9b25a\"/> <rect x=\"178\" y=\"472\" width=\"64\" height=\"40\" rx=\"6\" fill=\"#3f6a3b\"/> <rect x=\"194\" y=\"458\" width=\"7\" height=\"22\" rx=\"3\" fill=\"#c98a4b\" transform=\"rotate(-6 197 470)\"/> <rect x=\"206\" y=\"455\" width=\"7\" height=\"25\" rx=\"3\" fill=\"#a96b34\" transform=\"rotate(5 209 470)\"/> <!-- collar --> <path d=\"M176 356 L212 400 L158 384 Z\" fill=\"#aebccb\"/> <path d=\"M244 356 L208 400 L262 384 Z\" fill=\"#aebccb\"/> <!-- raising (right) arm --> <g id=\"fa-armR\"> <g id=\"fa-upperR\"> <path d=\"M300 392 L322 472\" stroke=\"#7d8e9e\" stroke-width=\"46\" stroke-linecap=\"round\" fill=\"none\"/> <g id=\"fa-foreR\"> <path d=\"M322 472 L326 548\" stroke=\"#f0bd94\" stroke-width=\"28\" stroke-linecap=\"round\" fill=\"none\"/> <path d=\"M308 480 L338 482\" stroke=\"#aebccb\" stroke-width=\"12\" stroke-linecap=\"round\"/> <g id=\"fa-hand\"> <ellipse cx=\"327\" cy=\"562\" rx=\"21\" ry=\"25\" fill=\"#f0bd94\"/> <path d=\"M310 548 C 300 548 296 560 304 568\" stroke=\"#e2a678\" stroke-width=\"3\" fill=\"none\"/> <rect x=\"307\" y=\"540\" width=\"9\" height=\"22\" rx=\"4.5\" fill=\"#f0bd94\"/><rect x=\"318\" y=\"537\" width=\"9\" height=\"24\" rx=\"4.5\" fill=\"#f0bd94\"/><rect x=\"329\" y=\"538\" width=\"9\" height=\"23\" rx=\"4.5\" fill=\"#f0bd94\"/><rect x=\"340\" y=\"542\" width=\"8\" height=\"20\" rx=\"4\" fill=\"#f0bd94\"/> <path d=\"M302 566 C 290 562 288 548 296 546 C 302 548 306 556 308 560 Z\" fill=\"#eab388\"/> </g> </g> </g> </g> </g> <g id=\"fa-neckhead\"> <rect x=\"184\" y=\"312\" width=\"52\" height=\"52\" rx=\"14\" fill=\"#dba06f\"/> <g id=\"fa-head\"> <!-- hair behind the face --> <g fill=\"#5b3a24\"> <circle cx=\"122\" cy=\"196\" r=\"21\"/><circle cx=\"116\" cy=\"220\" r=\"17\"/><circle cx=\"124\" cy=\"244\" r=\"13\"/> <circle cx=\"298\" cy=\"196\" r=\"21\"/><circle cx=\"304\" cy=\"220\" r=\"17\"/><circle cx=\"296\" cy=\"244\" r=\"13\"/> <ellipse cx=\"210\" cy=\"150\" rx=\"96\" ry=\"60\"/> </g> <!-- ears --> <ellipse cx=\"126\" cy=\"232\" rx=\"13\" ry=\"20\" fill=\"#e8b087\"/><ellipse cx=\"294\" cy=\"232\" rx=\"13\" ry=\"20\" fill=\"#e8b087\"/> <ellipse cx=\"127\" cy=\"234\" rx=\"6\" ry=\"11\" fill=\"#d59470\"/><ellipse cx=\"293\" cy=\"234\" rx=\"6\" ry=\"11\" fill=\"#d59470\"/> <!-- face --> <path d=\"M130 218 C 130 152 168 122 210 122 C 252 122 290 152 290 218 C 290 276 262 328 210 330 C 158 328 130 276 130 218 Z\" fill=\"url(#fa-faceShade)\"/> <!-- cheeks --> <ellipse id=\"fa-chL\" cx=\"152\" cy=\"268\" rx=\"15\" ry=\"10\" fill=\"#ee8a78\" opacity=\".35\"/> <ellipse id=\"fa-chR\" cx=\"268\" cy=\"268\" rx=\"15\" ry=\"10\" fill=\"#ee8a78\" opacity=\".35\"/> <!-- beard: sides + jaw (static) --> <path d=\"M130 232 C 128 300 164 338 210 340 C 256 338 292 300 290 232 C 282 262 264 274 246 270 C 232 264 188 264 174 270 C 156 274 138 262 130 232 Z\" fill=\"#6a4128\"/> <!-- clearing round the mouth --> <ellipse cx=\"210\" cy=\"294\" rx=\"44\" ry=\"20\" fill=\"#e2a37c\"/> <!-- mouth --> <g id=\"fa-mouth\" transform=\"translate(210 293)\"> <path id=\"fa-mIn\" d=\"\" fill=\"#3b1414\"/> <g clip-path=\"url(#fa-mclip)\"> <rect id=\"fa-mTeeth\" x=\"-30\" y=\"-14\" width=\"60\" height=\"9\" rx=\"3\" fill=\"#fffaf0\"/> <ellipse id=\"fa-mTongue\" cx=\"0\" cy=\"10\" rx=\"14\" ry=\"7\" fill=\"#d9707a\"/> </g> <path id=\"fa-mLip\" d=\"\" fill=\"none\" stroke=\"#b05a48\" stroke-width=\"4.5\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/> </g> <!-- moving chin beard --> <g id=\"fa-chin\"><path d=\"M166 304 C 172 338 194 346 210 346 C 226 346 248 338 254 304 C 240 312 226 314 210 314 C 194 314 180 312 166 304 Z\" fill=\"#6a4128\"/></g> <!-- moustache --> <path d=\"M210 271 C 196 262 168 266 164 284 C 178 278 196 281 210 279 C 224 281 242 278 256 284 C 252 266 224 262 210 271 Z\" fill=\"#5b3a24\"/> <!-- nose --> <ellipse cx=\"210\" cy=\"259\" rx=\"12\" ry=\"9\" fill=\"#e6a77b\"/><ellipse cx=\"207\" cy=\"255\" rx=\"5\" ry=\"3\" fill=\"#f6cfae\" opacity=\".8\"/> <!-- eyes --> <g id=\"fa-eyeL1\"><ellipse cx=\"172\" cy=\"230\" rx=\"16\" ry=\"13\" fill=\"#fff\"/> <g clip-path=\"url(#fa-eyeL)\"><g id=\"fa-irisL\"><circle cx=\"172\" cy=\"231\" r=\"9\" fill=\"#6b4a2f\"/><circle cx=\"172\" cy=\"231\" r=\"4.6\" fill=\"#1e1209\"/><circle cx=\"175\" cy=\"227\" r=\"2.6\" fill=\"#fff\"/></g></g> <path d=\"M155 226 Q 172 214 189 226\" stroke=\"#4a2f1c\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\"/></g> <g id=\"fa-eyeR1\"><ellipse cx=\"248\" cy=\"230\" rx=\"16\" ry=\"13\" fill=\"#fff\"/> <g clip-path=\"url(#fa-eyeR)\"><g id=\"fa-irisR\"><circle cx=\"248\" cy=\"231\" r=\"9\" fill=\"#6b4a2f\"/><circle cx=\"248\" cy=\"231\" r=\"4.6\" fill=\"#1e1209\"/><circle cx=\"251\" cy=\"227\" r=\"2.6\" fill=\"#fff\"/></g></g> <path d=\"M231 226 Q 248 214 265 226\" stroke=\"#4a2f1c\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\"/></g> <!-- brows --> <path id=\"fa-browL\" d=\"M150 213 Q 172 201 194 211\" stroke=\"#4a2f1c\" stroke-width=\"7.5\" fill=\"none\" stroke-linecap=\"round\"/> <path id=\"fa-browR\" d=\"M226 211 Q 248 201 270 213\" stroke=\"#4a2f1c\" stroke-width=\"7.5\" fill=\"none\" stroke-linecap=\"round\"/> <!-- shadow under the cap brim --> <ellipse cx=\"210\" cy=\"204\" rx=\"86\" ry=\"12\" fill=\"#7a4b2a\" opacity=\".16\"/> <!-- cap --> <path d=\"M116 188 C 110 118 160 80 210 80 C 260 80 310 118 304 188 Z\" fill=\"#5c7f4c\"/> <path d=\"M166 84 C 190 78 230 78 254 84 L 264 188 L 156 188 Z\" fill=\"#ebdbb2\"/> <path d=\"M166 84 L 156 188 M 254 84 L 264 188\" stroke=\"#4a6a3d\" stroke-width=\"2.5\" fill=\"none\"/> <path d=\"M210 80 L 210 98\" stroke=\"#d6c496\" stroke-width=\"2\" fill=\"none\"/> <circle cx=\"210\" cy=\"80\" r=\"6\" fill=\"#4a6a3d\"/> <path d=\"M200 150 C 200 130 220 124 224 128 C 224 144 212 152 200 150 Z\" fill=\"#5c8a52\"/><path d=\"M202 150 L 214 134\" stroke=\"#ebdbb2\" stroke-width=\"2\"/> <path d=\"M100 192 C 130 226 290 226 320 192 C 300 172 120 172 100 192 Z\" fill=\"#4a6a3d\"/> <path d=\"M108 190 C 150 176 270 176 312 190\" stroke=\"#6e9461\" stroke-width=\"3\" fill=\"none\" opacity=\".8\"/> </g> </g> </g> </svg>";
  var calm = false;
  try { calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // Mouth shape for one letter: [open 0..1, shape 0 (round) .. 1 (wide)]
  var V = { a: [.95, .45], e: [.6, .8], i: [.4, 1], o: [.8, .08], u: [.55, 0], y: [.35, .9] };
  function visemeFor(ch) {
    ch = (ch || ' ').toLowerCase();
    if (V[ch]) return V[ch];
    if ('bmp'.indexOf(ch) >= 0) return [0, .4];          // lips together
    if ('fv'.indexOf(ch) >= 0) return [.14, .9];          // teeth on lip
    if ('szcxj'.indexOf(ch) >= 0) return [.16, 1];        // narrow, teeth
    if ('wq'.indexOf(ch) >= 0) return [.4, 0];            // round
    if ('tdnlkgrhc'.indexOf(ch) >= 0) return [.3, .55];
    if (ch === ' ') return [.07, .5];
    return [0, .5];                                         // punctuation: a little pause
  }

  function create(host) {
    host.innerHTML = SVG;
    var root = host.querySelector('svg'), E = {};
    ['fh','torso','neckhead','head','mouth','mIn','mLip','mTeeth','mTongue','mclipPath','chin','browL','browR','eyeL1','eyeR1','irisL','irisR','chL','chR','armR','upperR','foreR','hand']
      .forEach(function (k) { E[k] = root.querySelector('#fa-' + k); });

    var A = { open: 0, shape: .5, smile: .35, brow: 0, tilt: 0, lean: 0, squint: 0, wave: 0, gx: 0, gy: 0, nextBlink: 1.5, blinkT: -1, saccade: 0, nextSaccade: 1.5, prevOpen: 0, beat: 0,
      T: { smile: .35, brow: 0, tilt: 0, lean: 0, squint: 0, wave: 0, gx: 0, gy: 0 } };
    var talk = { text: '', idx: 0, cps: 14, on: false, lastB: -1, lastBt: 0 };
    var waveTimer = null, clock = 0, last = performance.now(), running = true;

    var MOODS = {
      idle:   { smile: .35, brow: 0,   tilt: 0,  lean: 0,  squint: 0,  gx: 0,  gy: 0 },
      talk:   { smile: .42, brow: 1.5, tilt: 0,  lean: 0,  squint: 0,  gx: 0,  gy: 0 },
      listen: { smile: .3,  brow: 4.5, tilt: 6,  lean: .8, squint: 0,  gx: .7, gy: 0 },
      think:  { smile: .15, brow: 3,   tilt: -4, lean: 0,  squint: 0,  gx: .8, gy: -.9 },
      happy:  { smile: 1,   brow: 3,   tilt: -3, lean: 0,  squint: .7, gx: 0,  gy: 0 }
    };
    function mood(m) { var M = MOODS[m] || MOODS.idle; for (var k in M) A.T[k] = M[k]; }
    function wave(secs) {
      if (calm) return; A.T.wave = 1; clearTimeout(waveTimer);
      waveTimer = setTimeout(function () { A.T.wave = 0; }, (secs || 2.6) * 1000);
    }
    function say(text) { talk.text = String(text || ''); talk.idx = 0; talk.on = true; talk.lastB = -1; talk.lastBt = performance.now(); }
    function boundary(i) {
      if (!talk.on || typeof i !== 'number') return;
      var now = performance.now();
      if (talk.lastB >= 0 && i > talk.lastB && now > talk.lastBt) { var c = (i - talk.lastB) / ((now - talk.lastBt) / 1000); talk.cps = clamp(lerp(talk.cps, c, .5), 8, 22); }
      talk.lastB = i; talk.lastBt = now; talk.idx = i;
    }
    function endSay() { talk.on = false; }

    function mouthPath(w, lift, Tup, Tlo) {
      var cu = (Tup + .25 * lift) / .75, cl = (Tlo + .25 * lift) / .75, cx = w * .62;
      return 'M ' + (-w) + ' ' + (-lift) + ' C ' + (-cx) + ' ' + cu + ' ' + cx + ' ' + cu + ' ' + w + ' ' + (-lift) + ' C ' + cx + ' ' + cl + ' ' + (-cx) + ' ' + cl + ' ' + (-w) + ' ' + (-lift) + ' Z';
    }
    function set(el, a, v) { if (el) el.setAttribute(a, v); }

    function frame(now) {
      if (!running) return;
      requestAnimationFrame(frame);
      var dt = Math.min(.05, (now - last) / 1000); last = now;
      if (document.hidden || !host.offsetParent) return;      // nobody is looking: do no work
      clock += dt;
      var tOpen = 0, tShape = .5;
      if (talk.on) {
        talk.idx = Math.min(talk.text.length, talk.idx + talk.cps * dt);
        var ch = talk.text.charAt(Math.floor(talk.idx)), v = visemeFor(ch);
        var prev = talk.text.charAt(Math.max(0, Math.floor(talk.idx) - 1)); if (prev === ch && ch !== ' ') v = [v[0] * .75, v[1]];
        tOpen = v[0]; tShape = v[1];
        if (talk.idx >= talk.text.length) { tOpen = 0; }
      }
      A.open += (tOpen - A.open) * (1 - Math.exp(-dt * (tOpen > A.open ? 30 : 18)));
      A.shape += (tShape - A.shape) * (1 - Math.exp(-dt * 20));
      function ease(k, r) { A[k] += (A.T[k] - A[k]) * (1 - Math.exp(-dt * r)); }
      ['smile','brow','tilt','lean','squint','wave','gx','gy'].forEach(function (k) { ease(k, k === 'wave' ? 4 : 5); });
      var speaking = talk.on && A.open > .03;
      var rise = A.open - A.prevOpen; A.prevOpen = A.open;
      if (rise > .05 && speaking && !calm) A.beat = Math.min(1, A.beat + rise * 2.2);
      A.beat *= Math.exp(-dt * 6);
      A.nextBlink -= dt;
      if (A.nextBlink <= 0 && A.blinkT < 0) { A.blinkT = 0; A.nextBlink = 2 + Math.random() * 3.2; if (Math.random() < .2) A.nextBlink = .35; }
      var blink = 0; if (A.blinkT >= 0) { A.blinkT += dt; var p = A.blinkT / .16; blink = p < 1 ? Math.sin(p * Math.PI) : 0; if (p >= 1) A.blinkT = -1; }
      A.nextSaccade -= dt; if (A.nextSaccade <= 0) { A.nextSaccade = 1.2 + Math.random() * 2.4; A.saccade = (Math.random() - .5) * 2; }
      var gx = clamp(A.gx + A.saccade * .8, -1.2, 1.2), gy = A.gy;
      var sw = calm ? 0 : 1;
      var breath = Math.sin(clock * 1.9) * .006 * sw;
      set(E.torso, 'transform', 'translate(210 520) scale(' + (1 + breath * .6) + ' ' + (1 + breath) + ') translate(-210 -520) translate(' + (A.lean * -2) + ' ' + (A.lean * 4) + ')');
      var sway = (Math.sin(clock * .8) * 1.1 + (talk.on ? Math.sin(clock * 2.3) * 1.6 : 0)) * sw;
      var tilt = A.tilt + sway - A.beat * 1.2, hy = A.beat * 3.2 + A.open * 1.6 + A.lean * 5 + Math.sin(clock * 1.9) * .8 * sw;
      set(E.neckhead, 'transform', 'translate(' + (A.lean * -3) + ' ' + (A.lean * 3) + ')');
      set(E.head, 'transform', 'translate(0 ' + hy + ') rotate(' + tilt + ' 210 340)');
      var smile = clamp(A.smile, 0, 1);
      var w = lerp(16, 34, A.shape) * (1 - .1 * A.open) * (1 + .12 * smile), Hmax = lerp(34, 21, A.shape);
      var ht = A.open * Hmax * .22, hb = A.open * Hmax * .9, lift = smile * 7, sag = smile * 5;
      var d = mouthPath(w, lift, sag - ht, sag + hb);
      set(E.mLip, 'd', d); set(E.mclipPath, 'd', d); set(E.mIn, 'd', d); set(E.mIn, 'opacity', clamp((A.open - .03) * 9, 0, 1));
      set(E.mTeeth, 'y', sag - ht - 1.5); set(E.mTeeth, 'width', w * 1.7); set(E.mTeeth, 'x', -w * .85); set(E.mTeeth, 'height', 6 + A.shape * 5 + smile * 3);
      set(E.mTongue, 'cy', sag + hb - 5); set(E.mTongue, 'rx', w * .52);
      set(E.chin, 'transform', 'translate(0 ' + (hb * .55) + ')');
      var sq = clamp(A.squint, 0, 1), eyeS = clamp(1 - blink * .94 - sq * .45, .06, 1);
      function eyeT(cx, cy) { return 'translate(' + cx + ' ' + cy + ') scale(1 ' + eyeS + ') translate(' + (-cx) + ' ' + (-cy) + ')'; }
      set(E.eyeL1, 'transform', eyeT(172, 230)); set(E.eyeR1, 'transform', eyeT(248, 230));
      set(E.irisL, 'transform', 'translate(' + (gx * 3.2) + ' ' + (gy * 2.4) + ')'); set(E.irisR, 'transform', 'translate(' + (gx * 3.2) + ' ' + (gy * 2.4) + ')');
      var brow = A.brow + A.beat * 3.5 - sq * 1.5;
      set(E.browL, 'transform', 'translate(0 ' + (-brow) + ') rotate(' + (-brow * .9) + ' 172 208)'); set(E.browR, 'transform', 'translate(0 ' + (-brow) + ') rotate(' + (brow * .9) + ' 248 208)');
      set(E.chL, 'opacity', .28 + smile * .3); set(E.chR, 'opacity', .28 + smile * .3);
      var wv = A.wave;
      set(E.upperR, 'transform', 'rotate(' + (-120 * wv) + ' 300 392)');
      set(E.foreR, 'transform', 'rotate(' + (wv * (-60 + Math.sin(clock * 11) * 24)) + ' 322 472)');
      set(E.hand, 'transform', 'rotate(' + (wv * Math.sin(clock * 11 + 1) * 8) + ' 327 552)');
    }
    requestAnimationFrame(frame);
    mood('idle');
    return { mood: mood, say: say, boundary: boundary, endSay: endSay, wave: wave, destroy: function () { running = false; } };
  }
  window.FarmhandAvatar = { create: create };
})();
