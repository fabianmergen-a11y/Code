// Passt jede Seite auf jeden Bildschirm? Ist alles übersetzt?
const { strong } = require('./lib');
const PAGES = [['kampf'], ['held', 'champion'], ['held', 'helden'], ['held', 'begleiter'], ['festung'], ['truhen', 'helden'], ['truhen', 'eier'], ['truhen', 'shop'], ['gemeinschaft', 'ziel'], ['gemeinschaft', 'freunde'], ['gemeinschaft', 'neues'], ['gemeinschaft', 'buendnis'], ['arena']];
const rich = (S, stage) => { S.stage = stage; S.gold = 2.5e8; S.kronen = 123456; S.hammers = 60; S.chests.kampf = 5; S.champ = 'mathilda';
  for (const id of ['mathilda', 'hedda', 'samira']) S.heroes[id] = { lvl: 28, stars: 2, shards: 12 };
  FR.SLOTS.forEach((sl, i) => { S.gear[sl.id] = { slot: sl.id, tier: ['A', 'S', 'SS', 'B'][i % 4], lvl: 28, subs: { crit: 0.02 }, set: ['eisen', 'glut', 'eisen', 'sturm'][i % 4] }; }); };

for (const [w, h, lang] of [[360, 560], [360, 640, 'en'], [390, 760], [412, 915, 'en'], [1280, 900]]) {
  exports[`Bildschirm ${w}×${h}${lang ? ' ' + lang : ''}`] = async ({ open, ok }) => {
    const g = await open({ w, h, lang }); await g.start(rich, 84);
    for (const [t, s] of PAGES) {
      await g.tab(t, s); await g.wait(260); const n = t + (s ? '/' + s : '');
      const r = await g.p.evaluate(() => { const m = document.querySelector('#main'), a = document.querySelector('#app').getBoundingClientRect(), box = m.getBoundingClientRect();
        const cut = [...m.querySelectorAll('.btn, .orb, .seg button')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && !e.closest('.carousel, .filters') && (q.left < a.left - 1 || q.right > a.right + 1); }).map((e) => e.textContent.trim().slice(0, 20));
        const over = [...m.querySelectorAll('.btn')].filter((e) => e.scrollWidth > e.clientWidth + 2 && !e.matches('.fight')).map((e) => e.textContent.trim().slice(0, 24));
        const f = m.querySelector('.fight, .chest [data-act=open]'), q = f && f.getBoundingClientRect();
        return { wide: m.scrollWidth - m.clientWidth, cut, over, main: q ? q.bottom <= box.bottom + 1 : true }; });
      ok(r.wide <= 1, `${n}: ${r.wide} px zu breit`); ok(!r.cut.length, `${n}: abgeschnitten ${r.cut}`); ok(!r.over.length, `${n}: Text läuft aus dem Knopf: ${r.over}`); ok(r.main, `${n}: Hauptknopf ohne Scrollen erreichbar`);
    }
  };
}

for (const st of [4, 34, 84]) exports[`Englisch vollständig, Stufe ${st}`] = async ({ open, ok }) => {
  const g = await open({ lang: 'en' }); await g.start(rich, st);
  const rm = () => g.p.evaluate(() => document.querySelectorAll('#sheet,#summon').forEach((x) => x.parentNode.removeChild(x)));
  const peek = async (l) => { for (const s of l) if (await g.has(s + ':not([disabled])')) { await g.tap(s + ':not([disabled])'); await rm(); await g.wait(40); } };
  await g.tap('#power'); await g.tap('#sheet [data-act=picsheet]'); await rm();
  await peek(['#power', '[data-act=claimall]', '[data-act=quests]', '[data-act=ach]', '[data-act=pass]', '[data-act=event]', '[data-act=daily]', '[data-act=anvil]', '[data-act=settings]', '.gslot', '[data-act=trait]', '[data-act=unlockinfo]', '[data-act=lockinfo]', '.setline']);
  await g.fight(); await g.tap('#bclose'); await rm();
  for (const [t, s] of PAGES.slice(1)) { if (!(await g.has(`#nav [data-tab=${t}]`))) continue; await g.tab(t); if (s) { if (!(await g.has(`.seg [data-s=${s}]`))) continue; await g.tap(`.seg [data-s=${s}]`); } await peek(t === 'held' ? ['.champ', '.hcard'] : t === 'truhen' ? ['.chest [data-act=odds]', '.chest [data-act=nestinfo]', '.pack [data-act=buy]'] : []); }
  const miss = await g.p.evaluate(() => [...FR.I18N_MISS.keys()]); ok(!miss.length, 'ohne Übersetzung: ' + miss.join(' | '));
};

