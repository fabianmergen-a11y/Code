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
      r.p.forEach((q, i) => { if (q && (q[0] + q[2] > at[0] || q[1] + q[3] > at[1] || q[4] + q[2] > im[0] || q[5] + q[3] > im[1])) out.push(`${id} Ausschnitt ${i} passt nicht`); });
    };
    await Promise.all([...ids.map((id) => check(id, FR.RIGS[id], `art/sprites/${id}.webp`)), ...FR.BOSSES.map((b) => check('boss_' + b.nation, FR.BOSSRIG[b.nation], `art/bosses/${b.nation}.webp`))]);
    return { out, n: ids.length };
  });
  ok(bad.n >= 140, bad.n + ' Figuren geprüft'); ok(!bad.out.length, bad.out.slice(0, 8).join(' | '));
};
