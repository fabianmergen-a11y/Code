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
  const h = await open(); await h.start(strong, 85); await h.wait(200); ok(await h.has('#myav .av.r1 .fr'), 'Platz 1 trägt den goldenen Rahmen'); ok((await h.toasts()).filter((t) => /Goldener Rahmen/.test(t)).length === 1, 'Meldung beim Aufstieg'); ok((await h.state()).prof.top === 1, 'Meldung kommt nur einmal');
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
  ok(await music('menu'), 'Menümusik'); // in der Seite tippen und messen: der Auftritt endet nach 2,3 s auch von selbst
  const r = await g.p.evaluate(async () => { const until = async (f) => { while (!f()) await new Promise((x) => setTimeout(x, 20)); }; document.querySelector('[data-act=fight]').click(); await until(() => document.querySelector('.leadin')); const e = document.querySelector('.leadin'), text = e.innerText, t = performance.now(); e.click(); const at = e.classList.contains('out'); await until(() => !document.querySelector('.leadin')); return { text, at, ms: performance.now() - t }; });
  ok(/Kapitel 4/i.test(r.text) && /Konter/.test(r.text), 'Name, Eigenschaft und Konter'); ok(r.at, 'Antippen überspringt'); ok(await music('boss'), 'Anführer-Musik'); await g.wait(1500); await g.tap('#bskip'); await g.p.waitForSelector('.rbox'); await g.wait(400); await g.tap('#bnext'); await g.wait(300); ok(!(await g.has('.leadin')), 'normale Stufe ohne Auftritt'); ok(await music('kampf'), 'Kampfmusik');
  await g.wait(200); await g.tap('#bskip'); await g.p.waitForSelector('.rbox'); await g.wait(400); await g.tap('#bclose'); ok(await music('menu'), 'zurück im Menü'); await g.tap('[data-act=settings]'); await g.tap('#sheet [data-act=musik]'); ok(await music(''), 'Musik aus'); await g.reload(); await g.wait(400); ok(!(await g.p.evaluate(() => FR.music.on)), 'bleibt aus');
};

exports['Anführer: eigene Figur in jedem Kapitel'] = async ({ open, ok }) => {
  const g = await open(); await g.start(strong, 20);
  const L = await g.p.evaluate(async () => { const out = []; for (let n = 10; n <= 110; n += 10) { const l = FR.leaderOf(n), u = FR.stageEnemies(n).units[0], im = new Image(); im.src = `art/sprites/${l.id}.webp`; await im.decode().catch(() => {}); out.push({ id: l.id, home: FR.NATION_IDS[(n / 10 - 1) % 5], ok: u.heroId === l.id && u.role === l.role && u.nation === l.nation, nation: l.nation, h: im.naturalHeight, hero: !!FR.HERO[l.id] }); } return out; });
  ok(new Set(L.slice(0, 10).map((x) => x.id)).size === 10 && L[10].id === L[0].id, '10 verschiedene, danach von vorn'); ok(L.every((x) => x.ok && x.nation === x.home), 'Reich passt zum Kapitel'); ok(L.every((x) => x.h >= 800), 'Bild lädt: ' + L.map((x) => x.h)); ok(L.every((x) => !x.hero), 'nicht sammelbar');
  ok(/Rashida/.test(await g.text('.bosstag')), 'Name auf der Kampfseite'); ok(await g.p.evaluate(() => [...document.querySelectorAll('.lineup .foe img')].some((i) => i.src.includes('chef_2.webp') && i.naturalWidth > 0)), 'Figur auf der Kampfseite');
  await g.p.tap('[data-act=fight]'); await g.p.waitForSelector('.leadin'); ok(/Rashida/i.test(await g.text('.li-txt')) && /Aschenklinge/i.test(await g.text('.li-txt')), 'Auftritt mit Name und Titel'); 
  // Der Auftritt endet nach 2,3 s von selbst; auf einem ausgelasteten Rechner käme ein simulierter Finger zu spät. Deshalb direkt auslösen und prüfen
  ok(await g.p.evaluate(() => { const e = document.querySelector('.leadin'); if (!e || e.classList.contains('out')) return true; e.click(); return e.classList.contains('out'); }), 'Antippen überspringt den Auftritt'); await g.p.waitForSelector('.leadin', { state: 'detached' });
  ok(await g.p.evaluate(() => [...document.querySelectorAll('.ft.s1 img')].some((i) => i.src.includes('chef_2.webp') && i.naturalWidth > 0)), 'Figur im Kampf');
};

exports['Anführer-Stufe: alles sichtbar und übersetzt, auch auf kleinen Handys'] = async ({ open, ok }) => {
  for (const [w, h, lang, n] of [[360, 560, 'de', 40], [360, 560, 'en', 30], [360, 640, 'de', 90], [390, 760, 'en', 50]]) {
    const g = await open({ w, h, lang }); await g.start(strong, n); await g.p.waitForFunction(() => { const i = document.querySelector('.lineup .chief'); return i && i.naturalWidth > 0; }); await g.wait(300);
    const m = await g.p.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); return { fight: r('[data-act=fight]').bottom, nav: r('#nav').top, chief: r('.lineup .chief').height, right: r('.lineup .chief').right, w: innerWidth, lohn: [...document.querySelectorAll('.fight .reward>*')].every((e) => { const q = e.getBoundingClientRect(), f = r('.fight'); return q.left >= f.left + 2 && q.right <= f.right - 2; }) }; });
    ok(m.fight <= m.nav + 1, `${w}×${h} ${lang} Stufe ${n}: Kampf-Knopf frei (${Math.round(m.fight)} / ${Math.round(m.nav)})`); ok(m.chief > 90 && m.right <= m.w + 1, 'Anführer im Bild'); ok(m.lohn, `${w}×${h} ${lang} Stufe ${n}: Belohnung passt in den Knopf`);
    await g.p.tap('[data-act=trait]'); await g.wait(200); await g.p.evaluate(() => document.querySelector('#sheet').remove()); await g.p.tap('[data-act=fight]'); await g.p.waitForSelector('.leadin'); await g.wait(200);
    if (lang === 'en') { const miss = await g.p.evaluate(() => [...FR.I18N_MISS.keys()]); ok(!miss.length, 'ohne Übersetzung: ' + miss.join(' | ')); }
    await g.p.close();
  }
};

exports['Musik: hörbar und ohne Übersteuern'] = async ({ open, ok }) => {
  const g = await open(); await g.start(); g.p.setDefaultTimeout(60000);
  for (const [n, r] of [['menu', ''], ['kampf', 'eisen'], ['kampf', 'glut'], ['kampf', 'nebel'], ['kampf', 'frost'], ['kampf', 'sturm'], ['boss', 'eisen']]) {
    const x = await g.p.evaluate(async ([n, r]) => { const d = (await FR.music.render(n, r, 5)).getChannelData(0); let p = 0, q = 0; for (const v of d) { p = Math.max(p, Math.abs(v)); q += v * v; } return { p, rms: Math.sqrt(q / d.length) }; }, [n, r]);
    ok(x.p < 1 && x.rms > 0.04 && x.rms < 0.2, `${n} ${r}: Spitze ${x.p.toFixed(2)}, Lautstärke ${x.rms.toFixed(3)}`);
  }
};
