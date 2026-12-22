// Kampfbewegungen: Puppen mit Gelenken, Treffer und Leben im Gleichschritt, Rückfall auf einfache Bilder
const { strong } = require('./lib');
// Bühne von außen lesbar machen: window.VIEW und window.BATTLE des laufenden Kampfs
const spy = (g) => g.p.evaluate(() => { const B = FR.battleStage; FR.battleStage = (...a) => (window.VIEW = B(...a), window.BATTLE = a[1], window.VIEW); });
const pets = (S) => { S.stage = 23; S.heroes[S.champ].lvl = 26; S.pets = [{ id: 1, species: 'glut', tier: 'S' }]; S.petSeq = 1; S.pet = 1; };

exports['Kampf: alle Kämpfer sind bewegliche Puppen, Leben sinkt erst beim Treffer'] = async ({ open, ok }) => {
  const g = await open(); await g.start(pets); await spy(g);
  await g.p.tap('[data-act=fight]'); await g.p.waitForSelector('#battle');
  await g.p.waitForFunction(() => { const a = document.querySelectorAll('#battle .ft').length; return a > 2 && document.querySelectorAll('#battle .ft.gl').length === a; }, null, { timeout: 15000 });
  ok(await g.has('canvas.puppen'), 'Zeichenfläche liegt auf der Bühne');
  const r = await g.p.evaluate(async () => {
    const all = BATTLE.all(), moved = {}, clips = new Set(); let early = 0, late = 0, t0 = performance.now();
    while (performance.now() - t0 < 9000 && !BATTLE.done) {
      for (const u of all) {
        const s = VIEW.puppen.debug.get(u.key); if (!s) continue;
        if (s.clip) { clips.add(u.key); moved[u.key] = Math.max(moved[u.key] || 0, Math.abs(s.pose.mx)); }
        const l = VIEW.life(u); if (l > u.hp + 0.5) early++; if (l < u.hp - 0.5) late++;
      }
      await new Promise((f) => setTimeout(f, 30));
    }
    return { n: all.length, clips: clips.size, far: Math.max(...Object.values(moved)), early, late };
  });
  ok(r.clips >= r.n - 1, `Bewegungen bei ${r.clips} von ${r.n} Kämpfern`); ok(r.far > 15, 'jemand läuft zum Gegner: ' + Math.round(r.far));
  ok(r.early > 0 && r.late === 0, `Anzeige wartet auf den Treffer (${r.early}) und eilt nie voraus (${r.late})`);
};

exports['Kampf: läuft bei 4× ohne Überspringen bis zum Ergebnis'] = async ({ open, ok }) => {
  const g = await open(); await g.start(strong, 14); await spy(g); await g.p.tap('[data-act=fight]'); await g.p.waitForSelector('#battle'); await g.p.tap('[data-sp="4"]');
  await g.p.waitForSelector('.rbox', { timeout: 40000 });
  const r = await g.p.evaluate(() => ({ done: BATTLE.done, off: BATTLE.all().filter((u) => Math.abs(VIEW.life(u) - Math.max(0, u.hp)) > 1).length, foes: BATTLE.sides[1].every((u) => !u.alive) }));
  ok(r.done && r.foes, 'Kampf zu Ende gespielt'); ok(!r.off, 'am Ende stimmt jede Lebensleiste'); ok(/Sieg/i.test(await g.text('.rtitle')), 'Sieg'); await g.tap('#bclose'); ok(!(await g.has('canvas.puppen')), 'Zeichenfläche ist wieder weg');
};

exports['Kampf: ohne WebGL oder mit weniger Bewegung laufen die einfachen Bilder'] = async ({ open, ok }) => {
  for (const how of ['gl', 'ruhe']) {
    const g = await open();
    if (how === 'gl') await g.p.addInitScript(() => { const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : o.call(this, t, ...a); }; });
    else await g.p.emulateMedia({ reducedMotion: 'reduce' });
    await g.start(pets); await g.p.tap('[data-act=fight]'); await g.p.waitForSelector('#battle'); await g.wait(2600);
    ok(!(await g.has('.ft.gl')) && !(await g.has('canvas.puppen')), how + ': keine Puppen'); ok(await g.p.evaluate(() => [...document.querySelectorAll('.ft img')].every((i) => i.naturalWidth > 0 && getComputedStyle(i.closest('.body')).visibility === 'visible')), how + ': Bilder sichtbar');
    await g.tap('#bskip'); await g.p.waitForSelector('.rbox'); ok(true, how + ': Ergebnis');
  }
};