exports['Englisch vollständig: Willkommen zurück'] = async ({ open, ok }) => {
  for (const min of [12, 300, 1500]) {
    const g = await open({ lang: 'en' }); await g.start((S, m) => { S.stage = 36; S.hammers = 3; S.lastTick -= m * 6e4; S.hammerAt -= m * 6e4; S.freeChestAt = 0; S.buildings.mine.until = Date.now() - 3e5; S.buildings.mine.start = 1; S.anvil.until = Date.now() - 2e5; S.hatch = { species: 'nebel', tier: 'A', start: 1, until: Date.now() - 3e5 }; }, min);
    await g.p.waitForSelector('#sheet .qrow.away'); await g.wait(150); const miss = await g.p.evaluate(() => [...FR.I18N_MISS.keys()]); ok(!miss.length, min + ' Min, ohne Übersetzung: ' + miss.join(' | '));
  }
};

exports['Englisch vollständig: Freunde, Bündnis, Ausbau, Ei'] = async ({ open, ok }) => {
  const g = await open({ lang: 'en' }); await g.start(rich, 84); const go = async (l) => { for (const s of l) { await g.p.evaluate((x) => { const e = document.querySelector(x); if (e && !e.disabled) e.click(); }, s); await g.wait(90); } };
  await g.tab('gemeinschaft', 'freunde'); await go(['addfriend', 'addfriend', 'gsend', 'gsendall', 'gtakeall', 'borrow'].map((a) => `[data-act=${a}]`)); await g.tap('.seg [data-s=buendnis]'); await g.p.fill('#afname', '1234'); await g.p.fill('#aftag', '12'); await g.p.fill('#afmotto', '12');
  await go(['[data-act=found]', '[data-act=app][data-y="1"]', '[data-act=leave]', '[data-act=rank]', '[data-act=donate]', '.seg [data-s=neues]', '[data-act=share]']);
  await g.tab('festung'); await go(['.b-up', '[data-act=help]', '[data-act=speed]']); await g.tab('truhen', 'eier'); await g.tap('.chest [data-act=nest]:not([disabled])').catch(() => {}); await g.wait(1900); await go(['#summon']); await g.wait(500); await go(['#summon [data-act=tab]', '[data-act=eggsheet]', '[data-act=hatch]', '#nav [data-tab=kampf]', '[data-act=anvil]', '[data-act=anvilup]']); await g.wait(200);
  const miss = await g.p.evaluate(() => [...FR.I18N_MISS.keys()]); ok(!miss.length, 'ohne Übersetzung: ' + miss.join(' | ')); ok(!!(await g.state()).alliance, 'Bündnis gegründet'); ok((await g.state()).anvil.until > 0, 'Amboss im Ausbau');
};

exports['Fenster: bleibt beim Abholen stehen, Wischen und Escape schließen'] = async ({ open, ok }) => {
  const g = await open(); await g.start(strong, 85); await g.tap('[data-act=ach]'); await g.wait(350);
  await g.p.$eval('#sheet .sheet-in', (e) => { e.scrollTop = 120; }); const same = await g.p.evaluate(() => { window.__s = document.querySelector('#sheet'); return document.querySelectorAll('#sheet [data-act=achclaim]:not([disabled])').length; });
  ok(same > 0, 'es gibt Erfolge zum Abholen'); await g.p.evaluate(() => document.querySelector('#sheet [data-act=achclaim]:not([disabled])').click()); await g.wait(100);
  ok(await g.p.evaluate(() => window.__s === document.querySelector('#sheet') && Math.abs(document.querySelector('#sheet .sheet-in').scrollTop - 120) < 25), 'gleiches Fenster, gleicher Scrollstand');
  await g.p.keyboard.press('Escape'); await g.wait(300); ok(!(await g.has('#sheet')), 'Escape schließt');
  await g.tap('[data-act=settings]'); await g.wait(350);
  const cdp = await g.ctx.newCDPSession(g.p), at = await g.p.$eval('#sheet .sheet', (e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + 12 }; });
  const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: at.x, y }] });
  await touch('touchStart', at.y); for (let i = 1; i <= 8; i++) { await touch('touchMove', at.y + i * 28); await g.wait(16); } await touch('touchEnd'); await g.wait(400); ok(!(await g.has('#sheet')), 'nach unten wischen schließt');
};
