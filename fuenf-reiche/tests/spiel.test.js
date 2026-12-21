const { strong } = require('./lib');

exports['Neuer Spieler: schmieden, anlegen, kämpfen'] = async ({ open, ok }) => {
  const g = await open(); await g.start();
  for (let i = 0; i < 4; i++) { await g.tap('[data-act=forge]'); await g.p.waitForSelector('#sheet [data-act=equip]'); await g.tap('#sheet [data-act=equip]'); await g.wait(250); }
  ok(await g.p.$$eval('.gslot.has', (x) => x.length) >= 1, 'Ausrüstung sitzt in den Plätzen');
  const h = (await g.state()).hammers;
  await g.fight();
  ok(/Sieg/.test(await g.text('.rbox')), 'erster Kampf gewonnen: ' + await g.text('.rbox'));
  await g.tap('#bclose'); await g.wait(200);
  const s = await g.state();
  ok(s.stage === 2, 'Stufe 2 erreicht'); ok(s.hammers === h + 30, `30 Hämmer für den Sieg (${h} → ${s.hammers})`);
  ok(/Stufe 2/i.test(await g.text('.scene-top h2')), 'Anzeige springt auf Stufe 2');
};

// Der Fehler vom Saison-Pass: „Zu: …“ führte auf eine leere Seite, die Anzeige blieb stehen
for (const [st, name, want] of [[5, 'Saison-Pass', 'sheet'], [10, 'Wochen-Ereignis', 'sheet'], [15, 'Boss des Tages', 'sheet'], [30, 'Stall', 'held']]) {
  exports[`Freischaltung nach Stufe ${st}: Knopf „Zu: …“`] = async ({ open, ok, note }) => {
    const g = await open(); await g.start(strong, st);
    await g.fight();
    const btn = await g.text('#bnext'); note(btn);
    ok(/^Zu: /i.test(btn), 'Knopf „Zu: …“ erscheint, war: ' + btn);
    await g.tap('#bnext'); await g.wait(500);
    if (want === 'sheet') ok(await g.has('#sheet h2'), name + ' öffnet sich');
    else ok(await g.page() === 'held' && await g.has('.seg [data-s=begleiter][aria-selected=true]'), 'landet bei den Begleitern');
    if (want === 'sheet') await g.close();
    await g.tab('kampf');
    ok(new RegExp('Stufe ' + (st + 1), 'i').test(await g.text('.scene-top h2')), 'Kampfseite zeigt Stufe ' + (st + 1));
    await g.fight(); await g.tap('#bclose'); await g.wait(200);
    ok(new RegExp('Stufe ' + (st + 2), 'i').test(await g.text('.scene-top h2')), 'und zählt weiter auf ' + (st + 2));
  };
}

exports['Gesperrte Kugel kündigt die nächste Freischaltung an'] = async ({ open, ok }) => {
  const g = await open(); await g.start((S) => { S.stage = 4; });
  ok(await g.has('.orb.locked[data-id=pass]'), 'Pass ist als gesperrt zu sehen');
  await g.tap('.orb.locked'); ok(/Stufe 5/.test(await g.text('#sheet')), 'Tippen erklärt, ab wann'); await g.close();
  const h = await open(); await h.start((S) => { S.stage = 6; });
  ok(await h.has('.orb[data-act=pass]'), 'nach Stufe 5 ist der Pass offen'); ok(await h.has('.orb.locked[data-id=ereignis]'), 'nächstes Ziel ist das Ereignis');
};

exports['Auto-Kampf: weiter, Stopp, Ende bei Niederlage'] = async ({ open, ok }) => {
  const g = await open(); await g.start((S) => { S.heroes[S.champ].lvl = 20; });
  await g.tap('[data-act=autofight]'); await g.p.waitForSelector('#battle'); await g.wait(400); await g.tap('#bskip');
  await g.p.waitForSelector('#bstop'); await g.tap('#bstop'); await g.wait(2200);
  ok(await g.has('.rbox'), 'nach Stopp bleibt das Ergebnis stehen'); await g.tap('#bclose');
  const h = await open(); await h.start((S) => { S.stage = 60; });
  await h.tap('[data-act=autofight]'); await h.p.waitForSelector('#battle'); await h.wait(400); await h.tap('#bskip'); await h.p.waitForSelector('.rbox'); await h.wait(300);
  ok(/Niederlage/i.test(await h.text('.rtitle')), 'verloren'); await h.tap('#bclose'); await h.wait(300);
  ok(/aus/i.test(await h.text('.autofight')), 'Auto-Kampf ist danach aus');
};

