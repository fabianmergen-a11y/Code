// Rangliste, Profilbild, Rahmen, Willkommen zurück, Alles abholen, Anführer-Auftritt, Musik
const { strong } = require('./lib');
const full = (S) => { S.stage = 62; S.pass = { season: FR.seasonId(Date.now()), xp: 9000, day: 0, dayXp: 0, free: {}, prem: {}, premium: true };
  S.event = { week: FR.weekId(Date.now()), p: { siege: 40, schmied: 300, truhen: 10, reich: 20 }, c: {}, bonus: false }; S.stats = { win: 600 }; FR.activeQuests(S).forEach((q) => (S.quests[q.id] = q.goal)); };

exports['Rangliste: alle Spieler nach Kampfkraft, Aufstieg, Rahmen'] = async ({ open, ok }) => {
  const g = await open(); await g.start((S) => { S.gold = 1e6; S.hammers = 50; S.heroes.wendel.lvl = 5; });
  const read = () => g.p.evaluate(() => { const S = JSON.parse(localStorage.getItem('fuenfReiche.v1')), b = FR.RankServer.board(S, 'power'); return { me: b.me, total: b.total, pw: Math.round(FR.teamPower(S)), sorted: b.rows.every((x, i) => !i || b.rows[i - 1].v >= x.v), names: new Set(b.rows.map((x) => x.name)).size }; });
  const a = await read(); ok(a.total === 100 && a.names === 100, `100 Spieler mit eigenem Namen (${a.total}/${a.names})`); ok(a.sorted, 'nach Kampfkraft geordnet'); ok(a.me.v === a.pw, 'es zählt die aktuelle Kampfkraft'); ok(!(await g.has('#myav .fr')), 'unten kein Rahmen');
  await g.tap('#power'); await g.wait(300); ok(await g.p.$$eval('#sheet .pod', (x) => x.length) === 3 && await g.p.$$eval('#sheet .ranks .lrow', (x) => x.length) === 97, 'Siegertreppe und alle übrigen Spieler'); ok(await g.p.$$eval('#sheet .pod .fr', (x) => x.map((e) => e.getAttribute('src').slice(-5, -4)).join('')) === '213', 'Gold, Silber und Bronze an den ersten drei');
  ok((await g.text('#sheet .mycard')).includes(String(a.me.rank)), 'eigener Platz'); await g.close();
  await g.tap('[data-act=hero]'); await g.tap('#sheet [data-act=lvlmax]'); await g.wait(200); const b = await read(); ok(b.pw > a.pw && b.me.rank < a.me.rank, `stärker geworden, von Platz ${a.me.rank} auf ${b.me.rank} gestiegen`); ok(+(await g.text('#myav em')) === b.me.rank, 'Kopfzeile zeigt den neuen Platz sofort');
  const h = await open(); await h.start(strong, 85); await h.wait(200); ok(await h.has('#myav .av.r1 .fr'), 'Platz 1 trägt den goldenen Rahmen'); ok(/Goldener Rahmen/.test(await h.toast()), 'Meldung beim Aufstieg'); ok((await h.state()).prof.top === 1, 'Meldung kommt nur einmal');
  await h.tab('gemeinschaft', 'neues'); ok(await h.p.$$eval('.post .av', (x) => x.length) > 3, 'Profilbilder in den Neuigkeiten');
};

exports['Profilbild: Champion oder Begleiter wählen'] = async ({ open, ok }) => {
  const g = await open(); await g.start((S) => { S.stage = 40; S.heroes.hedda = { lvl: 1, stars: 1, shards: 0 }; S.pets = [{ id: 1, species: 'frost', tier: 'S' }]; S.pet = 1; });
  const src = () => g.p.$eval('#myav .av > i > img', (e) => e.getAttribute('src'));
  ok(/wendel/.test(await src()), 'anfangs der Champion'); await g.tap('#power'); await g.tap('#sheet [data-act=picsheet]'); ok(!(await g.has('#sheet [data-p="hero:mathilda"]')), 'nur eigene Helden');
  await g.tap('#sheet [data-p="hero:hedda"]'); ok(/hedda/.test(await src()) && (await g.state()).prof.pic.id === 'hedda', 'Champion gewählt'); await g.tap('#sheet [data-p="pet:frost:S"]'); ok(/pet_frost_3/.test(await src()), 'Begleiter gewählt');
  await g.reload(); ok(/pet_frost_3/.test(await src()), 'bleibt gespeichert'); await g.tap('#power'); ok(/pet_frost_3/.test(await g.p.$eval('#sheet .ranks .lrow.me .av > i > img', (e) => e.getAttribute('src'))), 'auch in der Rangliste');
  await g.tap('#sheet [data-act=picsheet]'); await g.tap('#sheet [data-p=auto]'); ok(/wendel/.test(await src()), 'automatisch wieder der Champion');
};

