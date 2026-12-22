// Speichern: nichts geht verloren, auch wenn das Spiel hart beendet wird, doppelt offen ist oder der Browser nicht speichert
const { strong } = require('./lib');
const KEY = 'fuenfReiche.v1';
const read = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const boot = async (ctx, url) => { const p = await ctx.newPage(); await p.goto(url); await p.tap('#title'); await p.waitForSelector('#title', { state: 'detached' }); return p; };
// das, was ein Spieler als Fortschritt merkt
const core = (S) => JSON.stringify([S.stage, S.gold, S.kronen, S.heroes, S.gear, S.chests, S.pending, S.stats, S.quests, S.buildings, S.champ, S.hammers]);

exports['Speichern: Browser hart beendet, danach ist alles da'] = async ({ open, ok }) => {
  const g = await open(); await g.start((S) => { S.stage = 36; S.gold = 1e7; S.kronen = 9000; S.hammers = 30; S.chests.kampf = 3; S.hammerAt = S.lastTick; }); const url = g.p.url(); let p = g.p;
  const steps = [
    ['schmieden', async () => { await p.tap('[data-act=forge]'); await p.waitForTimeout(500); }],
    ['Teil anlegen oder verkaufen', async () => { await p.tap('[data-act=forge]'); await p.waitForTimeout(500); await p.evaluate(() => (document.querySelector('#sheet [data-act=equip]') || document.querySelector('#sheet [data-act=sell]')).click()); }],
    ['Champion verbessern', async () => { await p.tap('#nav [data-tab=held]'); await p.waitForTimeout(150); await p.evaluate(() => document.querySelector('[data-act=lvl]').click()); }],
    ['Truhe öffnen', async () => { await p.tap('#nav [data-tab=truhen]'); await p.waitForTimeout(150); await p.evaluate(() => document.querySelector('.chest [data-act=open]:not([disabled])').click()); }],
    ['Festung ausbauen', async () => { await p.tap('#nav [data-tab=festung]'); await p.waitForTimeout(150); await p.evaluate(() => document.querySelector('.b-up:not([disabled])').click()); }],
  ];
  for (const [name, go] of steps) {
    const before = core(await read(p)); await go(); const live = await read(p); ok(core(live) !== before, name + ': Änderung gespeichert');
    await p.close({ runBeforeUnload: false }); p = await boot(g.ctx, url); const now = await read(p);
    ok(now.stage === live.stage && JSON.stringify([now.heroes, now.gear, now.chests, now.pending, now.stats, now.kronen]) === JSON.stringify([live.heroes, live.gear, live.chests, live.pending, live.stats, live.kronen]), name + ': nach dem Abbruch noch da');
  }
};

exports['Speichern: Sieg zählt sofort, Abbruch mitten im Kampf kostet nur diesen Kampf'] = async ({ open, ok }) => {
  const g = await open(); await g.start(strong, 33); const url = g.p.url(); await g.p.tap('[data-act=fight]'); await g.wait(500); await g.p.close({ runBeforeUnload: false });
  let p = await boot(g.ctx, url); ok((await read(p)).stage === 33, 'Stufe unverändert'); await p.tap('[data-act=fight]'); await p.waitForTimeout(500); await p.tap('#bskip'); await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).stage === 34, KEY); await p.close({ runBeforeUnload: false });
  p = await boot(g.ctx, url); ok((await read(p)).stage === 34, 'Sieg gespeichert, noch bevor das Ergebnis weggetippt ist'); ok(/34/.test(await p.innerText('.scene-top h2')), 'Stufe 34 auf der Kampfseite');
};

exports['Speichern: Spiel doppelt offen überschreibt keinen Fortschritt'] = async ({ open, ok }) => {
  const g = await open(); await g.start(strong, 33); const a = g.p, b = await boot(g.ctx, a.url());
  await b.tap('[data-act=fight]'); await b.waitForTimeout(400); await b.tap('#bskip'); await b.waitForSelector('.rbox'); await b.waitForTimeout(400); await b.tap('#bclose'); await b.waitForTimeout(2500);
  ok((await read(b)).stage === 34, 'Sieg bleibt gespeichert, obwohl das Spiel woanders offen ist'); await a.waitForTimeout(1200); ok(/34/.test(await a.innerText('.scene-top h2')), 'das andere Fenster zieht nach'); await a.tap('#nav [data-tab=held]'); await a.waitForTimeout(300); ok((await read(a)).stage === 34, 'Antippen im anderen Fenster setzt nicht zurück');
};

exports['Speichern: gesperrter Speicher wird gemeldet, das Spiel läuft trotzdem'] = async ({ open, ok }) => {
  const g = await open(); await g.p.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException('voll', 'QuotaExceededError'); }; });
  const base = await g.p.evaluate(() => location.href).catch(() => ''); const url = base.startsWith('http') ? base : g.url; await g.p.goto(url); ok(/speichert den Fortschritt nicht/.test(await g.p.innerText('.t-foot')), 'Hinweis auf dem Titelbild');
  await g.p.tap('#title'); await g.p.waitForSelector('#title', { state: 'detached' }); await g.wait(300); ok((await g.toasts()).some((t) => /speichert den Fortschritt nicht/.test(t)), 'Hinweis im Spiel'); await g.p.waitForSelector('#sheet [data-act=login]'); await g.p.tap('#sheet [data-act=login]'); await g.wait(300); await g.p.evaluate(() => document.querySelector('#sheet [data-act=close]').click()); await g.wait(400); await g.p.tap('[data-act=fight]'); await g.wait(500); ok(!!(await g.p.$('#bskip')), 'Spiel läuft weiter');
};

exports['Speichern: derselbe Kampf in zwei Fenstern zählt nur einmal'] = async ({ open, ok }) => {
  const g = await open(); await g.start(strong, 33); const a = g.p, b = await boot(g.ctx, a.url());
  await a.tap('[data-act=fight]'); await a.waitForTimeout(300); await b.tap('[data-act=fight]'); await b.waitForTimeout(300);
  await a.tap('#bskip'); await a.waitForSelector('.rbox'); ok((await read(a)).stage === 34, 'erster Sieg zählt'); const gold = (await read(a)).gold;
  await b.tap('#bskip'); await b.waitForSelector('.rbox'); ok(/Schon gewertet/.test(await b.innerText('.rbox')), 'zweites Fenster sagt Bescheid'); const S = await read(b); ok(S.stage === 34, 'keine Stufe übersprungen'); ok(S.gold < gold * 1.01, 'keine doppelte Belohnung');
};

exports['Speichern: ein älterer Stand aus einem zweiten Fenster verdrängt den neueren nicht'] = async ({ open, ok }) => {
  const g = await open(); await g.start(strong, 33); const a = g.p, b = await boot(g.ctx, a.url());
  const old = await b.evaluate((k) => localStorage.getItem(k), KEY);
  await a.tap('[data-act=fight]'); await a.waitForTimeout(300); await a.tap('#bskip'); await a.waitForSelector('.rbox'); ok((await read(a)).stage === 34, 'Sieg gespeichert');
  await b.evaluate(([k, v]) => { localStorage.setItem(k, v); localStorage.setItem(k + '.von', 'anderes'); }, [KEY, old]); // ausgelastetes Fenster speichert verspätet
  ok(await a.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).stage === 34, KEY).then(() => true, () => false), 'neuer Stand ist wieder da');
  await a.waitForTimeout(1500); ok((await read(b)).stage === 34, 'auch das zweite Fenster hat ihn');
};