exports['Truhen: wischen, öffnen, Garantie, Chancen'] = async ({ open, ok }) => {
  const g = await open(); await g.start((S) => { S.stage = 12; S.gold = 1e7; S.kronen = 90000; S.chests.kampf = 2; });
  await g.tab('truhen');
  const n = await g.p.$$eval('.carousel .chest', (x) => x.length); ok(n === 6, '6 Truhen, waren ' + n);
  await g.p.evaluate(() => { const c = document.querySelector('.carousel'); c.scrollTo({ left: c.clientWidth * 3, behavior: 'instant' }); }); await g.wait(400);
  ok(await g.has('.cpick button:nth-child(4)[aria-selected=true]'), 'Wischen wählt die vierte Truhe');
  for (const c of ['kampf', 'gold', 'gSS', 'elite']) {
    const b = await g.state(); await g.tap(`.cpick [data-c=${c}]`); await g.wait(600);
    await g.summon(`.chest [data-act=open][data-c=${c}]`); ok(!!(await g.text('.sm-tier')), c + ' deckt einen Helden auf');
    await g.tap('#summon [data-act=closesummon]'); const s = await g.state();
    ok(c === 'kampf' ? s.chests.kampf === b.chests.kampf - 1 : c === 'gold' ? s.gold < b.gold : s.kronen < b.kronen, c + ' wurde bezahlt');
    ok(await g.has(`.cpick [data-c=${c}][aria-selected=true]`), 'danach steht das Karussell noch auf ' + c);
  }
  await g.tap('.chest[data-key=elite] [data-act=odds]'); ok(await g.p.$$eval('.oddheroes > div', (x) => x.length) > 5, 'Chancen je Held'); await g.close();
};

exports['Shop: Goldsack, Hämmer, Testkauf'] = async ({ open, ok }) => {
  const g = await open(); await g.start((S) => { S.stage = 12; S.kronen = 3000; });
  await g.tap('#pkron'); ok(await g.page() === 'truhen' && await g.has('.packs'), 'Tippen auf Kronen öffnet den Shop');
  let a = await g.state(); await g.tap('[data-act=goldsack]'); let b = await g.state(); ok(b.gold > a.gold && b.kronen < a.kronen, 'Goldsack');
  a = b; await g.tap('[data-act=buyhammer][data-o=h1]'); b = await g.state(); ok(b.hammers > a.hammers, 'Hämmer');
  a = b; await g.tap('.pack [data-act=buy]'); await g.tap('#sheet [data-act=confirmbuy]'); await g.wait(300); b = await g.state(); ok(b.kronen > a.kronen && b.spentReal > 0, 'Kronenpaket (simuliert)');
};

exports['Eier und Begleiter: öffnen, brüten, verkaufen, verschmelzen'] = async ({ open, ok }) => {
  const g = await open(); await g.start((S) => { S.stage = 45; S.kronen = 9000; S.gold = 1e7; S.chests.ei = 3; S.pets = [1, 2, 3].map((i) => ({ id: i, species: 'frost', tier: 'A' })); S.petSeq = 3; S.pet = 1; });
  await g.tab('truhen', 'eier'); await g.summon('.chest [data-act=nest][data-n=ei]'); await g.tap('#summon [data-act=tab]'); await g.wait(200);
  ok(await g.page() === 'held' && await g.has('.seg [data-s=begleiter][aria-selected=true]'), '„Zum Stall“ führt zu den Begleitern'); ok(!(await g.has('#summon')), 'Überlagerung ist weg');
  ok((await g.state()).eggs.length === 1, 'Ei liegt im Stall');
  await g.tab('held', 'begleiter'); await g.tap('.egg[data-i="0"]'); await g.tap('#sheet [data-act=hatch]'); await g.wait(250); await g.tap('[data-act=hatchspeed]'); await g.wait(300);
  let s = await g.state(); ok(s.pets.length === 4 && s.eggs.length === 0, 'geschlüpft: ' + s.pets.length + ' Tiere');
  await g.p.evaluate(() => document.querySelectorAll('#sheet').forEach((x) => x.parentNode.removeChild(x)));
  await g.tap('.petbtn[data-id="2"]'); await g.tap('#sheet [data-act=fuse]'); await g.wait(300); s = await g.state();
  ok(s.pets.some((x) => x.species === 'frost' && x.tier === 'S'), 'drei gleiche werden zum nächsthöheren');
};