exports['Willkommen zurück: Goldmine, Hämmer, Truhe, dann Login-Serie'] = async ({ open, ok }) => {
  const g = await open(); await g.start((S) => { S.stage = 36; S.hammers = 3; S.login.claimed = false; const ms = 9 * 36e5; S.lastTick -= ms; S.hammerAt -= ms; S.freeChestAt = 0; });
  await g.p.waitForSelector('#sheet .qrow.away'); await g.wait(300); const t = await g.text('#sheet'), a = await g.state(); ok(/9 Std/.test(t) && /Goldmine/.test(t) && /Hämmer/.test(t) && /Kampftruhe/.test(t), 'zeigt Zeit, Gold, Hämmer und Truhe'); ok(a.hammers === 50, 'Hämmer nachgewachsen');
  await g.tap('#sheet [data-act=awaytake]'); const s = await g.state(); ok(s.gold > a.gold && s.mineStored < 5, 'Gold eingesammelt'); ok(s.chests.kampf === a.chests.kampf + 1, 'Truhe eingesammelt'); await g.p.waitForSelector('#sheet [data-act=login]'); ok(true, 'danach die Login-Serie');
  const h = await open(); await h.start((S) => { S.stage = 36; S.lastTick -= 5 * 6e4; }); await h.wait(700); ok(!(await h.has('#sheet')), 'nach 5 Minuten kein Fenster');
};

exports['Alles abholen: ein Knopf für alle Quellen'] = async ({ open, ok }) => {
  const g = await open(); await g.start(full); const a = await g.state(); ok(+(await g.text('.orb[data-act=claimall] .badge')) > 10, 'Kugel zählt alles zusammen'); await g.tap('[data-act=claimall]'); await g.wait(300);
  const s = await g.state(), t = await g.text('#sheet'); ok(/Saison-Pass/.test(t) && /Wochen-Ereignis/.test(t) && /Aufgaben/.test(t) && /Erfolge/.test(t), 'Übersicht je Quelle'); ok(s.kronen > a.kronen + 500 && s.hammers > a.hammers && s.questBonus && s.event.bonus, 'alles gutgeschrieben'); ok(await g.p.evaluate(() => FR.claimCount(JSON.parse(localStorage.getItem('fuenfReiche.v1')))) === 0, 'nichts bleibt liegen');
  ok(Object.keys(s.heroes).length === Object.keys(a.heroes).length + 2, 'zwei Champions aus dem Pass'); await g.tap('#sheet [data-act=showheroes]'); for (let i = 0; i < 2; i++) { await g.p.waitForSelector('#summon.shown .sm-tier'); await g.wait(250); await g.tap('#summon [data-act=closesummon]'); } await g.wait(200); ok(!(await g.has('#summon')), 'beide nacheinander aufgedeckt'); ok(!(await g.has('[data-act=claimall]')), 'Kugel verschwindet');
};

exports['Anführer-Auftritt und Musik'] = async ({ open, ok }) => {
  const g = await open(); await g.start(strong, 40); const music = async (w) => { for (let i = 0; i < 25 && (await g.p.evaluate(() => FR.music.playing)) !== w; i++) await g.wait(100); return (await g.p.evaluate(() => FR.music.playing)) === w; };
  ok(await music('menu'), 'Menümusik'); await g.p.tap('[data-act=fight]'); await g.p.waitForSelector('.leadin'); ok(/Kapitel 4/i.test(await g.text('.li-txt')) && /Konter/.test(await g.text('.li-trait')), 'Name, Eigenschaft und Konter'); ok(await music('boss'), 'Anführer-Musik');
  await g.wait(500); await g.p.tap('.leadin'); await g.wait(400); ok(!(await g.has('.leadin')), 'Antippen überspringt'); await g.wait(1500); await g.tap('#bskip'); await g.p.waitForSelector('.rbox'); await g.wait(400); await g.tap('#bnext'); await g.wait(300); ok(!(await g.has('.leadin')), 'normale Stufe ohne Auftritt'); ok(await music('kampf'), 'Kampfmusik');
  await g.wait(200); await g.tap('#bskip'); await g.p.waitForSelector('.rbox'); await g.wait(400); await g.tap('#bclose'); ok(await music('menu'), 'zurück im Menü'); await g.tap('[data-act=settings]'); await g.tap('#sheet [data-act=musik]'); ok(await music(''), 'Musik aus'); await g.reload(); await g.wait(400); ok(!(await g.p.evaluate(() => FR.music.on)), 'bleibt aus');
};

exports['Musik: hörbar und ohne Übersteuern'] = async ({ open, ok }) => {
  const g = await open(); await g.start(); g.p.setDefaultTimeout(60000);
  for (const [n, r] of [['menu', ''], ['kampf', 'eisen'], ['kampf', 'glut'], ['kampf', 'nebel'], ['kampf', 'frost'], ['kampf', 'sturm'], ['boss', 'eisen']]) {
    const x = await g.p.evaluate(async ([n, r]) => { const d = (await FR.music.render(n, r, 5)).getChannelData(0); let p = 0, q = 0; for (const v of d) { p = Math.max(p, Math.abs(v)); q += v * v; } return { p, rms: Math.sqrt(q / d.length) }; }, [n, r]);
    ok(x.p < 1 && x.rms > 0.04 && x.rms < 0.2, `${n} ${r}: Spitze ${x.p.toFixed(2)}, Lautstärke ${x.rms.toFixed(3)}`);
  }
};
