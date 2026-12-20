// Balance-Simulation: spielt einen Gratis-Spieler und einen zahlenden Spieler über 30 Tage durch.
// Aufruf: node sim/balance.js
const path = require('path');
for (const f of ['data', 'battle', 'engine']) require(path.join(__dirname, '..', 'js', f + '.js'));
const FR = globalThis.FR;
if (process.env.BAL) Object.assign(FR.BAL, JSON.parse(process.env.BAL));
if (process.env.ODDS) Object.assign(FR.NORMAL_ODDS, JSON.parse(process.env.ODDS));
if (process.env.PRICES) for (const [k, v] of Object.entries(JSON.parse(process.env.PRICES))) FR.CHESTS[k].price = v;

let T = Date.UTC(2026, 0, 5, 8, 0, 0); // Montag 8 Uhr
FR.clock = () => T;
const SEED = +process.env.SEED || 42;
const rand = FR.rng(SEED);
Math.random = rand; // reproduzierbar

function bestTeam(S) {
  const ids = Object.keys(S.heroes);
  // Kandidaten: stärkste Einzelhelden + bestes Nationsteam, das stärkere gewinnt
  const solo = ids.map((id) => [id, FR.unitPower(FR.heroStats(S, id))]).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  const cands = [solo.slice(0, 5)];
  for (const n of FR.NATION_IDS) {
    const same = solo.filter((id) => FR.HERO[id].nation === n);
    if (same.length >= 2) cands.push(same.slice(0, 5).concat(solo.filter((id) => !same.includes(id))).slice(0, 5));
  }
  let best = null, bp = -1;
  for (const c of cands) {
    const team = c.slice(0, 5);
    team.sort((a, b) => (FR.ROLES[FR.HERO[b].role].front ? 1 : 0) - (FR.ROLES[FR.HERO[a].role].front ? 1 : 0));
    while (team.length < 5) team.push(null);
    const p = FR.teamPower(S, team);
    if (p > bp) { bp = p; best = team; }
  }
  S.team = best;
}

function altTeams(S) {
  const ids = Object.keys(S.heroes);
  const pw = (id) => FR.unitPower(FR.heroStats(S, id));
  const out = [];
  const tr = FR.stageTrait(S.stage);
  const fill = (first) => { const t = first.slice(0, 5); for (const id of ids.slice().sort((a, b) => pw(b) - pw(a))) if (t.length < 5 && !t.includes(id)) t.push(id); return t; };
  if (tr) out.push(fill(ids.filter((id) => tr.roles.includes(FR.HERO[id].role) || FR.HERO[id].nation === tr.nation).sort((a, b) => pw(b) - pw(a)).slice(0, 4)));
  for (const n of FR.NATION_IDS) { const same = ids.filter((id) => FR.HERO[id].nation === n).sort((a, b) => pw(b) - pw(a)); if (same.length >= 3) out.push(fill(same)); }
  return out.map((t) => { while (t.length < 5) t.push(null); return t; });
}