exports['Held: verbessern, Champion wechseln, Umschmieden'] = async ({ open, ok }) => {
  const g = await open(); await g.start((S) => { S.gold = 1e6; S.stage = 25; S.hammers = 5000; S.kronen = 500; S.heroes.hedda = { lvl: 1, stars: 1, shards: 0 }; S.gear.waffe = { slot: 'waffe', tier: 'E', lvl: 20, subs: { crit: 0.145, dr: 0.071 }, set: 'glut' }; });
  await g.tab('held'); const a = await g.state(); await g.tap('.lvldock [data-act=lvl]'); let s = await g.state();
  ok(s.heroes[s.champ].lvl === a.heroes[a.champ].lvl + 1 && s.gold < a.gold, 'eine Stufe gegen Gold'); ok(await g.has('#ppop'), 'Kampfkraft-Anzeige erscheint');
  await g.tap('.seg [data-s=helden]'); await g.tap('.hcard[data-id=hedda]'); await g.tap('#sheet [data-act=champ]'); await g.wait(300); s = await g.state(); ok(s.champ === 'hedda', 'Champion gewechselt');
  await g.p.evaluate(() => document.querySelectorAll('#sheet').forEach((x) => x.parentNode.removeChild(x)));
  await g.tab('kampf'); await g.tap('.gslot[data-s=waffe]'); await g.tap('#sheet [data-act=reroll]'); await g.tap('#sheet [data-act=rrlock][data-i="0"]'); await g.tap('#sheet [data-act=rrgo]'); await g.wait(200); await g.tap('#sheet [data-act=rrok]'); await g.wait(200);
  s = await g.state(); ok(s.hammers < 5000 && s.gear.waffe.rolls, 'umgeschmiedet');
};

exports['Festung: ausbauen, einsammeln'] = async ({ open, ok }) => {
  const g = await open(); await g.start((S) => { S.stage = 25; S.gold = 1e5; S.mineStored = 1000; });
  await g.tab('festung'); const a = await g.state(); await g.tap('[data-act=collect]'); let s = await g.state(); ok(s.gold > a.gold && s.mineStored < 5, 'Mine geleert'); ok(await g.has('#flys i'), 'Münzen fliegen');
  await g.tap('.b-up'); s = await g.state(); ok(Object.values(s.buildings).some((b) => b.until), 'Ausbau läuft'); ok(await g.has('.b-busy'), 'Fortschritt sichtbar');
};

exports['Arena: Wertung, Verteidigung, Kampf'] = async ({ open, ok }) => {
  const g = await open(); await g.start(strong, 55); await g.tab('arena');
  ok(await g.p.$$eval('.opp', (x) => x.length) === 3, '3 Gegner'); ok(await g.p.$$eval('.list .lrow .av', (x) => x.length) >= 10, 'Arena-Wertung mit Profilbildern');
  const a = await g.state(); await g.fight('[data-act=arena][data-i="0"]'); await g.tap('#bclose'); await g.wait(200); const s = await g.state(); ok(s.arena.tickets === a.arena.tickets - 1, 'ein Kampf verbraucht'); ok(!!s.arena.defense, 'Verteidigung gespeichert');
};

exports['Boss des Tages: angreifen, teilen, Belohnung am nächsten Tag'] = async ({ open, ok }) => {
  const g = await open(); await g.start(strong, 61); await g.tap('[data-act=daily]'); await g.fight('#sheet [data-act=dailyfight]');
  ok(/Schaden/i.test(await g.text('.rbox')), 'Schaden gezählt'); await g.tap('#bshare'); ok(!!(await g.toast()), 'geteilt'); await g.tap('#bclose'); await g.wait(300);
  await g.p.evaluate(() => document.querySelectorAll('#sheet').forEach((x) => x.parentNode.removeChild(x)));
  await g.tap('[data-act=settings]'); await g.tap('#sheet [data-act=skip][data-h="24"]'); await g.close(); await g.p.waitForSelector('#sheet .qrow.away'); await g.wait(300); await g.close(); await g.p.waitForSelector('#sheet [data-act=login]'); await g.wait(300); await g.close();
  await g.tab('kampf'); await g.tap('[data-act=daily]'); const a = await g.state(); await g.tap('#sheet [data-act=dailyclaim]'); const s = await g.state(); ok(JSON.stringify(a.kronen) !== JSON.stringify(s.kronen) || s.hammers !== a.hammers, 'Belohnung abgeholt');
};

exports['Pass, Ereignis, Erfolge, Sets'] = async ({ open, ok }) => {
  const g = await open(); await g.start((S) => { S.stage = 61; S.kronen = 500; for (const sl of ['waffe', 'helm', 'ruestung', 'ring']) S.gear[sl] = { slot: sl, tier: 'S', lvl: 50, subs: { crit: 0.04 }, set: 'glut' };
    S.pass = { season: FR.seasonId(Date.now()), xp: 2500, day: 0, dayXp: 0, free: {}, prem: {}, premium: false }; S.event = { week: FR.weekId(Date.now()), p: { siege: 40, schmied: 120 }, c: {}, bonus: false }; });
  ok(await g.text('.orb[data-act=event] .badge') === '!', 'Ereignis-Kugel zeigt „!“'); ok(+(await g.text('.orb[data-act=pass] .badge')) > 0, 'Pass-Kugel zählt Belohnungen');
  await g.tap('.setline'); ok(/Glut/.test(await g.text('#sheet')), 'Set-Übersicht'); await g.close();
  await g.tap('[data-act=pass]'); await g.tap('#sheet [data-act=passclaim]'); await g.tap('#sheet [data-act=buy][data-p=pass]'); await g.tap('#sheet [data-act=confirmbuy]'); await g.wait(300);
  ok((await g.state()).pass.premium === true, 'Königs-Pass (simuliert)'); await g.close();
  await g.tap('[data-act=event]'); await g.tap('#sheet [data-act=evclaim]:not([disabled])'); ok(Object.keys((await g.state()).event.c).length === 1, 'Ereignis-Belohnung'); await g.close();
  const a = await g.state(); await g.tap('[data-act=ach]'); await g.tap('#sheet [data-act=achclaim]:not([disabled])'); ok((await g.state()).kronen > a.kronen, 'Erfolg abgeholt'); await g.close();
};

