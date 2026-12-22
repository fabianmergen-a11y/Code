// Kampfbühne: Standbilder bewegen sich als Ganzes, Treffer und Leben im Gleichschritt
const { strong } = require('./lib');
// Bühne von außen lesbar machen: window.VIEW und window.BATTLE des laufenden Kampfs
const spy = (g) => g.p.evaluate(() => { const B = FR.battleStage; FR.battleStage = (...a) => (window.VIEW = B(...a), window.BATTLE = a[1], window.VIEW); });
const pets = (S) => { S.stage = 23; S.heroes[S.champ].lvl = 26; S.pets = [{ id: 1, species: 'glut', tier: 'S' }]; S.petSeq = 1; S.pet = 1; };

exports['Kampf: Standbilder stürmen vor, Leben sinkt erst beim Treffer'] = async ({ open, ok }) => {
  const g = await open(); await g.start(pets); await spy(g);
  await g.p.tap('[data-act=fight]'); await g.p.waitForSelector('#battle .ft');
  const r = await g.p.evaluate(async () => {
    const all = BATTLE.all(), ft = [...document.querySelectorAll('#battle .ft')], far = new Map(); let early = 0, late = 0, t0 = performance.now();
    while (performance.now() - t0 < 9000 && !BATTLE.done) {
      for (const n of ft) if (!n.classList.contains('dead')) far.set(n, Math.max(far.get(n) || 0, Math.abs(new DOMMatrix(getComputedStyle(n.querySelector('.mv')).transform).e)));
      for (const u of all) { const l = VIEW.life(u); if (l > u.hp + 0.5) early++; if (l < u.hp - 0.5) late++; }
      await new Promise((f) => setTimeout(f, 30));
    }
    return { n: all.length, ft: ft.length, img: ft.every((n) => n.querySelectorAll('.body img').length === 1 && n.querySelector('.body img').naturalWidth > 0), far: [...far.values()].sort((a, b) => b - a), early, late };
  });
  ok(r.ft === r.n && r.img, `${r.n} Kämpfer, jeder ein geladenes Bild`); ok(r.far[0] > 40, 'jemand stürmt zum Gegner: ' + Math.round(r.far[0]) + ' px');
  ok(r.early > 0 && r.late === 0, `Anzeige wartet auf den Treffer (${r.early}) und eilt nie voraus (${r.late})`);
};

exports['Kampf: läuft bei 4× ohne Überspringen bis zum Ergebnis'] = async ({ open, ok }) => {
  const g = await open(); await g.start(strong, 14); await spy(g); await g.p.tap('[data-act=fight]'); await g.p.waitForSelector('#battle'); await g.p.tap('[data-sp="4"]');
  await g.p.waitForSelector('.rbox', { timeout: 40000 });
  const r = await g.p.evaluate(() => ({ done: BATTLE.done, off: BATTLE.all().filter((u) => Math.abs(VIEW.life(u) - Math.max(0, u.hp)) > 1).length, foes: BATTLE.sides[1].every((u) => !u.alive) }));
  ok(r.done && r.foes, 'Kampf zu Ende gespielt'); ok(!r.off, 'am Ende stimmt jede Lebensleiste'); ok(/Sieg/i.test(await g.text('.rtitle')), 'Sieg'); await g.tap('#bclose'); ok(!(await g.has('#battle')), 'Kampf ist geschlossen');
};

exports['Kampf: läuft auch mit „weniger Bewegung“ bis zum Ergebnis'] = async ({ open, ok }) => {
  const g = await open(); await g.p.emulateMedia({ reducedMotion: 'reduce' });
  await g.start(pets); await g.p.tap('[data-act=fight]'); await g.p.waitForSelector('#battle'); await g.wait(2600);
  ok(await g.p.evaluate(() => [...document.querySelectorAll('.ft img')].every((i) => i.naturalWidth > 0 && getComputedStyle(i.closest('.body')).visibility === 'visible')), 'Bilder sichtbar');
  await g.tap('#bskip'); await g.p.waitForSelector('.rbox'); ok(true, 'Ergebnis');
};

exports['Kampf: jede Figur, jeder Look und jeder Boss hat ein Bild'] = async ({ open, ok }) => {
  const g = await open(); await g.start();
  const r = await g.p.evaluate(async () => {
    const src = [...FR.HEROES, ...FR.LEADERS].map((h) => `art/sprites/${h.id}.webp`), bad = [];
    for (const h of FR.HEROES) for (let i = 1; i <= 6; i++) if (FR.lookId(h.id, i) !== h.id) src.push(`art/sprites/${FR.lookId(h.id, i)}.webp`);
    for (const b of FR.BOSSES) src.push(`art/bosses/${b.nation}.webp`);
    await Promise.all(src.map(async (s) => { const i = new Image(); i.src = s; try { await i.decode(); } catch (e) { bad.push(s); } }));
    return { n: src.length, bad };
  });
  ok(r.n >= 145, r.n + ' Bilder geprüft'); ok(!r.bad.length, 'fehlt: ' + r.bad.slice(0, 5).join(', '));
};
