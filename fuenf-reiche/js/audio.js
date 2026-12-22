// Fünf Reiche – Klänge, komplett im Browser erzeugt (Web Audio, keine Dateien)
{
  const FR = (window.FR = window.FR || {});
  const KEY = 'fuenfReiche.sound';
  let ctx = null, master = null, noiseBuf = null;
  let muted = false;
  try { muted = localStorage.getItem(KEY) === 'off'; } catch (e) { /* Speicher gesperrt */ }
  const last = {};

  function init() {
    if (ctx) { if (ctx.state !== 'running') ctx.resume().catch(() => {}); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.55;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }

  // Ein Ton mit Hüllkurve
  function tone(freq, t0, dur, { type = 'sine', vol = 0.2, to = null, attack = 0.005, filter = null } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let n = o.connect(g);
    if (filter) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter; n = n.connect(f); }
    n.connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }
  // Rauschen durch einen Filter (Hiebe, Pfeile, Schritte)
  function noise(t0, dur, { vol = 0.3, type = 'bandpass', from = 2000, to = 600, q = 1 } = {}) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf;
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(from, t0);
    f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f).connect(g).connect(master);
    s.start(t0, Math.random() * 0.5);
    s.stop(t0 + dur + 0.05);
  }
  // Blechbläser-artiger Ton für Fanfaren
  const brass = (f, t, d, v = 0.12) => { tone(f, t, d, { type: 'sawtooth', vol: v, attack: 0.03, filter: 2400 }); tone(f * 2, t, d * 0.8, { type: 'triangle', vol: v * 0.35, attack: 0.03 }); };
  const N = (m) => 440 * Math.pow(2, (m - 69) / 12); // MIDI-Nummer -> Hz

  const SOUNDS = {
    click: (t) => tone(1400, t, 0.05, { type: 'triangle', vol: 0.08, to: 900 }),
    tab: (t) => { tone(620, t, 0.07, { type: 'triangle', vol: 0.07, to: 880 }); noise(t, 0.09, { vol: 0.06, type: 'highpass', from: 2500, to: 5000 }); },
    open: (t) => { noise(t, 0.16, { vol: 0.1, from: 700, to: 2600, q: 0.7 }); tone(330, t, 0.12, { type: 'triangle', vol: 0.05, to: 520 }); },
    close: (t) => { noise(t, 0.14, { vol: 0.08, from: 2200, to: 600, q: 0.7 }); tone(480, t, 0.1, { type: 'triangle', vol: 0.05, to: 300 }); },
    coin: (t) => [88, 91, 95, 91, 96].forEach((m, i) => tone(N(m), t + 0.05 + i * 0.07, 0.16, { type: 'triangle', vol: 0.06 })),
    level: (t) => { [67, 71, 74, 79].forEach((m, i) => tone(N(m), t + i * 0.05, 0.3, { type: 'triangle', vol: 0.09 })); noise(t, 0.3, { vol: 0.08, type: 'highpass', from: 3000, to: 9000 }); },
    anvil: (t) => { [2093, 3136, 4410].forEach((f, i) => tone(f * (0.98 + Math.random() * 0.04), t, 0.5 - i * 0.12, { type: 'sine', vol: 0.09 - i * 0.02 })); noise(t, 0.05, { vol: 0.35, type: 'highpass', from: 5000, to: 2500 }); tone(140, t, 0.08, { vol: 0.25, to: 70 }); },
    slash: (t) => { noise(t, 0.16, { vol: 0.5, from: 4500, to: 900, q: 0.8 }); tone(180, t, 0.09, { type: 'square', vol: 0.06, to: 90 }); },
    swing: (t) => noise(t, 0.15, { vol: 0.2, from: 700, to: 3400, q: 1.4 }),
    quake: (t) => { tone(74, t, 0.5, { vol: 0.5, to: 30 }); noise(t, 0.4, { vol: 0.4, type: 'lowpass', from: 900, to: 90 }); },
    hit: (t) => { noise(t, 0.08, { vol: 0.35, type: 'lowpass', from: 1800, to: 300 }); tone(120, t, 0.12, { vol: 0.25, to: 60 }); },
    crit: (t) => { noise(t, 0.22, { vol: 0.6, from: 5000, to: 500 }); tone(90, t, 0.3, { vol: 0.45, to: 40 }); tone(1200, t, 0.18, { type: 'triangle', vol: 0.08, to: 2400 }); },
    arrow: (t) => noise(t, 0.2, { vol: 0.25, type: 'highpass', from: 6000, to: 2500, q: 0.5 }),
    shot: (t) => { noise(t, 0.12, { vol: 0.5, type: 'lowpass', from: 3000, to: 200 }); tone(70, t, 0.15, { vol: 0.3, to: 40 }); },
    orb: (t) => { tone(500, t, 0.25, { vol: 0.08, to: 1100 }); tone(750, t + 0.02, 0.22, { type: 'triangle', vol: 0.05, to: 1600 }); },
    cast: (t) => { [0, 4, 7, 12].forEach((s, i) => tone(N(72 + s), t + i * 0.035, 0.4, { type: 'triangle', vol: 0.07 })); noise(t, 0.35, { vol: 0.12, type: 'highpass', from: 3000, to: 8000 }); },
    // Auftritt eines Anführers: zwei tiefe Schläge, dann ein dunkler Akkord
    boss: (t) => {
      [0, 0.32].forEach((o) => { tone(82, t + o, 0.6, { vol: 0.5, to: 38 }); noise(t + o, 0.12, { vol: 0.35, type: 'lowpass', from: 1200, to: 200 }); });
      [38, 45, 50, 53].forEach((m) => tone(N(m), t + 0.64, 1.5, { type: 'sawtooth', vol: 0.07, filter: 900, attack: 0.06 }));
      noise(t + 0.55, 0.9, { vol: 0.12, type: 'highpass', from: 2500, to: 7000 });
    },
    cutin: (t) => { noise(t, 0.35, { vol: 0.35, from: 800, to: 6000, q: 0.6 }); tone(N(48), t + 0.05, 0.6, { type: 'sawtooth', vol: 0.08, filter: 1200 }); tone(N(55), t + 0.05, 0.6, { type: 'sawtooth', vol: 0.06, filter: 1200 }); },
    heal: (t) => [0, 4, 7, 11].forEach((s, i) => tone(N(79 + s), t + i * 0.06, 0.35, { type: 'sine', vol: 0.07 })),
    shield: (t) => { tone(N(67), t, 0.4, { type: 'triangle', vol: 0.08 }); tone(N(74), t + 0.05, 0.4, { type: 'triangle', vol: 0.06 }); },
    miss: (t) => noise(t, 0.12, { vol: 0.15, type: 'highpass', from: 2000, to: 5000 }),
    down: (t) => { tone(140, t, 0.45, { type: 'triangle', vol: 0.25, to: 45 }); noise(t + 0.05, 0.3, { vol: 0.2, type: 'lowpass', from: 900, to: 120 }); },
    horn: (t) => { brass(N(55), t, 0.5, 0.1); brass(N(62), t + 0.18, 0.7, 0.1); },
    win: (t) => {
      // eigene kurze Sieges-Fanfare: aufsteigend, dann ein gehaltener Dur-Akkord
      const seq = [[67, 0, 0.14], [72, 0.14, 0.14], [76, 0.28, 0.14], [79, 0.42, 0.42], [77, 0.86, 0.14], [81, 1.0, 0.14], [84, 1.14, 1.1]];
      seq.forEach(([m, o, d]) => brass(N(m), t + o, d + 0.08, 0.11));
      [60, 64, 67].forEach((m) => tone(N(m), t + 1.14, 1.2, { type: 'triangle', vol: 0.07, attack: 0.05 }));
      tone(N(48), t + 1.14, 1.2, { type: 'sine', vol: 0.18, attack: 0.05 });
    },
    lose: (t) => [[67, 0], [63, 0.3], [60, 0.6], [55, 0.9]].forEach(([m, o], i) => tone(N(m), t + o, i === 3 ? 1.2 : 0.35, { type: 'triangle', vol: 0.12, attack: 0.03 })),
    charge: (t) => { tone(110, t, 1.0, { type: 'sawtooth', vol: 0.06, to: 440, filter: 900, attack: 0.3 }); noise(t, 1.0, { vol: 0.15, from: 400, to: 5000, q: 2 }); },
    reveal: (t, lvl = 0) => {
      noise(t, 0.6, { vol: 0.35, type: 'highpass', from: 1500, to: 9000, q: 0.4 });
      const base = [60, 64, 67, 72, 76, 79, 84];
      base.slice(0, 4 + Math.min(3, lvl)).forEach((m, i) => tone(N(m + 12), t + i * 0.05, 1.2, { type: 'sine', vol: 0.07 }));
      if (lvl >= 2) [72, 76, 79].forEach((m) => brass(N(m), t + 0.25, 1.0, 0.07));
    },
    start: (t) => { [0, 7, 12, 16, 19].forEach((s, i) => tone(N(64 + s), t + i * 0.09, 1.4, { type: 'sine', vol: 0.08 })); noise(t, 1.2, { vol: 0.12, type: 'highpass', from: 4000, to: 9000 }); },
  };
  // Mindestabstand je Klang, damit 4× nicht zu einem Rauschen wird
  const GAP = { swing: 90, quake: 200, coin: 200, anvil: 120, slash: 60, hit: 50, arrow: 60, shot: 60, orb: 70, heal: 120, miss: 120, crit: 90, down: 120, shield: 150 };

  FR.sfx = {
    unlock: init,
    get ctx() { return ctx; },
    get out() { return master; },
    get muted() { return muted; },
    play(name, arg) {
      if (muted || !ctx || !SOUNDS[name]) return;
      const t = performance.now();
      if (GAP[name] && t - (last[name] || 0) < GAP[name]) return;
      last[name] = t;
      try { SOUNDS[name](ctx.currentTime + 0.01, arg); } catch (e) { /* Audio nicht verfügbar */ }
    },
    toggle() {
      muted = !muted;
      try { localStorage.setItem(KEY, muted ? 'off' : 'on'); } catch (e) { /* ignorieren */ }
      if (master) master.gain.value = muted ? 0 : 0.55;
      if (!muted) { init(); FR.sfx.play('click'); }
      return muted;
    },
  };
  // Erste Berührung schaltet den Ton frei (Browser-Vorgabe)
  // (auch nach einem Anruf oder Bildschirmsperre, wenn das Handy den Ton angehalten hat)
  window.addEventListener('pointerdown', () => { if (!ctx || ctx.state !== 'running') init(); }, true);
  // Im Hintergrund ist das Spiel still
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else ctx.resume().catch(() => {}); });
}
