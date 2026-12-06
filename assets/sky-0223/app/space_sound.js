"use strict";
// PCS's sound theme (0.9.224): one dark, quiet chain that every sound of the theme plays through, and the voices
// that play in it. All of it is made with the Web Audio API; there are no audio files. Nothing here is saved in the
// vault or sent to the server. The on/off choice is kept on this browser in a small record of its own
// ("pcs.sound.v1", below), and the one Sound button for it sits beside Watch it grow on the Continuity sky.
//
// Rules every voice follows:
//  - The AudioContext is made, or resumed, only by wake(), which callers use inside a person's click. play() never
//    makes or resumes one, so nothing ever sounds before a click.
//  - Nothing plays while the switch is off, or while mustWait() says sounds wait (app.js: while a conversation runs).
//  - Every node a voice makes is disconnected when its sources end, and at most MAX_LIVE voices are alive at once.
//    The reverb's impulse and the noise are made once per page and reused.
//
// Adding a voice: write a function (engine, t, options) that builds its nodes, sends its output into the chain with
// send(engine, node, dry, echo, reverb), starts its sources at t (seconds on the audio clock) and registers each group of
// nodes with engine.part(nodes, sources, stopAt). A voice that runs until it is stopped (as the bed does) returns
// {stop(at)} and calls engine.part with stopAt = null; play() then returns a handle whose stop() ends it.
// Add the function to VOICES under a name; callers use sound.play(name, options).
((root) => {
  const LEVEL = 0.38, MAX_LIVE = 24;

  /* ---------- the chain ---------- */
  function noiseBuffer(c, seconds) {
    const b = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  // A reverb impulse: stereo noise that decays and darkens over `seconds` (a one-pole low-pass that closes).
  function impulse(c, seconds) {
    const n = Math.ceil(c.sampleRate * seconds), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let y = 0;
      for (let i = 0; i < n; i++) {
        const p = i / n, a = 0.35 - 0.32 * p; // smoothing: brighter at first, darker as it fades
        y += a * ((Math.random() * 2 - 1) - y);
        d[i] = y * Math.pow(1 - p, 2.6) * (i < c.sampleRate * 0.012 ? i / (c.sampleRate * 0.012) : 1);
      }
    }
    return b;
  }
  // Every voice goes into `bus` (dry), `echoIn` (a 460 ms feedback delay whose repeats are darkened as they recede)
  // and `verbIn` (a generated 4.2 s reverb). All of it passes a low-pass "tone" filter at 1.6 kHz, a gentle compressor,
  // the master level and a limiter, so nothing bright or clipped reaches the speakers.
  function makeChain(c, destination) {
    const bus = c.createGain(), tone = c.createBiquadFilter(), comp = c.createDynamicsCompressor(), master = c.createGain(), limit = c.createDynamicsCompressor();
    tone.type = "lowpass"; tone.frequency.value = 1600; tone.Q.value = 0.4;
    comp.threshold.value = -22; comp.knee.value = 14; comp.ratio.value = 3.5; comp.attack.value = 0.02; comp.release.value = 0.5;
    master.gain.value = LEVEL;
    limit.threshold.value = -4; limit.knee.value = 0; limit.ratio.value = 20; limit.attack.value = 0.002; limit.release.value = 0.15;
    bus.connect(tone); tone.connect(comp); comp.connect(master); master.connect(limit); limit.connect(destination);
    const verb = c.createConvolver(), verbIn = c.createGain(), verbOut = c.createGain();
    verb.buffer = impulse(c, 4.2); verbOut.gain.value = 0.5;
    verbIn.connect(verb); verb.connect(verbOut); verbOut.connect(bus);
    const echoIn = c.createGain(), delay = c.createDelay(2), damp = c.createBiquadFilter(), feedback = c.createGain(), echoOut = c.createGain(), echoVerb = c.createGain();
    delay.delayTime.value = 0.46; damp.type = "lowpass"; damp.frequency.value = 650; damp.Q.value = 0.3; feedback.gain.value = 0.52; echoOut.gain.value = 0.55; echoVerb.gain.value = 0.35;
    echoIn.connect(delay); delay.connect(damp); damp.connect(feedback); feedback.connect(delay); damp.connect(echoOut); echoOut.connect(bus); damp.connect(echoVerb); echoVerb.connect(verbIn);
    return {c, bus, verbIn, echoIn, master, noise: noiseBuffer(c, 2)};
  }
  function env(param, t, peak, attack, end) {
    param.setValueAtTime(0.0001, t); param.exponentialRampToValueAtTime(peak, t + attack); param.exponentialRampToValueAtTime(0.0001, end);
  }
  // Sends a voice's output to the dry bus, the echo and the reverb at the given levels; returns the gains it made.
  function send(e, node, dry, echo, verb) {
    const made = [];
    for (const [target, level] of [[e.bus, dry], [e.echoIn, echo], [e.verbIn, verb]]) {
      if (!level) continue; const g = e.c.createGain(); g.gain.value = level; node.connect(g); g.connect(target); made.push(g);
    }
    return made;
  }

  /* ---------- the voices ---------- */
  // Pressure building: sparse, quiet, band-passed noise ticks that come faster and a little louder, over a low tone that swells.
  function crackle(e, t0, seconds) {
    const c = e.c;
    let t = t0 + 0.05 + Math.random() * 0.1;
    while (t < t0 + seconds) {
      const p = (t - t0) / seconds, len = 0.003 + Math.random() * 0.01;
      const s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
      s.buffer = e.noise; bp.type = "bandpass"; bp.frequency.value = 700 + Math.random() * 1600; bp.Q.value = 1.4;
      env(g.gain, t, 0.012 + 0.05 * p * p, 0.001, t + len);
      s.connect(bp); bp.connect(g);
      const sends = send(e, g, 1, 0, 0.25);
      s.start(t, Math.random() * 1.5); e.part([s, bp, g, ...sends], [s], t + len + 0.02);
      t += -Math.log(1 - Math.random()) / (5 + 45 * p * p); // the rate climbs from about 5 to 50 ticks a second
    }
    const lo = c.createOscillator(), lo2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain();
    lo.type = "sine"; lo.frequency.setValueAtTime(44, t0); lo.frequency.linearRampToValueAtTime(52, t0 + seconds);
    lo2.type = "sine"; lo2.frequency.setValueAtTime(88, t0); lo2.frequency.linearRampToValueAtTime(104, t0 + seconds); g2.gain.value = 0.35;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.16, t0 + seconds); g.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds + 0.12);
    lo.connect(g); lo2.connect(g2); g2.connect(g);
    const sends = send(e, g, 1, 0, 0.2);
    lo.start(t0); lo2.start(t0); e.part([lo, lo2, g, g2, ...sends], [lo, lo2], t0 + seconds + 0.2);
  }
  // The release: a sub-heavy thump with a pitch drop, an octave-up layer so small speakers still carry it, and a dark noise bloom with a long tail.
  function thump(e, t) {
    const c = e.c;
    const sub = c.createOscillator(), sg = c.createGain();
    sub.type = "sine"; sub.frequency.setValueAtTime(120, t); sub.frequency.exponentialRampToValueAtTime(46, t + 0.35); sub.frequency.exponentialRampToValueAtTime(40, t + 2);
    env(sg.gain, t, 0.55, 0.006, t + 2.4); sub.connect(sg);
    const up = c.createOscillator(), ulp = c.createBiquadFilter(), ug = c.createGain();
    up.type = "triangle"; up.frequency.setValueAtTime(240, t); up.frequency.exponentialRampToValueAtTime(92, t + 0.35);
    ulp.type = "lowpass"; ulp.frequency.value = 480; env(ug.gain, t, 0.18, 0.006, t + 1.3); up.connect(ulp); ulp.connect(ug);
    const n = c.createBufferSource(), nlp = c.createBiquadFilter(), ng = c.createGain();
    n.buffer = e.noise; nlp.type = "lowpass"; nlp.frequency.setValueAtTime(900, t); nlp.frequency.exponentialRampToValueAtTime(110, t + 2.6);
    env(ng.gain, t, 0.22, 0.05, t + 3.2); n.loop = true; n.connect(nlp); nlp.connect(ng);
    const sends = [...send(e, sg, 1, 0, 0.45), ...send(e, ug, 1, 0.15, 0.4), ...send(e, ng, 0.8, 0, 0.9)];
    sub.start(t); up.start(t); n.start(t);
    e.part([sub, sg, up, ulp, ug, n, nlp, ng, ...sends], [sub, up, n], t + 3.3);
  }
  // The Big Bang opening of Watch it grow: the crackle builds for `build` seconds and the thump lands at its end.
  function opening(e, t, options) {
    const build = Number.isFinite(options.build) ? options.build : 1.5;
    crackle(e, t, build); thump(e, t + build);
  }
  // A memory forming: low (C3 to A4), slow to arrive and slow to go, with echo and reverb.
  // PCS's own thoughts: lower still, a pure sine with a soft fifth, slower again, more reverb and less echo.
  const SCALE = [0, 2, 4, 7, 9], ROOT = 130.81;
  function note(e, t, soft) {
    const c = e.c;
    const degree = SCALE[Math.floor(Math.random() * SCALE.length)], octave = soft ? 0 : (Math.random() < 0.4 ? 1 : 0);
    const f = ROOT * Math.pow(2, (degree + 12 * octave) / 12) * (1 + (Math.random() - 0.5) * 0.004);
    const attack = soft ? 0.9 : 0.45, end = t + (soft ? 5.5 : 4.5), peak = soft ? 0.05 : 0.055 + Math.random() * 0.02;
    const o = c.createOscillator(), o2 = c.createOscillator(), g2 = c.createGain(), lp = c.createBiquadFilter(), g = c.createGain();
    o.type = "sine"; o.frequency.value = f;
    o2.type = soft ? "sine" : "triangle"; o2.frequency.value = soft ? f * 1.5 : f * 2; g2.gain.value = soft ? 0.18 : 0.1;
    lp.type = "lowpass"; lp.frequency.value = soft ? 420 : 680; lp.Q.value = 0.3;
    env(g.gain, t, peak, attack, end);
    o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g);
    let last = g; const extra = [];
    if (typeof c.createStereoPanner === "function") { const p = c.createStereoPanner(); p.pan.value = (Math.random() - 0.5) * 1.2; g.connect(p); last = p; extra.push(p); }
    const sends = send(e, last, 0.8, soft ? 0.25 : 0.55, soft ? 0.9 : 0.6);
    o.start(t); o2.start(t); e.part([o, o2, g2, lp, g, ...extra, ...sends], [o, o2], end + 0.05);
  }
  // A faint bed under a replay: two low sines a fifth apart and a little dark air. It runs until stopped.
  function bed(e, t) {
    const c = e.c;
    const a = c.createOscillator(), b = c.createOscillator(), n = c.createBufferSource(), nlp = c.createBiquadFilter(), ng = c.createGain(), g = c.createGain();
    a.type = "sine"; a.frequency.value = 55; b.type = "sine"; b.frequency.value = 82.6;
    n.buffer = e.noise; n.loop = true; nlp.type = "lowpass"; nlp.frequency.value = 300; ng.gain.value = 0.35;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03, t + 2.5);
    a.connect(g); b.connect(g); n.connect(nlp); nlp.connect(ng); ng.connect(g);
    const sends = send(e, g, 1, 0, 0.3);
    a.start(t); b.start(t); n.start(t);
    e.part([a, b, n, nlp, ng, g, ...sends], [a, b, n], null);
    let stopped = false;
    return {stop(at) {
      if (stopped) return; stopped = true;
      const s = Math.max(at, c.currentTime);
      // Hold whatever level the fade-in has reached at `s` (reading .value ahead of time is wrong), then fade out.
      if (typeof g.gain.cancelAndHoldAtTime === "function") g.gain.cancelAndHoldAtTime(s); else g.gain.cancelScheduledValues(s);
      g.gain.setTargetAtTime(0, s, 0.15);
      for (const x of [a, b, n]) { try { x.stop(s + 0.7); } catch (_) { /* stopped already */ } }
    }};
  }
  const VOICES = {
    opening,
    star: (e, t) => note(e, t, false),
    thought: (e, t) => note(e, t, true),
    bed,
  };

  /* ---------- the on/off switch, kept on this browser ---------- */
  // One small record of its own, {"v":1,"on":false|true}, under KEY in the browser storage the page passes in
  // (app.js gives the page's own local browser storage). Anything missing, unknown or broken means the default: sound on. It is never
  // sent to the vault or the server, and it is kept apart from the appearance record, so earlier PCS versions read
  // their own choices unchanged. A change made in another tab arrives through the window's "storage" event.
  const KEY = "pcs.sound.v1";
  function decode(raw) {
    if (typeof raw !== "string" || raw.length > 64) return true;
    try { const value = JSON.parse(raw); return !(value && typeof value === "object" && !Array.isArray(value) && value.v === 1 && value.on === false); } catch (_) { return true; }
  }
  function storedChoice(storage, win) {
    let on = true;
    const watchers = new Set();
    try { on = decode(storage ? storage.getItem(KEY) : null); } catch (_) { on = true; }
    const tell = () => { for (const fn of watchers) { try { fn(); } catch (_) { /* never stops the page */ } } };
    if (win && typeof win.addEventListener === "function") win.addEventListener("storage", event => {
      if (!event || (event.key !== KEY && event.key !== null)) return;
      const next = event.key === null ? true : decode(event.newValue);
      if (next !== on) { on = next; tell(); }
    });
    return {
      get: () => on,
      set(value) {
        on = value !== false;
        let saved = false;
        try { if (storage) { storage.setItem(KEY, JSON.stringify({v: 1, on})); saved = true; } } catch (_) { /* this page only */ }
        tell(); return saved;
      },
      watch: fn => { watchers.add(fn); return () => watchers.delete(fn); },
    };
  }

  /* ---------- the sound for one page ---------- */
  // storage: the browser storage for the on/off switch (without it the switch lasts for this page only).
  // mustWait: () => true while sounds must wait (app.js decides when). AudioContext and setTimeout can be given for tests.
  function create({window: win = root, storage = null, mustWait = () => false, AudioContext: given = null, setTimeout: later = null} = {}) {
    const AC = given || (win && (win.AudioContext || win.webkitAudioContext)) || null;
    const wait = typeof later === "function" ? later : (win && typeof win.setTimeout === "function" ? win.setTimeout.bind(win) : setTimeout);
    let ctx = null, chain = null, live = 0, nextFree = 0, muted = false, resting = false;
    const choice = storedChoice(storage, win);
    const held = new Set(), playing = new Set(), watchers = new Set(), counts = {};
    const enabled = () => choice.get();
    const available = () => { try { return !mustWait(); } catch (_) { return false; } };
    const allowed = () => enabled() && available();
    const tell = () => { for (const fn of watchers) { try { fn(); } catch (_) { /* never stops the page */ } } };
    choice.watch(() => { follow(); tell(); });

    // The master level follows the switch, the wait rule (app.js calls follow() whenever a conversation starts or
    // stops) and rest(). Going silent: the master fades to 0 in 0.1 s, every source still playing or waiting to play
    // (notes already scheduled, the bed) is stopped just after the fade, and the context is suspended once the echo and
    // reverb have died away under the silent master, so nothing rings on and nothing old plays on a later resume.
    // Coming back resumes the context and raises the level.
    const TAIL_MS = 5000;
    function follow() {
      if (!ctx || !chain) return;
      const want = allowed() && !resting, t = ctx.currentTime, m = chain.master.gain;
      if (want === !muted) return;
      muted = !want;
      m.cancelScheduledValues(t); m.setValueAtTime(m.value, t);
      if (want) {
        // The page was already started by a click, so the browser lets a context this module suspended resume.
        suspendTurn++; resume();
        m.linearRampToValueAtTime(LEVEL, t + 0.15);
        tell(); return; // the pages using the sound may start what the silence stopped (the sky's bed)
      }
      m.linearRampToValueAtTime(0, t + 0.1);
      for (const h of [...held]) h.stop();
      for (const s of [...playing]) { try { s.stop(t + 0.12); } catch (_) { /* not started or already gone */ } }
      const turn = ++suspendTurn;
      wait(() => { if (turn === suspendTurn && muted && ctx.state === "running") { try { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } catch (_) { /* gone */ } } }, TAIL_MS);
      tell();
    }
    // A suspend asked for earlier may still be on its way (the state reads "running" until it lands), so waking and
    // unmuting always ask for a resume: the context handles the two in order and ends up running.
    let suspendTurn = 0;
    function resume() { if (!ctx || ctx.state === "closed") return; try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (_) { /* stays silent */ } }
    // The page that used the sound is no longer shown (the sky left, Lock, Quit): fall silent as above until the next
    // wake(), which comes from a click.
    function rest() { resting = true; follow(); }
    // Only inside a person's click: makes the AudioContext and the chain the first time, resumes a suspended one.
    function wake() {
      if (!allowed() || !AC) return false;
      resting = false;
      if (!ctx) {
        try { ctx = new AC(); chain = makeChain(ctx, ctx.destination); } catch (_) { ctx = null; chain = null; return false; }
      }
      suspendTurn++; resume();
      follow();
      return true;
    }
    // Plays a voice. options.delay: seconds from now. options.gap: a spaced voice keeps at least this many seconds after
    // the previous spaced one, and is let go if that would put it more than options.within (2) seconds from now.
    // options.gate: the voice passes three unity gains in front of the chain, so hush() can fade just it in about 0.1 s.
    // Returns a handle {hush(), stop()}, or null when nothing was played.
    function play(name, options = {}) {
      const voice = VOICES[name];
      // A context made by wake() may still report "suspended" for a moment before it starts; only a context this
      // module silenced (muted) or one that is closed refuses voices.
      if (!voice || !ctx || !chain || !allowed() || muted || ctx.state === "closed" || live >= MAX_LIVE) return null;
      const now = ctx.currentTime;
      let t = now + 0.03 + (Number.isFinite(options.delay) ? Math.max(0, options.delay) : 0);
      if (options.gap) {
        t = Math.max(t, nextFree);
        if (t > now + (Number.isFinite(options.within) ? options.within : 2)) return null;
        nextFree = t + options.gap;
      }
      const gates = options.gate ? [chain.bus, chain.echoIn, chain.verbIn].map(target => { const g = ctx.createGain(); g.gain.value = 1; g.connect(target); return g; }) : null;
      let parts = 0, last = t, done = false, holding = false;
      const release = () => { if (done) return; done = true; live--; if (gates) for (const g of gates) { try { g.disconnect(); } catch (_) { /* gone */ } } };
      const e = {c: ctx, noise: chain.noise, master: chain.master, bus: gates ? gates[0] : chain.bus, echoIn: gates ? gates[1] : chain.echoIn, verbIn: gates ? gates[2] : chain.verbIn,
        part(nodes, sources, stopAt) {
          parts++; if (stopAt === null) holding = true; else last = Math.max(last, stopAt);
          let left = sources.length;
          for (const s of sources) {
            playing.add(s);
            s.onended = () => {
              playing.delete(s);
              if (--left > 0) return;
              for (const n of nodes) { try { n.disconnect(); } catch (_) { /* already gone */ } }
              // The gates wait for the echo and reverb tails to pass before they are let go.
              if (--parts === 0) { if (gates) wait(release, 4000); else release(); }
            };
            if (stopAt !== null) { try { s.stop(stopAt); } catch (_) { /* stopped already */ } }
          }
        }};
      live++; counts[name] = (counts[name] || 0) + 1;
      let inner = null;
      try { inner = voice(e, t, options) || null; } catch (_) { release(); return null; }
      if (parts === 0) release();
      const handle = {
        at: t, end: last,
        hush() {
          if (!gates) return;
          const now2 = ctx.currentTime;
          for (const g of gates) {
            if (typeof g.gain.cancelAndHoldAtTime === "function") g.gain.cancelAndHoldAtTime(now2); else g.gain.cancelScheduledValues(now2);
            g.gain.setTargetAtTime(0, now2, 0.03);
          }
        },
        // stopped: true once the voice has been stopped, by its caller or by the module going silent.
        stopped: false,
        stop() { handle.stopped = true; held.delete(handle); if (inner && typeof inner.stop === "function") inner.stop(ctx.currentTime); },
      };
      if (holding) held.add(handle);
      return handle;
    }
    // No spaced voice before `seconds` from now (the opening keeps the first notes until the replay starts).
    function reserve(seconds) { if (ctx) nextFree = Math.max(nextFree, ctx.currentTime + seconds); }
    function setEnabled(on) { choice.set(on === true); return enabled(); }
    return {
      wake, play, reserve, follow, rest, setEnabled, enabled, available,
      // false when the browser has no Web Audio: then there is nothing to switch, and the Sound button is not shown.
      supported: () => !!AC,
      watch: fn => { watchers.add(fn); return () => watchers.delete(fn); },
      live: () => live,
      stats: () => ({live, held: held.size, playing: playing.size, muted, resting, counts: {...counts}, state: ctx ? ctx.state : "none"}),
    };
  }
  const api = {create, voices: Object.keys(VOICES), LEVEL, MAX_LIVE, key: KEY, decode};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCSSpaceSound = api;
})(typeof window !== "undefined" ? window : globalThis);