exports['Kampf: jede Figur, jeder Look und jeder Boss hat passende Gelenke und Ausschnitte'] = async ({ open, ok }) => {
  const g = await open(); await g.start();
  const bad = await g.p.evaluate(async () => {
    const out = [], size = {}, dim = (src) => (size[src] = size[src] || (async () => { const i = new Image(); i.src = src; await i.decode(); return [i.naturalWidth, i.naturalHeight]; })().catch(() => null));
    const ids = [...FR.HEROES.map((h) => h.id), ...FR.LEADERS.map((l) => l.id)];
    for (const h of FR.HEROES) for (let g = 1; g <= 6; g++) if (FR.lookId(h.id, g) !== h.id) ids.push(FR.lookId(h.id, g));
    const check = async (id, r, src) => {
      if (!r) { out.push(id + ' ohne Gelenke'); return; } if (!r.k) return;
      const im = await dim(src), u = im && im[1] / 100; if (!im) { out.push(id + ' ohne Bild'); return; }
      for (const n of ['L', 'R', 'A', 'B']) if (!r[n] || r[n].length !== 3 || r[n].some(([x, y]) => !(x > -12 && x < im[0] / u + 12 && y > -12 && y < 108))) out.push(`${id}.${n} außerhalb`);
      if (!r.f) return;
      const at = await dim(`art/rig/${r.f}.webp`); if (!at) { out.push(id + ' ohne Atlas'); return; }
      if (r.q && (!r.gy || !r.fp || !(r.q[1] || r.q[2]))) out.push(id + ' Beine unvollständig'); if (!r.q && r.k !== 'koloss') out.push(id + ' ohne eigene Beine');
      [...r.p, ...(r.q || [])].forEach((q, i) => { if (q && (q[0] + q[2] > at[0] || q[1] + q[3] > at[1] || q[4] + q[2] > im[0] || q[5] + q[3] > im[1])) out.push(`${id} Ausschnitt ${i} passt nicht`); });
    };
    await Promise.all([...ids.map((id) => check(id, FR.RIGS[id], `art/sprites/${id}.webp`)), ...FR.BOSSES.map((b) => check('boss_' + b.nation, FR.BOSSRIG[b.nation], `art/bosses/${b.nation}.webp`))]);
    return { out, n: ids.length };
  });
  ok(bad.n >= 140, bad.n + ' Figuren geprüft'); ok(!bad.out.length, bad.out.slice(0, 8).join(' | '));
};

exports['Kampf: Füße stehen fest, Beine bleiben gleich lang, Knie knicken nur nach vorn'] = async ({ open, ok }) => {
  const g = await open(); await g.start();
  const r = await g.p.evaluate(() => {
    const P = FR.PUPPE, C = P.clips, bad = {}, note = (n, id, v) => { if (!bad[n] || v > bad[n][1]) bad[n] = [id, +v.toFixed(2)]; }; let n = 0, frames = 0, steps = 0;
    for (const [id, rig] of Object.entries(FR.RIGS)) {
      if (!rig.q) continue; const r = P.prep(rig), M = []; n++;
      // hingehen und zuschlagen, am Platz noch einmal, zurück nach Hause
      let pl = P.stand(), t0 = 0; const dist = 34 + (n * 13) % 50, list = [['hin', dist], ['nochmal', dist], ['zurück', 0]];
      for (const [name, X] of list) {
        const st = P.lage(pl, t0); st.X = pl.X; st.Y = pl.Y; const clip = name === 'zurück' ? null : (r.k === 'stich' ? C.stich : C.hieb)(r, st, X, 4, ['hoch', 'unten', 'sprung'][n % 3]);
        pl = clip ? clip.weg(st, 1) : P.gang(st, 0, 0, 0.6); const end = clip ? clip.d / 1000 : 0.7, last = [null, null];
        steps += pl.L.length + pl.R.length;
        for (let t = 0; t < end; t += 1 / 120) {
          const p = P.zero(); if (clip) P.sample(clip.tr, t / end, p); P.lauf(pl, t, p); P.solve(r, p, M); frames++;
          M.F.forEach((f, i) => {
            const l1 = Math.hypot(f.K[0] - f.H[0], f.K[1] - f.H[1]), l2 = Math.hypot(f.x - f.K[0], f.y - f.K[1]); if (!(r.robe > 0.3)) { note('Oberschenkel', id, Math.abs(l1 - r.bein[i].T)); note('Unterschenkel', id, Math.abs(l2 - r.bein[i].S)); }
            const k = (f.y - f.H[1]) ? (f.K[1] - f.H[1]) / (f.y - f.H[1]) : 0; note('Knie nach hinten', id, f.H[0] + (f.x - f.H[0]) * k - f.K[0]);
            // Wo der Fuß den Boden berührt: Ballen bei gehobener Ferse, sonst Ferse
            const a = f.g * Math.PI / 180, bx = f.g > 0 ? 5.2 : -2.4, h = r.bein[i].hs, X2 = p.mx + f.x + bx * Math.cos(a) - h * Math.sin(a), Y2 = p.my + f.y + bx * Math.sin(a) + h * Math.cos(a), S = i ? pl.R : pl.L, luft = S.some((q) => t > q[0] - 0.012 && t < q[1] + 0.012) || p.mz < -0.3, art = f.g > 0;
            if (luft) last[i] = null; else { if (last[i] && last[i][2] === art) { note('Fuß rutscht', id, Math.abs(X2 - last[i][0])); note('Fuß hebt ab', id, Math.abs(Y2 - last[i][1])); } last[i] = [X2, Y2, art]; }
          });
        }
        t0 = end;
      }
    }
    return { n, frames, steps, bad };
  });
  ok(r.n >= 140 && r.steps > r.n * 4, `${r.n} Figuren, ${r.steps} Schritte, ${r.frames} Augenblicke`);
  const lim = { Oberschenkel: 0.1, Unterschenkel: 0.1, 'Knie nach hinten': 0.1, 'Fuß rutscht': 0.8, 'Fuß hebt ab': 0.8 };
  for (const k in lim) ok(r.bad[k] && r.bad[k][1] <= lim[k], `${k}: höchstens ${r.bad[k][1]} (${r.bad[k][0]})`);
};
