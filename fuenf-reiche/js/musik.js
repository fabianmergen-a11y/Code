// Fünf Reiche – Musik, eigens für das Spiel geschrieben und komplett im Browser erzeugt (Web Audio, keine Dateien).
// Drei Stücke: 'menu' (ruhig: Flächen, Harfe, Flöte), 'kampf' (Streicher, Trommeln, Blech) und 'boss' (schneller, dunkler).
// Die Kampfmusik klingt in jedem Reich anders: eigener Grundton, eigene Tonleiter, eigene Akkordfolge.
{
  const FR = (window.FR = window.FR || {});
  const KEY = 'fuenfReiche.musik';
  let on = true;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) { /* Speicher gesperrt */ }

  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // root = MIDI-Grundton, sc = Tonleiter in Halbtönen, pr = Akkordfolge in Tonleiterstufen (ein Akkord je Takt)
  const REALM = {
    eisen: { root: 50, sc: [0, 2, 3, 5, 7, 9, 10], pr: [0, 6, 3, 0, 0, 2, 3, 6] },
    glut:  { root: 52, sc: [0, 1, 4, 5, 7, 8, 10], pr: [0, 1, 0, 6, 0, 1, 3, 1] },
    nebel: { root: 45, sc: [0, 2, 3, 5, 7, 8, 10], pr: [0, 5, 2, 6, 0, 5, 3, 6] },
    frost: { root: 49, sc: [0, 2, 3, 5, 7, 8, 10], pr: [0, 3, 5, 4, 0, 3, 6, 5] },
    sturm: { root: 43, sc: [0, 2, 4, 5, 7, 9, 10], pr: [0, 6, 3, 0, 5, 6, 3, 4] },
  };
  const MENU = { root: 50, sc: [0, 2, 3, 5, 7, 8, 10], pr: [0, 5, 2, 6, 0, 3, 5, 4] };
  // Menü: Melodie der Harfe (Tonleiterstufen, je Takt 8 Achtel) und lange Töne der Flöte (je Takt 2 Halbe)
  const _ = null;
  const HARP = [[4, _, _, 7, 6, _, 4, _], [5, _, _, 4, 3, _, 2, _], [4, _, _, 2, 4, _, 6, _], [6, _, _, 5, 6, _, 8, _], [9, _, _, 8, 7, _, 4, _], [5, _, _, 7, 5, _, 3, _], [3, _, _, 2, 3, _, 5, _], [4, _, _, _, _, _, _, _]];
  const FLUTE = [[7, 9], [9, 7], [9, 11], [8, 6], [7, 4], [5, 7], [9, 7], [8, _]];
  // Kampf: Blech, Abstände zum Akkordgrundton in Tonleiterstufen
  const M = { a: [4, _, _, 5, 7, _, _, _], b: [7, _, 5, 4, 2, _, _, _], c: [4, _, _, 2, 4, _, 5, _], d: [4, _, _, _, _, _, _, _], e: [7, _, _, 8, 9, _, 7, _] };
  const BRASS = [M.a, M.b, M.c, M.d, M.a, M.b, M.e, M.d];
  const OSTI = [0, 4, 7, 4, 0, 4, 9, 4]; // Streicher-Figur
  const SONG = { menu: { bpm: 68, sub: 2, bars: 24 }, kampf: { bpm: 128, sub: 4, bars: 24 }, boss: { bpm: 142, sub: 4, bars: 16 } }; // sub = Schritte je Viertel

  // ---------- Instrumente: jedes schreibt einen Ton ab Zeitpunkt t in den Ausgang d ----------
  const env = (c, d, t, dur, vol, att) => { const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(d); return g; };
  const osc = (c, d, type, f, t, dur, det) => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (det) o.detune.value = det; o.connect(d); o.start(t); o.stop(t + dur); return o; };
  const lp = (c, d, f, q) => { const x = c.createBiquadFilter(); x.type = 'lowpass'; x.frequency.value = f; if (q) x.Q.value = q; x.connect(d); return x; };
  const noises = new WeakMap();
  const noise = (c) => { let b = noises.get(c); if (!b) { b = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noises.set(c, b); } return b; };
  const hiss = (c, d, t, dur, vol, type, f) => { const s = c.createBufferSource(), x = c.createBiquadFilter(), g = env(c, d, t, dur, vol, 0.002); s.buffer = noise(c); x.type = type; x.frequency.value = f; s.connect(x).connect(g); s.start(t, Math.random() * 0.4); s.stop(t + dur); };
  // room = Anteil im Hall, rate = genügt als Abtastrate der fertigen Aufnahme, len = Länge in Sekunden
  const I = {
    pad: { room: 0.5, rate: 22050, len: (a, b, c2, dur) => dur * 1.25, play(c, d, t, m1, m2, m3, dur, vol, cut) {
      const g = c.createGain(), f = lp(c, g, cut);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.35); g.gain.setValueAtTime(vol, t + dur * 0.8); g.gain.linearRampToValueAtTime(0, t + dur * 1.25); g.connect(d);
      f.frequency.setValueAtTime(cut * 0.7, t); f.frequency.linearRampToValueAtTime(cut, t + dur * 0.6);
      for (const m of [m1, m2, m3]) { osc(c, f, 'sawtooth', hz(m), t, dur * 1.25, -7); osc(c, f, 'sawtooth', hz(m), t, dur * 1.25, 7); }
    } },
    harp: { room: 0.65, rate: 22050, len: () => 1.7, play(c, d, t, m, vol) { osc(c, env(c, d, t, 1.7, vol, 0.004), 'triangle', hz(m), t, 1.7); osc(c, env(c, d, t, 0.7, vol * 0.35, 0.003), 'sine', hz(m + 12), t, 0.7); } },
    flute: { room: 0.8, rate: 22050, len: (m, dur) => dur, play(c, d, t, m, dur, vol) {
      const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.18); g.gain.setValueAtTime(vol, t + dur * 0.7); g.gain.linearRampToValueAtTime(0, t + dur); g.connect(d);
      const a = osc(c, g, 'sine', hz(m), t, dur), b = osc(c, g, 'triangle', hz(m), t, dur, 4), v = c.createOscillator(), vg = c.createGain();
      v.frequency.value = 4.8; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(hz(m) * 0.006, t + dur * 0.5); v.connect(vg); vg.connect(a.frequency); vg.connect(b.frequency); v.start(t); v.stop(t + dur);
    } },
    bass: { room: 0, rate: 22050, len: (m, dur) => dur, play(c, d, t, m, dur, vol) { const f = lp(c, env(c, d, t, dur, vol, 0.02), 420); osc(c, f, 'triangle', hz(m), t, dur); osc(c, f, 'sine', hz(m), t, dur); } },
    str: { room: 0.25, rate: 22050, len: (m, dur) => dur, play(c, d, t, m, dur, vol) { const f = lp(c, env(c, d, t, dur, vol, 0.012), 2100); osc(c, f, 'sawtooth', hz(m), t, dur, -5); osc(c, f, 'sawtooth', hz(m), t, dur, 6); } },
    brass: { room: 0.4, rate: 22050, len: (m, dur) => dur, play(c, d, t, m, dur, vol) {
      const g = c.createGain(), f = lp(c, g, 700, 0.8);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.05); g.gain.setValueAtTime(vol, t + dur * 0.65); g.gain.linearRampToValueAtTime(0, t + dur); g.connect(d);
      f.frequency.setValueAtTime(600, t); f.frequency.linearRampToValueAtTime(2300, t + 0.09); f.frequency.linearRampToValueAtTime(1200, t + dur);
      osc(c, f, 'sawtooth', hz(m), t, dur, -6); osc(c, f, 'sawtooth', hz(m), t, dur, 6); osc(c, f, 'square', hz(m - 12), t, dur);
    } },
    drum: { room: 0.2, rate: 22050, len: () => 0.42, play(c, d, t, low, vol) { osc(c, env(c, d, t, 0.42, vol, 0.004), 'sine', low ? 105 : 150, t, 0.42).frequency.exponentialRampToValueAtTime(low ? 44 : 72, t + 0.16); hiss(c, d, t, 0.06, vol * 0.35, 'lowpass', 900); } },
    hiss: { room: 0.12, rate: 44100, len: (dur) => dur, play: hiss },
    swell: { room: 0.4, rate: 44100, len: (dur) => dur + 0.9, play(c, d, t, dur, vol) { const s = c.createBufferSource(), x = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise(c); s.loop = true; x.type = 'highpass'; x.frequency.value = 4200; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.9); s.connect(x).connect(g).connect(d); s.start(t); s.stop(t + dur + 0.9); } },
  };
  // Jeder Ton wird nur einmal berechnet: beim ersten Mal erklingt er direkt, nebenbei entsteht eine Aufnahme
  // für alle weiteren Male. Das spart auf dem Handy den größten Teil der Rechenzeit.
  const bank = new Map();
  function bake(key, ins, args) {
    bank.set(key, null);
    try {
      const c = new OfflineAudioContext(1, Math.ceil((ins.len(...args) + 0.03) * ins.rate), ins.rate);
      ins.play(c, c.destination, 0, ...args);
      c.startRendering().then((b) => bank.set(key, b), () => {});
    } catch (e) { /* dann eben jedes Mal direkt */ }
  }

  // Spielt einzelne Schritte in einen beliebigen Audio-Kontext (auch zum Prüfen ohne Lautsprecher)
  let hall = null;
  function band(ctx, out) {
    // Hall: ausklingendes Rauschen als Raumantwort
    if (!hall || hall.sampleRate !== ctx.sampleRate) { const n = Math.floor(ctx.sampleRate * 1.7); hall = ctx.createBuffer(2, n, ctx.sampleRate); for (let k = 0; k < 2; k++) { const d = hall.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); } }
    const conv = ctx.createConvolver(), wet = ctx.createGain(), lane = {};
    conv.buffer = hall; wet.gain.value = 0.5; conv.connect(wet).connect(out);
    for (const k in I) { const g = (lane[k] = ctx.createGain()); g.connect(out); if (I[k].room) { const r = ctx.createGain(); r.gain.value = I[k].room; g.connect(r).connect(conv); } }
    const P = (name, t, ...args) => {
      const key = name + ':' + args.map((x) => (typeof x === 'number' ? +x.toFixed(4) : x)).join(','), b = bank.get(key);
      if (b) { const s = ctx.createBufferSource(); s.buffer = b; s.connect(lane[name]); s.start(t); return; }
      I[name].play(ctx, lane[name], t, ...args);
      if (b === undefined) bake(key, I[name], args);
    };
    // Tonleiterstufe (auch über die Oktave hinaus) -> MIDI
    const note = (r, d) => { const k = r.sc.length, o = Math.floor(d / k); return r.root + o * 12 + r.sc[d - o * k]; };
    function menu(i, t, spb) {
      const r = MENU, st = i % 8, bar = Math.floor(i / 8), b = bar % 8, part = Math.floor(bar / 8) % 3, d = r.pr[b], e = spb / 2;
      const third = b === 7 ? 1 : 0; // Dur-Dominante am Ende führt zum Anfang zurück
      const ch = [note(r, d), note(r, d + 2) + third, note(r, d + 4)];
      if (st === 0) { P('pad', t, ...ch.map((m) => (m > 60 ? m - 12 : m)), spb * 4, 0.036, 900); P('bass', t, ch[0] - 12, spb * 3.6, 0.17); }
      // leise gebrochene Akkorde
      const arp = [0, 1, 2, 3, 2, 1, 2, 3][st], am = arp === 3 ? ch[0] + 12 : ch[arp];
      if (part !== 0 || st % 2 === 0) P('harp', t + 0.004, am + 12, st % 4 === 0 ? 0.042 : 0.028);
      if (part !== 1 && HARP[b][st] != null) P('harp', t, note(r, HARP[b][st]) + 12, 0.105);
      if (part >= 1 && st % 4 === 0 && FLUTE[b][st / 4] != null) P('flute', t, note(r, FLUTE[b][st / 4]) + 12, e * (FLUTE[b][1] == null ? 7 : 3.9), part === 1 ? 0.05 : 0.03);
    }
    function fight(i, t, spb, r, boss) {
      const st = i % 16, bar = Math.floor(i / 16), b = bar % 8, part = Math.floor(bar / 8) % 3, s = spb / 4, d = r.pr[b];
      let base = note(r, d); if (base > 56) base -= 12;
      const c = (o) => note(r, d + o) - note(r, d) + base;
      // Trommeln
      const kick = boss ? 'x..x..x.x..x..xx' : 'x.....x.x.....x.';
      if (kick[st] === 'x') P('drum', t, 1, st === 0 ? 0.42 : 0.3);
      if (st === 4 || st === 12) { P('drum', t, 0, 0.2); P('hiss', t, 0.16, 0.11, 'bandpass', 1700); }
      if (st % 2 === 0) P('hiss', t, 0.04, st % 4 === 2 ? 0.045 : 0.025, 'highpass', 7000);
      if (b === 7 && st >= 12) P('drum', t, 0, 0.16 + (st - 12) * 0.05);
      if (b === 7 && st === 8) P('swell', t, spb * 2, 0.07);
      // Bass und Streicher
      if (st % 4 === 0 || (boss && st % 2 === 0)) P('bass', t, base - 12, s * (boss ? 1.8 : 3.4), 0.2);
      if (st % 2 === 0 || boss) P('str', t, c(OSTI[Math.floor(boss ? st % 8 : st / 2)]) + 12, s * 1.7, st % 4 === 0 ? 0.05 : 0.033);
      if (st === 0) P('pad', t, base + 12, c(2) + 12, c(4) + 12, spb * 4, boss ? 0.026 : 0.018, boss ? 800 : 1200);
      // Blech: im ersten Teil Pause, dann die Melodie; beim Anführer zusätzlich tiefe Stöße
      if (part !== 0 || boss) {
        if (st % 2 === 0 && BRASS[b][st / 2] != null && !(boss && part === 0 && b < 4)) { let k = st / 2 + 1; while (k < 8 && BRASS[b][k] == null) k++; P('brass', t, c(BRASS[b][st / 2]) + 12, Math.min(6, k - st / 2) * s * 1.9, 0.055); }
      }
      if (boss && (st === 0 || st === 6)) P('brass', t, base, s * 3, 0.07);
    }
    return (name, realm, i, t) => { const spb = 60 / SONG[name].bpm; if (name === 'menu') menu(i, t, spb); else fight(i, t, spb, REALM[realm] || REALM.eisen, name === 'boss'); };
  }

  // ---------- Ablauf: Schritte kurz im Voraus planen, Wechsel überblenden, Stelle merken ----------
  const at = { menu: 0, kampf: 0, boss: 0 }; // nächster Schritt je Stück; der Kampf geht beim nächsten Mal weiter
  let want = null, cur = null, bus = null, timer = 0;
  const live = () => on && FR.sfx && !FR.sfx.muted && FR.sfx.ctx && FR.sfx.ctx.state === 'running' && !document.hidden;
  function stop(fade) {
    if (!cur) return;
    const c = cur, t = FR.sfx.ctx.currentTime;
    cur = null;
    c.gain.gain.cancelScheduledValues(t); c.gain.gain.setTargetAtTime(0, t, fade / 3);
    setTimeout(() => c.gain.disconnect(), fade * 1000 + 700);
  }
  function pump() {
    if (!live() || !want) { stop(0.3); return; }
    const ctx = FR.sfx.ctx;
    if (!bus) { bus = ctx.createGain(); bus.gain.value = 0.62; bus.connect(FR.sfx.out); }
    if (!cur || cur.name !== want.name || cur.realm !== want.realm) {
      stop(want.name === 'menu' ? 1.2 : 0.5);
      const g = ctx.createGain(), t = ctx.currentTime;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + (want.name === 'menu' ? 1.6 : 0.25)); g.connect(bus);
      cur = { name: want.name, realm: want.realm, gain: g, play: band(ctx, g), next: t + 0.08 };
    }
    const s = SONG[cur.name], dt = 60 / s.bpm / s.sub, all = s.bars * 4 * s.sub;
    if (cur.next < ctx.currentTime) cur.next = ctx.currentTime + 0.05; // nach einem Hänger nicht aufholen
    while (cur.next < ctx.currentTime + 0.3) { cur.play(cur.name, cur.realm, at[cur.name] % all, cur.next); at[cur.name] = (at[cur.name] + 1) % all; cur.next += dt; }
  }
  FR.music = {
    get on() { return on; },
    get playing() { return cur ? cur.name : ''; },
    set(name, realm) { const r = name === 'menu' ? '' : realm; if (!want || want.name !== name || want.realm !== r) want = { name, realm: r }; FR.music.duck(false); if (!timer) timer = setInterval(pump, 90); },
    // leiser, solange eine Fanfare spielt
    duck(yes) { if (bus) bus.gain.setTargetAtTime(yes ? 0.2 : 0.62, FR.sfx.ctx.currentTime, 0.25); },
    toggle() { on = !on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* egal */ } pump(); return on; },
    // Stück ohne Lautsprecher berechnen (für die Tests)
    async render(name, realm, sec) {
      const c = new OfflineAudioContext(2, 44100 * sec, 44100), play = band(c, c.destination), s = SONG[name], dt = 60 / s.bpm / s.sub;
      for (let i = 0, t = 0.05; t < sec; i++, t += dt) play(name, realm, i, t);
      return c.startRendering();
    },
  };
}