exports['Gemeinschaft: Freunde, Neuigkeiten, Bündnis, Leihen'] = async ({ open, ok }) => {
  const g = await open(); await g.start(strong, 85); await g.tab('gemeinschaft', 'freunde');
  for (let i = 0; i < 3; i++) await g.tap('[data-act=addfriend]');
  await g.tap('[data-act=gsendall]'); await g.tap('[data-act=borrow]:not([disabled])'); let s = await g.state(); ok(s.comm.friends.length === 3 && s.comm.friends.every((f) => f.sent), '3 Freunde beschenkt'); ok(!!s.comm.borrow, 'Champion geliehen');
  await g.tap('.seg [data-s=neues]'); await g.tap('.like'); ok((await g.state()).comm.liked.length === 1, 'Herz vergeben');
  await g.tap('.seg [data-s=buendnis]'); await g.p.fill('#afname', 'Die Testritter'); await g.p.fill('#aftag', 'tr'); await g.p.fill('#afmotto', 'Zusammen stark'); await g.tap('[data-act=found]'); await g.wait(200);
  s = await g.state(); ok(s.alliance && s.alliance.own, 'Bündnis gegründet'); await g.p.fill('#chatin', 'Hallo zusammen!'); await g.tap('[data-act=chat]'); ok(/Hallo zusammen!/.test(await g.text('.chat')), 'Chat');
  await g.tab('kampf'); await g.p.tap('[data-act=fight]'); await g.p.waitForSelector('.pt'); ok(await g.p.$$eval('.pt', (x) => x.length) >= 2, 'der geliehene Champion kämpft mit'); await g.wait(400); await g.tap('#bskip'); await g.p.waitForSelector('.rbox');
};

exports['Täglich: Login-Serie, Aufgaben, Tag 7'] = async ({ open, ok }) => {
  const g = await open(); await g.start((S) => { S.login.claimed = false; S.login.streak = 7; S.quests = { ...S.quests }; }); await g.p.waitForSelector('#sheet [data-act=login]'); await g.wait(300);
  await g.tap('#sheet [data-act=login]'); await g.p.waitForSelector('#summon'); await g.p.waitForSelector('#summon.shown .sm-tier'); ok(/SS/.test(await g.text('.sm-tier')), 'Tag 7 bringt einen SS-Helden'); await g.wait(200); await g.tap('#summon [data-act=closesummon]'); ok((await g.state()).login.claimed, 'abgeholt');
};

exports['Ein Ei im Stall erinnert einmal am Tag am Held-Reiter'] = async ({ open, ok }) => {
  const g = await open(); await g.start((S) => { S.stage = 35; S.eggs = [{ species: 'frost', tier: 'A' }]; });
  await g.p.evaluate(() => { const S = JSON.parse(localStorage.getItem('fuenfReiche.v1')); S.seen.tabs = ['kampf', 'held', 'festung', 'truhen', 'gemeinschaft']; S.seen.day = {}; localStorage.setItem('fuenfReiche.v1', JSON.stringify(S)); }); await g.reload();
  ok(await g.text('#nav [data-tab=held] .badge') === '!', 'Hinweis da'); await g.tab('held'); await g.tab('kampf'); ok(!(await g.has('#nav [data-tab=held] .badge')), 'nach dem Ansehen weg');
};

exports['Alter Spielstand (Team aus 5 Helden) wird übernommen'] = async ({ open, ok }) => {
  const g = await open(); await g.start(); await g.p.evaluate((s) => localStorage.setItem('fuenfReiche.v1', s), require('fs').readFileSync(require('path').join(__dirname, 'alter-spielstand.json'), 'utf8')); await g.reload(); await g.wait(1200);
  await g.p.evaluate(() => document.querySelectorAll('#sheet').forEach((x) => x.parentNode.removeChild(x))); await g.tab('held'); const s = await g.state(); ok(s.champ && !('team' in s) && s.anvil, 'ein Champion, kein Team, Amboss da');
};