function session(S, opts) {
  FR.tick(S);
  FR.claimLogin(S);
  FR.claimFreeChest(S);
  FR.collectMine(S);
  while (S.chests.kampf > 0) FR.openChest(S, 'kampf', rand);
  // Goldtruhen: nur wenn reichlich Gold übrig ist (Abwägung gegen Helden-Level)
  for (let k = 0; k < 2 && S.gold >= FR.chestPrice(S, 'gold') * 4; k++) FR.openChest(S, 'gold', rand);
  if (opts.payer) {
    // Zahler: spart auf die beste Truhe, die zu seinem Budget passt (Wochen-Kronen × 2), und kauft sie, sobald genug da ist
    const weekly = opts.weeklyPack ? FR.PACKS.find((x) => x.id === opts.weeklyPack).kronen * (opts.weeklyN || 1) : 0;
    const target = ['elite', 'gSSp', 'gSS', 'gS'].find((c) => FR.CHESTS[c].price <= Math.max(500, weekly * 2)) || 'gS';
    for (const c of ['elite', 'gSSp', 'gSS', 'gS']) {
      if (FR.CHESTS[c].price > FR.CHESTS[target].price) continue;
      while (S.kronen >= FR.CHESTS[c].price && (c === target || S.kronen - FR.CHESTS[c].price >= FR.CHESTS[target].price)) FR.openChest(S, c, rand);
    }
  }
  for (const id of Object.keys(S.heroes)) while (FR.starUp(S, id));
  bestTeam(S);
  // Gebäude: Kaserne wenn Helden am Limit, sonst Mine/Schmiede/Schatz im Wechsel
  const order = ['kaserne', 'mine', 'schmiede', 'schatz'];
  for (let k = 0; k < 4; k++) {
    const sorted = order.slice().sort((a, b) => FR.upgradeCost(a, S.buildings[a].lvl) - FR.upgradeCost(b, S.buildings[b].lvl));
    for (const b of sorted) if (FR.startUpgrade(S, b)) { if (S.alliance) FR.requestHelp(S, b); break; }
  }
  // Übrige Kronen (über dem Sparziel) für Beschleunigungen
  if (opts.payer && opts.weeklyPack) {
    const reserve = FR.CHESTS[['elite', 'gSSp', 'gSS', 'gS'].find((c) => FR.CHESTS[c].price <= FR.PACKS.find((x) => x.id === opts.weeklyPack).kronen * (opts.weeklyN || 1) * 2) || 'gS'].price;
    for (const b of ['kaserne', 'mine', 'schmiede', 'schatz']) { const c = FR.speedupCost(FR.remaining(S, b)); if (c > 0 && S.kronen - c >= reserve) FR.speedup(S, b); }
  }
  // Helden leveln: immer den günstigsten im Team, aber 30 % Gold für Gebäude zurückhalten
  let guard = 0;
  while (guard++ < 500) {
    const team = S.team.filter(Boolean).filter((id) => FR.canLevel(S, id)).sort((a, b) => FR.levelCost(S, a) - FR.levelCost(S, b));
    if (!team.length) break;
    const next = ['kaserne', 'mine', 'schmiede'].map((b) => FR.upgradeCost(b, S.buildings[b].lvl)).sort((a, b) => a - b)[0];
    if (FR.isUnlocked(S, 'festung') && S.gold - FR.levelCost(S, team[0]) < next * 0.3 && FR.busyBuilders(S) < S.builders) break;
    FR.levelUp(S, team[0]);
  }
  // Kämpfen bis zur ersten Niederlage (ein zweiter Versuch)
  let losses = 0, fights = 0;
  while (losses < 2 && fights < 40) {
    fights++;
    const b = FR.fightStage(S, Math.floor(rand() * 1e9)).runToEnd();
    if (b.winner !== 0) {
      // Überlegen: andere Aufstellungen ausprobieren (Konter-Rolle, Nationsteams)
      const alt = altTeams(S);
      for (const t of alt) {
        const old = S.team; S.team = t;
        const tb = FR.fightStage(S, 99).runToEnd();
        if (tb.winner === 0) { opts.adapt = (opts.adapt || 0) + 1; break; }
        S.team = old;
      }
    }
    const r = FR.resolveStage(S, b.winner === 0 ? b : FR.fightStage(S, Math.floor(rand() * 1e9)).runToEnd());
    if (!r.win) losses++;
    else if (opts.stageAt) opts.stageAt[S.stage - 1] = (T - opts.start) / 3600e3;
  }
  if (!S.alliance) FR.joinAlliance(S, 'raben');
  if (S.alliance) while (S.alliance.attempts > 0) FR.attackBoss(S, FR.bossBattle(S, Math.floor(rand() * 1e9)).runToEnd());
  if (S.alliance) { FR.BOSS_MILESTONES.forEach((m, i) => FR.claimMilestone(S, i)); FR.donate(S); }
  while (FR.isUnlocked(S, 'arena') && S.arena.tickets > 0) {
    const opp = FR.arenaOpponents(S)[1];
    const b = new FR.Battle(FR.buildSide(S, S.team), opp.side, { seed: Math.floor(rand() * 1e9) }).runToEnd();
    FR.arenaResult(S, opp, b.winner === 0);
  }
  FR.QUESTS.forEach((q) => FR.claimQuest(S, q.id));
  FR.claimQuestBonus(S);
}

