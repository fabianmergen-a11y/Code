// Balance-Simulation: spielt einen Gratis-Spieler und einen zahlenden Spieler über 30 Tage durch.
// Aufruf: node sim/balance.js
const path = require('path');
for (const f of ['data', 'battle', 'engine', 'community', 'nests', 'reroll', 'season', 'daily']) require(path.join(__dirname, '..', 'js', f + '.js'));
const FR = globalThis.FR;
if (process.env.BAL) Object.assign(FR.BAL, JSON.parse(process.env.BAL));
if (process.env.ODDS) Object.assign(FR.NORMAL_ODDS, JSON.parse(process.env.ODDS));
if (process.env.PRICES) for (const [k, v] of Object.entries(JSON.parse(process.env.PRICES))) FR.CHESTS[k].price = v;

let T = Date.UTC(2026, 0, 5, 8, 0, 0); // Montag 8 Uhr
FR.clock = () => T;
const SEED = +process.env.SEED || 42;
const rand = FR.rng(SEED);
Math.random = rand; // reproduzierbar

// Bester Champion: der Held mit der höchsten Kampfkraft samt aktueller Ausrüstung
function bestChamp(S) {
  let best = S.champ, bp = FR.teamPower(S);
  for (const id of Object.keys(S.heroes)) { const p = FR.teamPower(S, id); if (p > bp) { bp = p; best = id; } }
  S.champ = best;
}
// Alle Hämmer verschmieden: Besseres anlegen, den Rest verkaufen
function forgeAll(S) {
  while (S.hammers > 0) {
    const it = FR.forge(S, rand);
    if (!it) break;
    if (FR.itemDelta(S, it) > 0) FR.equipPending(S); else FR.sellPending(S);
  }
}

