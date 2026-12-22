// Hilfen für die Browser-Tests
exports.game = async (browser, url, o = {}) => {
  const ctx = await browser.newContext({ viewport: { width: o.w || 390, height: o.h || 760 }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(), errs = [];
  p.setDefaultTimeout(12000); // ohne Grafikkarte rechnet der Prozessor die Kampfbilder, mehrere Seiten zugleich brauchen dann länger
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('response', (r) => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  // Meldungen verschwinden nach gut zwei Sekunden: mitschreiben, damit ein langsamer Rechner sie nicht verpasst
  await p.addInitScript(() => { window.TOASTS = []; new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((n) => { if (n.classList && n.classList.contains('toast')) window.TOASTS.push(n.textContent); }))).observe(document, { childList: true, subtree: true }); });
  const g = {
    p, ctx, errs, url,
    toasts: () => p.evaluate(() => window.TOASTS),
    // Spiel mit einem vorbereiteten Spielstand öffnen und das Titelbild antippen
    start: async (change, arg) => {
      await p.goto(url);
      await p.evaluate(([src, a, lang]) => {
        const S = FR.newState(); FR.tick(S); S.login.claimed = true;
        if (src) (0, eval)('(' + src + ')')(S, a);
        localStorage.setItem('fuenfReiche.v1', JSON.stringify(S));
        if (lang) localStorage.setItem('fuenfReiche.lang', lang);
      }, [change ? change.toString() : '', arg, o.lang]);
      await g.reload();
    },
    reload: async () => { await p.reload(); await p.tap('#title'); await p.waitForSelector('#title', { state: 'detached' }); },
    wait: (ms) => p.waitForTimeout(ms),
    tap: async (sel) => { await p.tap(sel); await p.waitForTimeout(120); },
    has: async (sel) => !!(await p.$(sel)),
    text: (sel) => p.$eval(sel, (e) => e.innerText.replace(/\s+/g, ' ').trim()).catch(() => ''),
    state: () => p.evaluate(() => JSON.parse(localStorage.getItem('fuenfReiche.v1'))),
    tab: async (t, sub) => { await g.tap(`#nav [data-tab=${t}]`); if (sub) await g.tap(`.seg [data-s=${sub}]`); },
    page: () => p.$eval('#nav [aria-current=page]', (e) => e.dataset.tab),
    toast: () => p.$$eval('.toast', (t) => (t.length ? t[t.length - 1].textContent : '')),
    close: async () => { await p.tap('#sheet .x'); await p.waitForSelector('#sheet', { state: 'detached' }); await p.waitForTimeout(230); },
    // Kampf starten, überspringen, Ergebnis abwarten
    fight: async (sel = '[data-act=fight]') => { await p.tap(sel); await p.waitForSelector('#battle'); await p.waitForTimeout(400); await p.tap('#bskip'); await p.waitForSelector('.rbox'); await p.waitForTimeout(350); },
    // Truhe oder Ei öffnen und das Aufdecken abwarten
    summon: async (sel) => { await p.tap(sel); await p.waitForSelector('#summon'); await p.waitForTimeout(150); await p.evaluate(() => document.querySelector('#summon').click()); await p.waitForSelector('#summon.shown .sm-tier'); await p.waitForTimeout(150); },
  };
  return g;
};
// starke Ausrüstung für spätere Stufen
exports.strong = (S, stage) => {
  S.stage = stage; S.gold = 1e6; S.kronen = 9000; S.hammers = 2000; S.heroes[S.champ].lvl = 80;
  for (const sl of FR.SLOTS) S.gear[sl.id] = { slot: sl.id, tier: 'E', lvl: 120, subs: { crit: 0.02 }, set: 'eisen' };
};