function run(label, opts) {
  T = Date.UTC(2026, 0, 5, 8, 0, 0);
  const S = FR.newState();
  S.lastTick = T; S.freeChestAt = T; S.created = T;
  if (opts.payer) FR.buyPack(S, 'starter');
  const start = T;
  const stageAt = {};
  opts.stageAt = stageAt; opts.start = start;
  let lastBuyWeek = -1;
  const marks = [0.25, 1, 2, 24, 72, 168, 336, 720, 1440, 2160]; // Stunden
  const out = [];
  let mi = 0;
  while (T - start <= 2163 * 3600e3) {
    const h = (T - start) / 3600e3;
    const hourOfDay = new Date(T).getUTCHours();
    const awake = hourOfDay >= 8 && hourOfDay < 23;
    // Erste 2 Stunden: Dauerspielen (alle 2 Minuten). Danach: alle 3 Stunden, wenn wach.
    const step = h < 2 ? 2 / 60 : 3;
    if (h < 2 || awake) {
      if (opts.weeklyPack && FR.weekId(T) !== lastBuyWeek) { lastBuyWeek = FR.weekId(T); for (let k = 0; k < (opts.weeklyN || 1); k++) FR.buyPack(S, opts.weeklyPack); }
      session(S, opts);
    }
    while (mi < marks.length && h >= marks[mi]) {
      out.push({ t: marks[mi] < 24 ? marks[mi] + ' h' : 'Tag ' + marks[mi] / 24, stage: S.stage - 1, power: FR.teamPower(S), heroes: Object.keys(S.heroes).length, mine: S.buildings.mine.lvl, kaserne: S.buildings.kaserne.lvl, kronen: S.kronen, gold: S.spentReal });
      mi++;
    }
    T += step * 3600e3;
  }
  if (!process.env.PROFILE) {
    console.log('\n== ' + label + ' == (Siege durch Umstellen des Teams: ' + (opts.adapt || 0) + ')');
    console.table(out);
  }
  return { S, stageAt };
}

// Profile für die Mehrfach-Auswertung (sim/multi.js): PROFILE=free|klein|mittel|gross SEED=n
const PROFILES = {
  free: {},
  klein: { payer: true },                                  // nur Starterpaket (250 Gold)
  mittel: { payer: true, weeklyPack: 'p4' },               // + 1000 Gold pro Woche
  gross: { payer: true, weeklyPack: 'p5', weeklyN: 2 },    // + 5000 Gold pro Woche
};
if (process.env.PROFILE) {
  const r = run(process.env.PROFILE, PROFILES[process.env.PROFILE]);
  console.log(JSON.stringify({ stageAt: r.stageAt, spent: r.S.spentReal }));
  process.exit(0);
}
const free = run('Gratis-Spieler', {});
const pay = run('Zahler (Starterpaket + 1000 Gold pro Woche)', { payer: true, weeklyPack: 'p4' });
const gap = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((n) => ({ stufe: n, gratis_h: free.stageAt[n] !== undefined ? +free.stageAt[n].toFixed(1) : '-', zahler_h: pay.stageAt[n] !== undefined ? +pay.stageAt[n].toFixed(1) : '-' }));
console.log('\n== Stunden bis Kampagnenstufe geschafft ==');
console.table(gap);