function session(S, opts) {
  FR.tick(S);
  if (opts.payer && !FR.pass(S).premium) FR.buyPass(S);
  FR.passClaimAll(S);
  for (const t of FR.EVENT_TASKS) FR.eventClaim(S, t.id);
  FR.eventClaimBonus(S);
  for (const p of S.pets.slice()) if (S.pets.includes(p) && FR.canFuse(S, p.id)) FR.fusePet(S, p.id);
  FR.claimLogin(S);
  FR.claimFreeChest(S);
  FR.collectMine(S);
  while (S.chests.kampf > 0) FR.openChest(S, 'kampf', rand);
  for (let k = 0; k < 2 && S.gold >= FR.chestPrice(S, 'gold') * 4; k++) FR.openChest(S, 'gold', rand);
  // Kluger Zahler: Gold ist der Engpass, Kronen über einer Truhenreserve gehen in Goldkisten
  if (opts.goldFirst) while (S.kronen >= 500 + opts.goldFirst) FR.buyGoldsack(S, 'kiste');
  if (opts.payer) {
    const weekly = opts.weeklyPack ? FR.PACKS.find((x) => x.id === opts.weeklyPack).kronen * (opts.weeklyN || 1) : 0;
    const target = ['elite', 'gSSp', 'gSS', 'gS'].find((c) => FR.CHESTS[c].price <= Math.max(500, weekly * 2)) || 'gS';
    for (const c of ['elite', 'gSSp', 'gSS', 'gS']) {
      if (FR.CHESTS[c].price > FR.CHESTS[target].price) continue;
      while (S.kronen >= FR.CHESTS[c].price && (c === target || S.kronen - FR.CHESTS[c].price >= FR.CHESTS[target].price)) FR.openChest(S, c, rand);
    }
  }
  for (const id of Object.keys(S.heroes)) while (FR.starUp(S, id));
  bestChamp(S);
  // Zahler mit Wochenpaket: Amboss und Kaserne zuerst beschleunigen (größter Hebel), dann Truhen
  if (opts.speedFirst) {
    FR.upgradeAnvil(S); FR.startUpgrade(S, 'kaserne');
    for (let k = 0; k < 3; k++) {
      { const c = FR.speedupCost(FR.anvilRemaining(S)); if (c > 0 && S.kronen >= c) { FR.speedupAnvil(S); FR.upgradeAnvil(S); } }
      { const c = FR.speedupCost(FR.remaining(S, 'kaserne')); if (c > 0 && S.kronen >= c) { FR.speedup(S, 'kaserne'); FR.startUpgrade(S, 'kaserne'); } }
    }
  }
  forgeAll(S);
  // Stall: Kampf-Eier öffnen, schwache Eier verkaufen, bestes ausbrüten
  while (FR.canOpenNest(S, 'ei')) FR.openNest(S, 'ei', rand);
  if (S.eggs.length > 6) { S.eggs.sort((a, b) => FR.tierIdx(b.tier) - FR.tierIdx(a.tier)); while (S.eggs.length > 6) FR.sellEgg(S, S.eggs.length - 1); }
  if (FR.isUnlocked(S, 'stall') && !S.hatch && S.eggs.length) { S.eggs.sort((a, b) => FR.tierIdx(b.tier) - FR.tierIdx(a.tier)); FR.startHatch(S, 0); }
  // Amboss zuerst, dann Gebäude (günstigstes zuerst)
  FR.upgradeAnvil(S);
  const order = ['kaserne', 'mine', 'stall', 'schatz'].filter((b) => !FR.BUILDINGS[b].needs || FR.isUnlocked(S, FR.BUILDINGS[b].needs));
  for (let k = 0; k < 4; k++) {
    const sorted = order.slice().sort((a, b) => FR.upgradeCost(a, S.buildings[a].lvl) - FR.upgradeCost(b, S.buildings[b].lvl));
    for (const b of sorted) if (FR.startUpgrade(S, b)) { if (S.alliance) FR.requestHelp(S, b); break; }
  }
  // Zahler: Kronen über dem Sparziel in Beschleunigungen und Hämmer
  if (opts.payer && opts.weeklyPack) {
    const reserve = FR.CHESTS[['elite', 'gSSp', 'gSS', 'gS'].find((c) => FR.CHESTS[c].price <= FR.PACKS.find((x) => x.id === opts.weeklyPack).kronen * (opts.weeklyN || 1) * 2) || 'gS'].price;
    { const c = FR.speedupCost(FR.anvilRemaining(S)); if (c > 0 && S.kronen - c >= reserve) FR.speedupAnvil(S); FR.upgradeAnvil(S); }
    for (const b of ['kaserne', 'mine', 'stall', 'schatz']) { const c = FR.speedupCost(FR.remaining(S, b)); if (c > 0 && S.kronen - c >= reserve) FR.speedup(S, b); }
    if (S.hatch) { const c = FR.speedupCost(FR.hatchRemaining(S)); if (c > 0 && S.kronen - c >= reserve) FR.speedupHatch(S); }
    if (opts.hammers) while (S.kronen - FR.HAMMER_OFFERS[1].kronen >= reserve) FR.buyHammers(S, 'h2');
    forgeAll(S);
  }
  // Champion leveln: höchstens die Hälfte des Golds pro Sitzung, der Rest bleibt für Amboss und Gebäude
  let budget = S.gold * 0.5, guard = 0;
  while (guard++ < 500 && FR.canLevel(S, S.champ) && FR.levelCost(S, S.champ) <= budget) { budget -= FR.levelCost(S, S.champ); FR.levelUp(S, S.champ); }
  let losses = 0, fights = 0;
  while (losses < 2 && fights < 40) {
    fights++;
    const r = FR.resolveStage(S, FR.fightStage(S, Math.floor(rand() * 1e9)).runToEnd());
    if (!r.win) losses++;
    else { if (opts.stageAt) opts.stageAt[S.stage - 1] = (T - opts.start) / 3600e3; forgeAll(S); }
  }
  if (!S.alliance) FR.joinAlliance(S, 'raben');
  if (S.alliance) while (S.alliance.attempts > 0) FR.attackBoss(S, FR.bossBattle(S, Math.floor(rand() * 1e9)).runToEnd());
  if (S.alliance) { FR.BOSS_MILESTONES.forEach((m, i) => FR.claimMilestone(S, i)); FR.donate(S); }
  while (FR.isUnlocked(S, 'arena') && S.arena.tickets > 0) {
    const opp = FR.arenaOpponents(S)[1];
    const b = new FR.Battle(FR.buildSide(S), opp.side, { seed: Math.floor(rand() * 1e9) }).runToEnd();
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
    if (process.env.DIAG && mi < marks.length && h >= marks[mi] && marks[mi] >= 0) console.error(label.slice(0, 6), marks[mi] / 24, 'St', S.stage, 'Gold', Math.round(S.gold), 'Amb', S.anvil.lvl, S.anvil.until > T ? 'busy' : 'frei', 'next', FR.anvilCost(S.anvil.lvl), 'Kas', S.buildings.kaserne.lvl, S.buildings.kaserne.until > T ? 'busy' : 'frei', 'Lv', S.heroes[S.champ].lvl + '/' + FR.levelCap(S), 'lvlCost', FR.levelCost(S, S.champ), 'Gear', FR.SLOTS.map((x) => S.gear[x.id] ? S.gear[x.id].tier : '-').join(''), 'Kr', S.kronen, 'Ham', S.hammers);
    while (mi < marks.length && h >= marks[mi]) {
      out.push({ t: marks[mi] < 24 ? marks[mi] + ' h' : 'Tag ' + marks[mi] / 24, stage: S.stage - 1, power: FR.teamPower(S), champ: S.champ + ' ' + S.heroes[S.champ].lvl, look: FR.gearLook(S.gear), amboss: S.anvil.lvl, heroes: Object.keys(S.heroes).length, kaserne: S.buildings.kaserne.lvl, pet: (FR.activePet(S) || {}).tier || '-', kronen: S.kronen, gold: S.spentReal });
      mi++;
    }
    T += step * 3600e3;
  }
  if (!process.env.PROFILE) {
    console.log('\n== ' + label + ' ==');
    console.table(out);
  }
  return { S, stageAt, out };
}

// Profile für die Mehrfach-Auswertung (sim/multi.js): PROFILE=free|klein|mittel|gross SEED=n
const PROFILES = {
  free: { speedFirst: true },
  klein: { payer: true, speedFirst: true },                                // nur Starterpaket (250 Gold)
  mittel: { payer: true, weeklyPack: 'p4', hammers: true, speedFirst: true, goldFirst: 600 },             // + 1000 Gold pro Woche
  gross: { payer: true, weeklyPack: 'p5', weeklyN: 2, hammers: true, speedFirst: true, goldFirst: 2500 },  // + 5000 Gold pro Woche
};
if (process.env.PROFILE) {
  const r = run(process.env.PROFILE, PROFILES[process.env.PROFILE]);
  console.log(JSON.stringify({ stageAt: r.stageAt, spent: r.S.spentReal, marks: r.out.map((o) => o.stage) }));
  process.exit(0);
}
const free = run('Gratis-Spieler', PROFILES.free);
const pay = run('Zahler (Starterpaket + 1000 Gold pro Woche)', PROFILES.mittel);
const gap = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((n) => ({ stufe: n, gratis_h: free.stageAt[n] !== undefined ? +free.stageAt[n].toFixed(1) : '-', zahler_h: pay.stageAt[n] !== undefined ? +pay.stageAt[n].toFixed(1) : '-' }));
console.log('\n== Stunden bis Kampagnenstufe geschafft ==');
console.table(gap);
