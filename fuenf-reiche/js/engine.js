// Fünf Reiche – Spiellogik und Wirtschaft (ohne Anzeige; läuft auch in Node für die Balance-Simulation)
(function (G) {
  const FR = (G.FR = G.FR || {});

  // ---------- Balance-Werte (zentral, damit sie leicht angepasst werden können) ----------
  FR.BAL = {
    lvlStat: 1.031,      // Werte pro Heldenstufe
    lvlCost: 1.13,       // Goldkosten pro Heldenstufe
    lvlCostBase: 25,
    starStat: 0.07,      // +7 % pro Stern
    collect: 0.005,      // Sammlung: +0,5 % Leben und Angriff je Held × (Stufe + 1)
    itemAtk: 5, itemHp: 50, itemGrow: 1.02, // Ausrüstung: Grundwerte und Wachstum je Gegenstandsstufe
    hammerWin: 30, hammerBoss: 150, hammerRegenMin: 5, hammerCap: 50, // Hämmer
    anvilCost: 150, anvilCostGrow: 2.5, anvilTime: 60, anvilTimeGrow: 1.6, anvilTimeMax: 24 * 3600, anvilMax: 40,
    capBase: 10, capPer: 5,
    enemyBase: 0.5, enemyGrowEarly: 1.08, earlyStages: 20, enemyGrow: 1.09, enemyGrowLate: 1.0002, // Gegnerstärke pro Kampagnenstufe
    stageGoldBase: 70, stageGoldGrow: 1.12,
    mineBase: 120, mineGrow: 1.27, mineStage: 0.05,
    buildTimeBase: 5, buildTimeGrow: 1.95, buildTimeMax: 48 * 3600,
    freeSpeedup: 30,     // Sekunden: kürzere Restzeit ist gratis
    freeChestEvery: 12 * 3600,
    bossAttempts: 3, arenaTickets: 5,
    goldChestMul: 6,     // Goldtruhe = 6 Kampagnensiege an Gold
    chestEvery: 10,       // Kampftruhe jede n-te Kampagnenstufe
    bossHp: 1.3, bossAtk: 1.05, // Anführer jeder 10. Stufe
    traitArmor: 0.35, traitDodge: 0.3, traitThorns: 0.35, traitRegen: 0.05, // Eigenschaften der Anführer-Stufen
  };

  // ---------- Zeit ----------
  FR.clock = () => Date.now();
  FR.now = (S) => FR.clock() + ((S && S.timeOffset) || 0);
  FR.dayId = (t) => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  FR.weekId = (t) => Math.floor((t - Date.UTC(2024, 0, 1)) / 604800000); // Wochen ab Montag, 1.1.2024
  FR.weekEnd = (t) => Date.UTC(2024, 0, 1) + (FR.weekId(t) + 1) * 604800000;

  // ---------- Spielstand ----------
  FR.newState = function () {
    const t = FR.clock();
    return {
      created: t, lastTick: t, timeOffset: 0,
      v: 2,
      gold: 150, kronen: 50, hammers: 40, hammerAt: t,
      heroes: { wendel: { lvl: 1, stars: 1, shards: 0 }, fenn: { lvl: 1, stars: 1, shards: 0 }, amir: { lvl: 1, stars: 1, shards: 0 } },
      champ: 'wendel',
      gear: {},          // Platz -> Gegenstand {slot, tier, lvl, subs:{}}
      pending: null,     // frisch geschmiedeter Gegenstand, der auf eine Entscheidung wartet
      anvil: { lvl: 1, until: 0, start: 0 },
      autoSell: true, autoStop: 'SS',
      eggs: [], hatch: null, pets: [], pet: null, petSeq: 0,
      stage: 1,
      buildings: { mine: { lvl: 1, until: 0, start: 0 }, kaserne: { lvl: 1, until: 0, start: 0 }, stall: { lvl: 1, until: 0, start: 0 }, schatz: { lvl: 1, until: 0, start: 0 } },
      builders: 1,
      mineStored: 0,
      chests: { kampf: 1, ei: 0 },
      freeChestAt: t,
      day: null, quests: {}, questClaimed: {}, questBonus: false,
      login: { last: null, streak: 0, claimed: false },
      alliance: null, // {id, week, myDmg, attempts, claimed:[], bossHp, joinedAt, donated}
      helps: [],
      arena: { rating: 1000, tickets: 5, wins: 0 },
      bought: { starter: false },
      spentReal: 0, // simuliertes Reddit-Gold
      log: [],
    };
  };

  // ---------- Helden-Werte ----------
  FR.levelCap = (S) => FR.BAL.capBase + FR.BAL.capPer * (S.buildings.kaserne.lvl - 1);

  FR.baseStats = function (heroId, lvl, stars) {
    const h = FR.HERO[heroId], r = FR.ROLES[h.role];
    const m = Math.pow(FR.BAL.lvlStat, lvl - 1) * (1 + FR.BAL.starStat * (stars - 1));
    return { maxHp: r.hp * m, atk: r.atk * m, spd: r.spd, crit: r.crit, dodge: r.dodge, ls: 0, dr: r.dr };
  };

  // Reich-Bonus: Anzahl gesammelter Helden aus dem Reich des Champions (2/3/4/5 Schwellen)
  FR.realmCount = (S, nation) => Object.keys(S.heroes).filter((id) => FR.HERO[id].nation === nation).length;
  FR.synergy = function (S, champId) {
    const n = FR.HERO[champId].nation, c = FR.realmCount(S, n);
    const th = [5, 4, 3, 2].find((x) => c >= x);
    const active = th ? { [n]: th } : {}, specials = {};
    if (th === 5) specials[{ eisen: 'bollwerk', glut: 'inferno', nebel: 'schatten', frost: 'raserei', sturm: 'breitseite' }[n]] = true;
    return { counts: { [n]: c }, active, specials, nation: n };
  };
  // Sammlung: jeder Held gibt einen kleinen Dauerbonus, seltene mehr
  FR.collectionBonus = (S) => Object.keys(S.heroes).reduce((a, id) => a + FR.BAL.collect * (FR.tierIdx(FR.HERO[id].tier) + 1), 0);

  FR.applyBonus = function (st, bonus) {
    if (!bonus) return st;
    return {
      ...st,
      maxHp: st.maxHp * (1 + (bonus.hp || 0)),
      atk: st.atk * (1 + (bonus.atk || 0)),
      spd: st.spd * (1 + (bonus.spd || 0)),
      crit: st.crit + (bonus.crit || 0),
      dodge: st.dodge + (bonus.dodge || 0),
      ls: st.ls + (bonus.ls || 0),
      dr: st.dr + (bonus.dr || 0),
    };
  };

  // ---------- Gegenstände ----------
  FR.itemMain = (it) => { const sl = FR.SLOT[it.slot]; return sl.w * FR.ITEM_MULT[FR.tierIdx(it.tier)] * Math.pow(FR.BAL.itemGrow, it.lvl - 1) * (sl.main === 'atk' ? FR.BAL.itemAtk : FR.BAL.itemHp); };
  FR.itemName = (it) => FR.SLOT[it.slot].names[FR.tierIdx(it.tier)];
  FR.gearTotals = function (gear) {
    const t = { hp: 0, atk: 0, crit: 0, dodge: 0, ls: 0, spd: 0, dr: 0 };
    for (const k in gear) {
      const it = gear[k];
      if (!it) continue;
      t[FR.SLOT[it.slot].main] += FR.itemMain(it);
      for (const sk in it.subs || {}) t[sk] += it.subs[sk];
    }
    return t;
  };
  // Aussehen des Champions: Durchschnitt der Seltenheit aller 8 Plätze (leer = -1) -> Look 0..6 (0 = Grundbild, 1 = B … 6 = Elite)
  FR.gearLook = function (gear) {
    let sum = 0;
    for (const sl of FR.SLOTS) sum += gear[sl.id] ? FR.tierIdx(gear[sl.id].tier) : -1;
    const avg = sum / FR.SLOTS.length;
    return avg < 0.75 ? 0 : Math.min(6, Math.floor(avg + 0.25));
  };
  // Stärke der Leucht-Effekte (Aura, Funken) zum Look: 0..3
  FR.lookFx = (look) => (look >= 6 ? 3 : look >= 4 ? 2 : look >= 2 ? 1 : 0);

  // Champion-Werte: (Grundwerte × Seltenheit C..Elite + Ausrüstung) × Heldenstufe × Sterne × Sammlung, dann Reich- und Begleiter-Bonus
  FR.heroStats = function (S, id, gear) {
    const o = S.heroes[id] || { lvl: 1, stars: 1 };
    const b = FR.baseStats(id, 1, 1);
    const g = FR.gearTotals(gear === undefined ? (id === S.champ ? S.gear : {}) : gear);
    const tm = FR.tier(FR.HERO[id].tier).mult;
    // Heldenstufe und Sterne verstärken Grundwerte UND Ausrüstung, die Seltenheit des Helden nur seine Grundwerte
    const m = Math.pow(FR.BAL.lvlStat, o.lvl - 1) * (1 + FR.BAL.starStat * (o.stars - 1)) * (1 + FR.collectionBonus(S));
    let st = { maxHp: (b.maxHp * tm + g.hp) * m, atk: (b.atk * tm + g.atk) * m, spd: b.spd * (1 + g.spd), crit: b.crit + g.crit, dodge: b.dodge + g.dodge, ls: g.ls, dr: b.dr + g.dr };
    const syn = FR.synergy(S, id), n = FR.HERO[id].nation;
    if (syn.active[n]) st = FR.applyBonus(st, FR.NATIONS[n].tiers[syn.active[n]]);
    const pet = FR.activePet(S);
    if (pet) st = FR.applyBonus(st, FR.petBonus(pet, n));
    return st;
  };

  // Kampfkraft: Wurzel aus Haltbarkeit × Schaden pro Sekunde, damit Zahlen ungefähr linear mit der Stärke wachsen
  FR.unitPower = (st) => Math.round(2 * Math.sqrt(st.maxHp / (1 - Math.min(0.5, st.dodge)) / (1 - Math.min(0.6, st.dr)) * st.atk * st.spd * (1 + st.crit * 0.5) * (1 + st.ls)));

  // Kampfseite: Champion plus Begleiter
  FR.buildSide = function (S, champId, gear) {
    champId = champId || S.champ;
    const h = FR.HERO[champId];
    const st = FR.heroStats(S, champId, gear === undefined ? S.gear : gear);
    const units = [{ ...st, heroId: champId, name: h.name, role: h.role, nation: h.nation, tier: h.tier, look: FR.gearLook(gear === undefined ? S.gear : gear), weapon: (S.gear.waffe && S.gear.waffe.tier) || null }];
    const pet = FR.activePet(S);
    if (pet) units.push(FR.petUnit(pet, st));
    return { units, specials: FR.synergy(S, champId).specials };
  };
  FR.teamPower = function (S, champId, gear) {
    return FR.buildSide(S, champId, gear).units.reduce((a, u) => a + FR.unitPower(u), 0);
  };

  // ---------- Begleiter ----------
  FR.activePet = (S) => (S.pet != null && S.pets ? S.pets.find((p) => p.id === S.pet) : null);
  FR.petBonus = function (pet, champNation) {
    const def = FR.PETS[pet.species], k = def.bonus;
    const v = FR.PET_BONUS[k] * (FR.tierIdx(pet.tier) + 1) * (pet.species === champNation ? 1.5 : 1);
    return { [k]: v };
  };
  FR.petUnit = function (pet, champSt) {
    const def = FR.PETS[pet.species], share = FR.PET_SHARE[FR.tierIdx(pet.tier)], r = FR.ROLES[def.role];
    return { heroId: 'pet_' + pet.species, isPet: true, name: def.name, role: def.role, nation: pet.species, tier: pet.tier,
      maxHp: champSt.maxHp * share, atk: champSt.atk * share, spd: r.spd, crit: r.crit, dodge: r.dodge, ls: 0, dr: r.dr };
  };

  // ---------- Kampagne ----------
  // Gegnerstärke: die ersten Stufen wachsen langsam (schneller Einstieg), danach steiler, ganz spät noch etwas mehr
  FR.enemyFactor = (n) => {
    const early = Math.min(n - 1, FR.BAL.earlyStages);
    const late = Math.max(0, n - 1 - FR.BAL.earlyStages);
    return FR.BAL.enemyBase * Math.pow(FR.BAL.enemyGrowEarly, early) * Math.pow(FR.BAL.enemyGrow, late) * Math.pow(FR.BAL.enemyGrowLate, late * late / 2);
  };
  FR.enemyCount = (n) => (n < 4 ? 1 : n < 15 ? 2 : 3);
  FR.isBossStage = (n) => n % 10 === 0;

  // Freischaltungen: neue Bereiche erst nach geschafften Stufen, damit der Einstieg übersichtlich bleibt
  FR.UNLOCKS = [
    { id: 'pass', stage: 5, name: 'Saison-Pass', icon: 'stern', text: '30 Tage, 30 Stufen: Punkte aus jedem Kampf, jeder Truhe und jedem Hammerschlag. Belohnungen für alle, mehr mit dem Königs-Pass.' },
    { id: 'ereignis', stage: 10, name: 'Wochen-Ereignis', icon: 'uhr', text: 'Jede Woche ein Reich der Woche mit Bonus, eine Besonderheit und vier Ereignis-Aufgaben.' },
    { id: 'gemeinschaft', stage: 10, name: 'Gemeinschaft', text: 'Gemeinsames Wochenziel des Subreddits, Freunde mit täglichen Geschenken und Neuigkeiten. Ab Stufe 80 auch Bündnisse.' },
    { id: 'festung', stage: 20, name: 'Festung', text: 'Baue Goldmine, Kaserne und Schatzkammer aus. Die Kaserne hebt die Heldenstufen-Grenze an.' },
    { id: 'stall', stage: 30, name: 'Stall', icon: 'ei', text: 'Brüte Eier aus und wähle ein Tier als Begleiter. Es kämpft an deiner Seite.' },
    { id: 'arena', stage: 50, name: 'Arena', text: 'Kämpfe täglich gegen Champions anderer Spieler und steige in der Rangliste auf.' },
    { id: 'buendnis', stage: 80, name: 'Bündnis', icon: 'buendnis', text: 'Tritt einem Bündnis bei oder gründe dein eigenes: Wochenboss, Bauhilfe, Chat und Ränge vom Rekruten bis zum Anführer.' },
  ];
  FR.activeQuests = (S) => FR.QUESTS.filter((q) => !q.needs || FR.isUnlocked(S, q.needs));
  FR.isUnlocked = (S, id) => { const u = FR.UNLOCKS.find((x) => x.id === id); return !u || S.stage - 1 >= u.stage; };
  FR.chapterName = (n) => ['Grenzland', 'Ascheebene', 'Nebelpfad', 'Frostgrat', 'Sturmbucht'][Math.floor((n - 1) / 10) % 5];

  // Anführer-Stufen (jede 10.): Eigenschaft mit Konter, damit man umdenken muss
  FR.TRAITS = [
    { id: 'gepanzert', name: 'Gepanzert', text: 'Alle Gegner haben +55 % Rüstung.', counter: 'Krieger und Magier durchschlagen den größten Teil der Rüstung.', roles: ['krieger', 'magier'] },
    { id: 'flink', name: 'Flink', text: 'Alle Gegner weichen 50 % der Angriffe zusätzlich aus.', counter: 'Schützen treffen flinke Gegner viel leichter.', roles: ['schuetze'] },
    { id: 'dornen', name: 'Dornen', text: 'Nahkämpfer (Tanks, Krieger) erleiden 60 % ihres Schadens selbst.', counter: 'Fernkämpfer sind geschützt: Schützen und Magier nach vorne bringen.', roles: ['schuetze', 'magier'] },
    { id: 'regeneration', name: 'Regeneration', text: 'Alle Gegner heilen sich um 8 % pro Sekunde.', counter: 'Kritische Treffer stoppen die Heilung: Nebelwald-Bonus und Schützen.', roles: ['schuetze'], nation: 'nebel' },
  ];
  FR.stageTrait = (n) => (FR.isBossStage(n) ? FR.TRAITS[(n / 10 - 1) % FR.TRAITS.length] : null);

  FR.stageEnemies = function (n) {
    const rand = FR.rng(n * 7919 + 13);
    const count = FR.enemyCount(n);
    const f = FR.enemyFactor(n);
    const tierShown = FR.TIERS[Math.min(5, Math.floor((n - 1) / 15))].id;
    // Kapitel bevorzugen eine Nation, damit Gegner auch Boni haben
    const homeNation = FR.NATION_IDS[Math.floor((n - 1) / 10) % 5];
    const pool = FR.HEROES.filter((h) => h.tier !== 'E');
    const roles = ['tank', 'krieger', 'schuetze', 'magier', 'heiler'];
    const units = [];
    for (let i = 0; i < count; i++) {
      const role = i === 0 ? (rand() < 0.5 ? 'tank' : 'krieger') : roles[Math.floor(rand() * roles.length)];
      const nation = rand() < 0.6 ? homeNation : FR.NATION_IDS[Math.floor(rand() * 5)];
      const cand = pool.filter((h) => h.role === role && h.nation === nation);
      const h = cand.length ? cand[Math.floor(rand() * cand.length)] : pool[Math.floor(rand() * pool.length)];
      const r = FR.ROLES[h.role];
      const boss = FR.isBossStage(n) && i === 0;
      units.push({
        heroId: h.id, name: boss ? h.name + ' (Anführer)' : h.name, role: h.role, nation: h.nation, tier: boss ? FR.TIERS[Math.min(6, FR.tierIdx(tierShown) + 1)].id : tierShown,
        maxHp: r.hp * f * (boss ? FR.BAL.bossHp : 1), atk: r.atk * f * (boss ? FR.BAL.bossAtk : 1), spd: r.spd, crit: r.crit, dodge: r.dodge, ls: 0, dr: r.dr,
      });
    }
    const tr = FR.stageTrait(n);
    if (tr) units.forEach((u) => {
      if (tr.id === 'gepanzert') u.dr += FR.BAL.traitArmor;
      if (tr.id === 'flink') u.dodge += FR.BAL.traitDodge;
      if (tr.id === 'dornen') u.thorns = FR.BAL.traitThorns;
      if (tr.id === 'regeneration') u.regen = FR.BAL.traitRegen;
    });
    return { units, specials: {}, trait: tr };
  };

  FR.stageReward = function (n) {
    const r = { gold: Math.round(FR.BAL.stageGoldBase * Math.pow(FR.BAL.stageGoldGrow, n - 1)), kronen: 0, chests: 0, hammers: FR.isBossStage(n) ? FR.BAL.hammerBoss : FR.BAL.hammerWin, eggs: 0 };
    if (n % FR.BAL.chestEvery === 0) r.chests = 1;
    if (n % 5 === 0) r.kronen += 10;
    if (FR.isBossStage(n)) { r.kronen += 20; r.chests += 1; if (n >= FR.UNLOCKS.find((u) => u.id === 'stall').stage) r.eggs = 1; }
    return r;
  };

  FR.fightStage = function (S, seed) {
    const b = new FR.Battle(FR.buildSide(S), FR.stageEnemies(S.stage), { seed: seed || (S.stage * 31 + FR.now(S)) });
    return b;
  };

  FR.resolveStage = function (S, battle) {
    const res = { win: battle.winner === 0, stage: S.stage };
    if (res.win) {
      const r = FR.stageReward(S.stage);
      S.gold += r.gold; S.kronen += r.kronen; S.chests.kampf += r.chests; S.hammers += r.hammers;
      if (r.eggs) S.chests.ei = ((S.chests && S.chests.ei) || 0) + r.eggs; // Kampf-Eier, werden im Truhen-Tab geöffnet
      res.reward = r;
      S.stage++;
      FR.quest(S, 'win');
    }
    return res;
  };

  // ---------- Ratschläge nach einer Niederlage ----------
  FR.advice = function (S) {
    const tips = [];
    const tr = FR.stageTrait(S.stage);
    const id = S.champ, h = FR.HERO[id];
    if (tr) {
      const fits = (x) => tr.roles.includes(FR.HERO[x].role) || FR.HERO[x].nation === tr.nation;
      const alt = Object.keys(S.heroes).filter((x) => x !== id && fits(x)).sort((a, b) => FR.teamPower(S, b) - FR.teamPower(S, a))[0];
      tips.push('Anführer „' + tr.name + '“: ' + tr.counter + (!fits(id) && alt ? ' Probiere ' + FR.HERO[alt].name + ' als Champion.' : ''));
    }
    const empty = FR.SLOTS.filter((sl) => !S.gear[sl.id]).length;
    if (S.hammers > 0) tips.push((empty ? empty + ' Ausrüstungsplätze sind leer. ' : '') + 'Du hast ' + S.hammers + ' Hämmer: Schmiede am Amboss neue Ausrüstung.');
    if (FR.canUpgradeAnvil(S)) tips.push('Der Amboss kann auf Stufe ' + (S.anvil.lvl + 1) + ' verbessert werden: seltenere Gegenstände.');
    if (FR.canLevel(S, id)) tips.push(h.name + ' kann mit deinem Gold aufsteigen.');
    else if (S.heroes[id].lvl >= FR.levelCap(S)) tips.push(FR.isUnlocked(S, 'festung') ? h.name + ' ist auf der Höchststufe ' + FR.levelCap(S) + '. Baue die Kaserne aus.' : h.name + ' ist auf der Höchststufe. Nach Stufe ' + FR.UNLOCKS[0].stage + ' kommt die Festung mit der Kaserne.');
    const better = Object.keys(S.heroes).filter((x) => x !== id).sort((a, b) => FR.teamPower(S, b) - FR.teamPower(S, a))[0];
    if (better && FR.teamPower(S, better) > FR.teamPower(S) * 1.03) tips.push(FR.HERO[better].name + ' wäre als Champion stärker.');
    const stars = Object.keys(S.heroes).filter((x) => S.heroes[x].stars < 5 && S.heroes[x].shards >= FR.starCost(S, x));
    if (stars.includes(id)) tips.push(h.name + ' kann einen Stern aufwerten (+7 % Werte).');
    if (S.chests.kampf > 0) tips.push('Du hast ' + S.chests.kampf + ' ungeöffnete Kampftruhe(n). Jeder Held verstärkt deine Sammlung.');
    if (!tips.length) tips.push('Sammle Hämmer und Gold, verbessere den Amboss und versuche es erneut.');
    return tips.slice(0, 3);
  };

  // ---------- Helden verbessern ----------
  FR.levelCost = (S, id) => Math.round(FR.BAL.lvlCostBase * FR.tier(FR.HERO[id].tier).cost * Math.pow(FR.BAL.lvlCost, S.heroes[id].lvl - 1));
  FR.setChamp = function (S, id) { if (!S.heroes[id]) return false; S.champ = id; return true; };
  FR.canLevel = (S, id) => S.heroes[id].lvl < FR.levelCap(S) && S.gold >= FR.levelCost(S, id);
  FR.levelUp = function (S, id) {
    if (!FR.canLevel(S, id)) return false;
    S.gold -= FR.levelCost(S, id);
    S.heroes[id].lvl++;
    FR.quest(S, 'level');
    return true;
  };
  FR.starCost = (S, id) => FR.STAR_COST[S.heroes[id].stars] || Infinity;
  FR.starUp = function (S, id) {
    const o = S.heroes[id];
    if (o.stars >= 5 || o.shards < FR.starCost(S, id)) return false;
    o.shards -= FR.starCost(S, id);
    o.stars++;
    return true;
  };

  // ---------- Festung ----------
  FR.upgradeCost = (b, lvl) => Math.round(FR.BUILDINGS[b].costBase * Math.pow(FR.BUILDINGS[b].costGrow, lvl - 1));
  FR.upgradeTime = (b, lvl) => Math.min(FR.BAL.buildTimeMax, Math.round(FR.BAL.buildTimeBase * Math.pow(FR.BAL.buildTimeGrow, lvl - 1) * FR.BUILDINGS[b].timeMul));
  FR.busyBuilders = (S) => Object.values(S.buildings).filter((x) => x.until > FR.now(S)).length;
  FR.canUpgrade = (S, b) => {
    const x = S.buildings[b];
    return FR.isUnlocked(S, 'festung') && (!FR.BUILDINGS[b].needs || FR.isUnlocked(S, FR.BUILDINGS[b].needs)) && x.lvl < FR.BUILDINGS[b].max && !(x.until > FR.now(S)) && FR.busyBuilders(S) < S.builders && S.gold >= FR.upgradeCost(b, x.lvl);
  };
  FR.startUpgrade = function (S, b) {
    if (!FR.canUpgrade(S, b)) return false;
    const x = S.buildings[b], t = FR.now(S);
    S.gold -= FR.upgradeCost(b, x.lvl);
    x.start = t;
    x.until = t + FR.upgradeTime(b, x.lvl) * 1000;
    x.helped = false;
    FR.quest(S, 'build');
    return true;
  };
  FR.speedupCost = function (remainSec) {
    if (remainSec <= FR.BAL.freeSpeedup) return 0;
    return Math.ceil(Math.pow(remainSec / 60, 0.85) * 0.9) + 1;
  };
  FR.remaining = (S, b) => Math.max(0, (S.buildings[b].until - FR.now(S)) / 1000);
  FR.speedup = function (S, b) {
    const rem = FR.remaining(S, b);
    if (rem <= 0) return false;
    const c = FR.speedupCost(rem);
    if (S.kronen < c) return false;
    S.kronen -= c;
    S.buildings[b].until = FR.now(S);
    FR.tick(S);
    return true;
  };

  FR.mineRate = (S) => FR.BAL.mineBase * Math.pow(FR.BAL.mineGrow, S.buildings.mine.lvl - 1) * (1 + FR.BAL.mineStage * (S.stage - 1)) * (1 + FR.allianceBonus(S)); // Gold pro Stunde
  FR.mineCapHours = (S) => 3 + 3 * (S.buildings.schatz.lvl - 1);
  FR.mineCap = (S) => FR.mineRate(S) * FR.mineCapHours(S);
  FR.collectMine = function (S) {
    const g = Math.floor(S.mineStored);
    S.gold += g;
    S.mineStored -= g;
    return g;
  };

  // ---------- Zeitlicher Ablauf ----------
  FR.tick = function (S) {
    const t = FR.now(S);
    const dt = Math.max(0, (t - S.lastTick) / 1000);
    S.lastTick = t;
    S.mineStored = Math.min(FR.mineCap(S), S.mineStored + FR.mineRate(S) * dt / 3600);
    const done = [];
    // Bündnis-Hilfe verkürzt Bauzeiten
    S.helps = S.helps.filter((h) => {
      if (h.at > t) return true;
      const x = S.buildings[h.b];
      if (x.until > t) {
        const total = x.until - x.start;
        x.until -= Math.max(60000, total * 0.04);
        done.push({ type: 'help', b: h.b, who: h.who });
      }
      return false;
    });
    for (const b in S.buildings) {
      const x = S.buildings[b];
      if (x.until && x.until <= t) {
        x.lvl++;
        x.until = 0;
        done.push({ type: 'built', b, lvl: x.lvl });
      }
    }
    // Hämmer laden sich langsam nach (bis zur Obergrenze)
    const per = FR.BAL.hammerRegenMin * 60000;
    if (S.hammers >= FR.BAL.hammerCap) S.hammerAt = t;
    else { const n = Math.floor((t - S.hammerAt) / per); if (n > 0) { const add = Math.min(n, FR.BAL.hammerCap - S.hammers); S.hammers += add; S.hammerAt = add < n ? t : S.hammerAt + n * per; } }
    if (S.anvil.until && S.anvil.until <= t) { S.anvil.lvl++; S.anvil.until = 0; done.push({ type: 'anvil', lvl: S.anvil.lvl }); }
    if (S.hatch && S.hatch.until <= t) { const p = FR.hatchDone(S); done.push({ type: 'hatched', pet: p }); }
    if (S.day !== FR.dayId(t)) FR.newDay(S, t);
    if (S.alliance && S.alliance.week !== FR.weekId(t)) FR.newWeek(S);
    return done;
  };

  FR.newDay = function (S, t) {
    S.day = FR.dayId(t);
    S.quests = {}; S.questClaimed = {}; S.questBonus = false;
    S.arena.tickets = FR.BAL.arenaTickets;
    if (S.alliance) { S.alliance.attempts = FR.BAL.bossAttempts; S.alliance.donated = 0; }
    // Login-Serie
    const yesterday = FR.dayId(t - 86400000);
    S.login.streak = S.login.last === yesterday ? S.login.streak + 1 : 1;
    if (S.login.streak > FR.LOGIN_REWARDS.length) S.login.streak = 1;
    S.login.last = S.day;
    S.login.claimed = false;
  };

  FR.claimLogin = function (S, rand) {
    if (S.login.claimed) return null;
    const day = S.login.streak;
    const res = { kronen: FR.LOGIN_REWARDS[day - 1] || 20 };
    S.kronen += res.kronen;
    if (FR.LOGIN_CHESTS.includes(day)) { S.chests.kampf++; res.chest = true; }
    if (FR.LOGIN_HEROES[day]) res.hero = FR.grantTierHero(S, FR.LOGIN_HEROES[day], rand);
    S.login.claimed = true;
    return res;
  };

  // Garantierter Held einer Seltenheit (Login-Serie). Bevorzugt einen, den man noch nicht hat; sonst Splitter.
  FR.grantTierHero = function (S, tier, rand) {
    rand = rand || Math.random;
    const all = FR.HEROES.filter((h) => h.tier === tier);
    const fresh = all.filter((h) => !S.heroes[h.id]);
    const list = fresh.length ? fresh : all;
    const pick = list[Math.floor(rand() * list.length)];
    const res = { heroId: pick.id, isNew: !S.heroes[pick.id] };
    if (res.isNew) S.heroes[pick.id] = { lvl: 1, stars: 1, shards: 0 };
    else { S.heroes[pick.id].shards += FR.DUPE_SHARDS; res.shards = FR.DUPE_SHARDS; }
    if (res.isNew && FR.teamPower(S, pick.id) > FR.teamPower(S)) res.stronger = true;
    return res;
  };

  // ---------- Aufgaben ----------
  FR.quest = function (S, id, n) {
    S.quests[id] = (S.quests[id] || 0) + (n || 1);
  };
  FR.questDone = (S, q) => (S.quests[q.id] || 0) >= q.goal;
  FR.claimQuest = function (S, id) {
    const q = FR.QUESTS.find((x) => x.id === id);
    if (!q || S.questClaimed[id] || !FR.questDone(S, q)) return false;
    S.questClaimed[id] = true;
    S.kronen += q.kronen;
    return true;
  };
  FR.claimQuestBonus = function (S) {
    if (S.questBonus || !FR.activeQuests(S).every((q) => S.questClaimed[q.id])) return false;
    S.questBonus = true;
    S.kronen += FR.QUEST_BONUS.kronen;
    S.chests.kampf++;
    return true;
  };

  // ---------- Truhen ----------
  // Goldtruhe: kostet so viel wie etwa drei Kampagnensiege auf der aktuellen Stufe
  FR.chestPrice = (S, chestId) => {
    const c = FR.CHESTS[chestId];
    if (c.cur === 'gold') return Math.round(FR.stageReward(Math.max(1, S.stage)).gold * FR.BAL.goldChestMul);
    return c.price || 0;
  };
  FR.canOpenChest = (S, chestId) => {
    const c = FR.CHESTS[chestId];
    return c.cur === 'frei' ? S.chests.kampf > 0 : c.cur === 'gold' ? S.gold >= FR.chestPrice(S, chestId) : S.kronen >= c.price;
  };
  FR.pityLeft = (S, chestId) => { const c = FR.CHESTS[chestId]; return c.pity ? c.pity.n - ((S.pity && S.pity[chestId]) || 0) : null; };
  FR.chestPool = function (chestId) {
    const odds = FR.CHESTS[chestId].odds;
    const list = [];
    for (const tier in odds) {
      const heroes = FR.HEROES.filter((h) => h.tier === tier);
      heroes.forEach((h) => list.push({ id: h.id, tier, p: odds[tier] / heroes.length }));
    }
    return list; // p in Prozent, Summe = 100
  };
  FR.freeChestReady = (S) => FR.now(S) >= S.freeChestAt;
  FR.claimFreeChest = function (S) {
    if (!FR.freeChestReady(S)) return false;
    S.chests.kampf++;
    S.freeChestAt = FR.now(S) + FR.BAL.freeChestEvery * 1000;
    return true;
  };
  FR.openChest = function (S, chestId, rand) {
    const c = FR.CHESTS[chestId];
    if (c.cur === 'frei') {
      if (S.chests.kampf <= 0) return null;
      S.chests.kampf--;
    } else if (c.cur === 'gold') {
      const pr = FR.chestPrice(S, chestId);
      if (S.gold < pr) return null;
      S.gold -= pr;
    } else {
      if (S.kronen < c.price) return null;
      S.kronen -= c.price;
    }
    rand = rand || Math.random;
    const pool = FR.chestPool(chestId);
    const rollIn = (list) => { const tot = list.reduce((a, e) => a + e.p, 0); let x = rand() * tot; for (const e of list) { if ((x -= e.p) <= 0) return e; } return list[list.length - 1]; };
    const roll = () => rollIn(pool);
    let pick = roll();
    // Einstieg: bis zum 8. Helden geben Kampf- und Goldtruhe immer einen neuen Helden (gleiche Stufenchancen)
    for (let i = 0; i < 20 && c.cur !== 'kronen' && Object.keys(S.heroes).length < 8 && S.heroes[pick.id]; i++) pick = roll();
    // Garantie: spätestens bei der n-ten Öffnung ohne Treffer mindestens Stufe min
    S.pity = S.pity || {};
    let pityHit = false;
    if (c.pity) {
      const min = FR.tierIdx(c.pity.min), cnt = (S.pity[chestId] || 0) + 1;
      if (cnt >= c.pity.n && FR.tierIdx(pick.tier) < min) { pick = rollIn(pool.filter((e) => FR.tierIdx(e.tier) >= min)); pityHit = true; }
      S.pity[chestId] = FR.tierIdx(pick.tier) >= min ? 0 : cnt;
    }
    const res = { heroId: pick.id, chest: chestId, isNew: !S.heroes[pick.id], pity: pityHit };
    if (res.isNew) S.heroes[pick.id] = { lvl: 1, stars: 1, shards: 0 };
    else { S.heroes[pick.id].shards += FR.DUPE_SHARDS; res.shards = FR.DUPE_SHARDS; }
    // Hinweis, wenn der neue Held als Champion stärker wäre
    if (res.isNew && FR.teamPower(S, pick.id) > FR.teamPower(S)) res.stronger = true;
    FR.quest(S, 'chest');
    return res;
  };

  // ---------- Shop (simuliert, kein echtes Geld) ----------
  FR.buyPack = function (S, packId) {
    if (packId === 'starter') {
      if (S.bought.starter) return false;
      S.bought.starter = true;
      S.kronen += FR.STARTER.kronen;
      S.builders = Math.max(S.builders, 2);
      S.hammers += FR.STARTER.hammers;
      S.spentReal += FR.STARTER.gold;
      return FR.openChestFree(S, FR.STARTER.chest);
    }
    const p = FR.PACKS.find((x) => x.id === packId);
    if (!p) return false;
    S.kronen += p.kronen;
    S.spentReal += p.gold;
    return true;
  };
  FR.openChestFree = function (S, chestId) {
    S.kronen += FR.CHESTS[chestId].price;
    return FR.openChest(S, chestId);
  };
  // Goldsack: sofort der Minenertrag von 8 Stunden gegen Kronen
  // Spielgold im Shop: Menge richtet sich nach dem Preis der Goldtruhe
  FR.GOLD_OFFERS = [
    { id: 'sack', name: 'Goldsack', kronen: 60, chests: 1 },
    { id: 'kiste', name: 'Goldkiste', kronen: 500, chests: 25 },
  ];
  FR.GOLDSACK = FR.GOLD_OFFERS[0];
  FR.goldOfferAmount = (S, id) => FR.chestPrice(S, 'gold') * (FR.GOLD_OFFERS.find((o) => o.id === id) || FR.GOLDSACK).chests;
  FR.goldsackAmount = (S) => FR.goldOfferAmount(S, 'sack');
  FR.buyGoldsack = function (S, id = 'sack') {
    const o = FR.GOLD_OFFERS.find((x) => x.id === id) || FR.GOLDSACK;
    if (S.kronen < o.kronen) return false;
    S.kronen -= o.kronen;
    const g = FR.goldOfferAmount(S, o.id);
    S.gold += g;
    return g;
  };
  FR.buyHammers = function (S, id) {
    const o = FR.HAMMER_OFFERS.find((x) => x.id === id);
    if (!o || S.kronen < o.kronen) return false;
    S.kronen -= o.kronen; S.hammers += o.hammers;
    return o.hammers;
  };
  FR.buyEgg = function (S) {
    if (!FR.isUnlocked(S, 'stall') || S.kronen < FR.EGG_PRICE) return false;
    S.kronen -= FR.EGG_PRICE;
    return FR.addEgg(S, 2);
  };
  FR.buyBuilder = function (S) {
    if (S.builders >= 2 || S.kronen < FR.BUILDER_PRICE) return false;
    S.kronen -= FR.BUILDER_PRICE;
    S.builders = 2;
    return true;
  };

  // ---------- Amboss: Schmieden ----------
  // Chancen je Amboss-Stufe: der Schwerpunkt wandert mit jeder Stufe Richtung Elite.
  FR.anvilOdds = function (lvl) {
    const c = (lvl - 1) * 0.165, w = [];
    for (let t = 0; t < 7; t++) { const d = t - c; w.push(Math.exp(d > 0 ? -1.9 * d * (1 + 0.12 * d) : 0.75 * d)); }
    const sum = w.reduce((a, b) => a + b, 0);
    const o = {};
    FR.TIERS.forEach((t, i) => (o[t.id] = (w[i] / sum) * 100));
    return o; // Prozent
  };
  FR.rollTier = function (odds, rand) {
    let x = rand() * 100;
    for (const t of FR.TIERS) { if ((x -= odds[t.id]) <= 0) return t.id; }
    return 'C';
  };
  // Gegenstandsstufe folgt der Kampagne, mit etwas Streuung
  FR.itemLevelRange = (S) => [Math.max(1, Math.floor(S.stage * 0.8)), Math.max(1, Math.ceil(S.stage * 1.05))];
  FR.makeItem = function (S, rand, slot, tier) {
    rand = rand || Math.random;
    slot = slot || FR.SLOTS[Math.floor(rand() * FR.SLOTS.length)].id;
    tier = tier || FR.rollTier(FR.anvilOdds(S.anvil.lvl), rand);
    const [lo, hi] = FR.itemLevelRange(S);
    const lvl = lo + Math.floor(rand() * (hi - lo + 1));
    const subs = {}, keys = Object.keys(FR.SUBSTATS), ti = FR.tierIdx(tier);
    for (let i = 0; i < FR.ITEM_SUBS[ti]; i++) {
      const k = keys[Math.floor(rand() * keys.length)];
      subs[k] = +((subs[k] || 0) + FR.SUBSTATS[k].per * (ti + 1) * (0.8 + rand() * 0.4)).toFixed(4);
    }
    return { slot, tier, lvl, subs };
  };
  // Wert eines Gegenstands für den Champion: Kampfkraft mit ihm minus Kampfkraft mit dem aktuellen
  FR.itemDelta = function (S, it) {
    const g = { ...S.gear, [it.slot]: it };
    return FR.teamPower(S, S.champ, g) - FR.teamPower(S);
  };
  FR.sellValue = (it) => Math.max(1, Math.round(FR.BAL.stageGoldBase * Math.pow(FR.BAL.stageGoldGrow, it.lvl - 1) * 0.05 * Math.sqrt(FR.ITEM_MULT[FR.tierIdx(it.tier)])));
  FR.forge = function (S, rand) {
    if (S.hammers <= 0 || S.pending) return null;
    S.hammers--;
    FR.quest(S, 'forge');
    const it = FR.makeItem(S, rand);
    S.pending = it;
    return it;
  };
  FR.equipPending = function (S) {
    const it = S.pending;
    if (!it) return null;
    const old = S.gear[it.slot];
    S.gear[it.slot] = it;
    S.pending = null;
    const g = old ? FR.sellValue(old) : 0;
    S.gold += g;
    return { old, gold: g };
  };
  FR.sellPending = function (S) {
    const it = S.pending;
    if (!it) return 0;
    const g = FR.sellValue(it);
    S.gold += g;
    S.pending = null;
    return g;
  };
  // Mehrfach schmieden: schwächere Teile werden verkauft, bei einem besseren wird angehalten
  FR.forgeAuto = function (S, max, rand) {
    let n = 0, gold = 0;
    while (n < max && S.hammers > 0 && !S.pending) {
      const it = FR.forge(S, rand);
      n++;
      if (FR.itemDelta(S, it) > 0) break;
      gold += FR.sellPending(S);
    }
    return { n, gold, found: S.pending };
  };

  // Amboss verbessern: Gold und Wartezeit, kein Baumeister nötig
  FR.anvilCost = (lvl) => Math.round(FR.BAL.anvilCost * Math.pow(FR.BAL.anvilCostGrow, lvl - 1));
  FR.anvilTime = (lvl) => Math.min(FR.BAL.anvilTimeMax, Math.round(FR.BAL.anvilTime * Math.pow(FR.BAL.anvilTimeGrow, lvl - 1)));
  FR.canUpgradeAnvil = (S) => S.anvil.lvl < FR.BAL.anvilMax && !(S.anvil.until > FR.now(S)) && S.gold >= FR.anvilCost(S.anvil.lvl);
  FR.upgradeAnvil = function (S) {
    if (!FR.canUpgradeAnvil(S)) return false;
    S.gold -= FR.anvilCost(S.anvil.lvl);
    S.anvil.start = FR.now(S);
    S.anvil.until = S.anvil.start + FR.anvilTime(S.anvil.lvl) * 1000;
    return true;
  };
  FR.anvilRemaining = (S) => Math.max(0, (S.anvil.until - FR.now(S)) / 1000);
  FR.speedupAnvil = function (S) {
    const rem = FR.anvilRemaining(S);
    if (rem <= 0) return false;
    const c = FR.speedupCost(rem);
    if (S.kronen < c) return false;
    S.kronen -= c;
    S.anvil.until = FR.now(S);
    FR.tick(S);
    return true;
  };

  // ---------- Stall: Eier und Begleiter ----------
  FR.eggOdds = (S, bonus) => FR.anvilOdds(1 + Math.round((S.buildings.stall.lvl - 1) * 1.6) + (bonus || 0) * 3);
  FR.addEgg = function (S, bonus) {
    const tier = FR.rollTier(FR.eggOdds(S, bonus), Math.random);
    S.eggs.push({ tier, species: FR.NATION_IDS[Math.floor(Math.random() * 5)] });
    return S.eggs[S.eggs.length - 1];
  };
  FR.hatchTime = (S, tier) => Math.round(FR.HATCH_MIN[FR.tierIdx(tier)] * 60 / (1 + 0.08 * (S.buildings.stall.lvl - 1)));
  FR.startHatch = function (S, i) {
    if (S.hatch || !S.eggs[i] || !FR.isUnlocked(S, 'stall')) return false;
    const e = S.eggs.splice(i, 1)[0];
    const t = FR.now(S);
    S.hatch = { ...e, start: t, until: t + FR.hatchTime(S, e.tier) * 1000 };
    return true;
  };
  FR.hatchRemaining = (S) => (S.hatch ? Math.max(0, (S.hatch.until - FR.now(S)) / 1000) : 0);
  FR.hatchDone = function (S) {
    const h = S.hatch;
    S.hatch = null;
    const p = { id: ++S.petSeq, species: h.species, tier: h.tier };
    S.pets.push(p);
    const cur = FR.activePet(S);
    if (!cur || FR.tierIdx(p.tier) > FR.tierIdx(cur.tier)) S.pet = p.id;
    return p;
  };
  FR.speedupHatch = function (S) {
    const rem = FR.hatchRemaining(S);
    if (rem <= 0) return false;
    const c = FR.speedupCost(rem);
    if (S.kronen < c) return false;
    S.kronen -= c;
    S.hatch.until = FR.now(S);
    FR.tick(S);
    return true;
  };
  FR.releasePet = function (S, id) {
    const i = S.pets.findIndex((p) => p.id === id);
    if (i < 0 || S.pet === id) return 0;
    const p = S.pets.splice(i, 1)[0];
    const g = Math.round(FR.stageReward(S.stage).gold * 0.5 * (FR.tierIdx(p.tier) + 1));
    S.gold += g;
    return g;
  };

  // ---------- Bündnis (im Prototyp mit Computer-Mitgliedern) ----------
  FR.allianceInfo = (S) => S.alliance && FR.ALLIANCES.find((a) => a.id === S.alliance.id);
  FR.allianceBonus = (S) => (S.alliance ? 0.1 : 0); // +10 % Gold aus der Mine für Bündnismitglieder
  FR.joinAlliance = function (S, id) {
    if (!FR.isUnlocked(S, 'buendnis')) return false;
    S.alliance = { id, week: null, myDmg: 0, attempts: FR.BAL.bossAttempts, claimed: [], bossHp: 0, joinedAt: FR.now(S), donated: 0 };
    FR.newWeek(S);
  };
  FR.leaveAlliance = function (S) { S.alliance = null; S.helps = []; };
  FR.bossOf = (S) => FR.BOSSES[FR.weekId(FR.now(S)) % FR.BOSSES.length];
  FR.newWeek = function (S) {
    const a = S.alliance;
    a.week = FR.weekId(FR.now(S));
    a.myDmg = 0; a.claimed = [];
    a.bossHp = Math.round(Math.max(20000, FR.estimateBossDamage(S) * 30));
  };
  FR.bossSide = function (S) {
    const side = FR.buildSide(S);
    const avgHp = side.units.reduce((s, u) => s + u.maxHp, 0) / Math.max(1, side.units.length);
    const boss = FR.bossOf(S);
    return { units: [{ heroId: 'boss', name: boss.name, role: 'tank', nation: boss.nation, tier: 'E', isBoss: true, maxHp: 1e12, atk: avgHp * 0.16, spd: 0.7, crit: 0.05, dodge: 0, ls: 0, dr: 0 }], specials: {} };
  };
  FR.bossBattle = (S, seed) => new FR.Battle(FR.buildSide(S), FR.bossSide(S), { seed: seed || FR.now(S), maxTime: 30, bossMode: true });
  FR.estimateBossDamage = (S) => FR.bossBattle(S, 7).runToEnd().damageDealt[0];
  // Schaden der anderen Mitglieder: wächst über die Woche, je nach Aktivität des Bündnisses
  FR.othersDamage = function (S) {
    const a = S.alliance, info = FR.allianceInfo(S);
    const t = FR.now(S), end = FR.weekEnd(t), start = end - 604800000;
    const frac = Math.min(1, (t - start) / 604800000);
    return Math.round(a.bossHp * 0.62 * info.activity * Math.pow(frac, 0.9));
  };
  FR.bossTotal = (S) => Math.min(S.alliance.bossHp, S.alliance.myDmg + FR.othersDamage(S));
  FR.BOSS_MILESTONES = [
    { pct: 25, kronen: 15, gold: 1, chests: 0 },
    { pct: 50, kronen: 25, gold: 2, chests: 1 },
    { pct: 75, kronen: 35, gold: 3, chests: 1 },
    { pct: 100, kronen: 60, gold: 5, chests: 2 },
  ];
  FR.attackBoss = function (S, battle) {
    const a = S.alliance;
    if (!a || a.attempts <= 0) return null;
    a.attempts--;
    const dmg = battle.damageDealt[0];
    a.myDmg += dmg;
    FR.quest(S, 'boss');
    return { dmg };
  };
  FR.claimMilestone = function (S, i) {
    const a = S.alliance, m = FR.BOSS_MILESTONES[i];
    if (!a || a.claimed.includes(i) || FR.bossTotal(S) < a.bossHp * m.pct / 100) return false;
    a.claimed.push(i);
    S.kronen += m.kronen;
    S.gold += Math.round(FR.stageReward(S.stage).gold * m.gold);
    S.chests.kampf += m.chests;
    return true;
  };
  FR.donate = function (S) {
    const a = S.alliance;
    const cost = Math.round(FR.stageReward(S.stage).gold * 0.5);
    if (!a || a.donated >= 3 || S.gold < cost) return false;
    S.gold -= cost;
    a.donated++;
    S.kronen += 3;
    return true;
  };
  FR.requestHelp = function (S, b) {
    const x = S.buildings[b];
    if (!S.alliance || !(x.until > FR.now(S)) || x.helped) return false;
    x.helped = true;
    const info = FR.allianceInfo(S);
    const n = Math.max(2, Math.round(3 + 5 * info.activity * Math.random()));
    for (let i = 0; i < n; i++) {
      S.helps.push({ b, at: FR.now(S) + (8 + Math.random() * 150) * 1000, who: FR.NPC_NAMES[Math.floor(Math.random() * FR.NPC_NAMES.length)] });
    }
    return n;
  };
  FR.allianceMembers = function (S) {
    const info = FR.allianceInfo(S);
    if (!info) return [];
    const rand = FR.rng(info.id.length * 977 + FR.weekId(FR.now(S)));
    const others = FR.othersDamage(S);
    const names = FR.NPC_NAMES.slice().sort(() => rand() - 0.5).slice(0, info.size - 1);
    const weights = names.map(() => 0.3 + rand());
    const ws = weights.reduce((a, b) => a + b, 0);
    const myPower = FR.teamPower(S);
    const list = names.map((n, i) => ({ name: n, dmg: Math.round(others * weights[i] / ws), power: Math.round(myPower * (0.5 + weights[i])) , me: false }));
    list.push({ name: 'Du', dmg: S.alliance.myDmg, power: myPower, me: true });
    return list.sort((a, b) => b.dmg - a.dmg);
  };

  // ---------- Arena: Spieler gegen gespeicherte Champions anderer Spieler ----------
  // Jeder Spieler hinterlegt einen "Verteidigungs-Stand" (Champion, Ausrüstungswerte, Begleiter) als JSON.
  // Angreifer kämpfen gegen diesen Stand; der Verteidiger muss dafür nicht online sein.
  // Im Prototyp liefert FR.ArenaServer Computer-Stände. In der Reddit-Version ersetzt Devvit-Redis diese Funktionen
  // (Hash "arena:snap:{userId}", sortierte Mengen "lb:arena", "lb:stage", "lb:power"), die Kampflogik bleibt gleich.
  FR.championSnapshot = function (S, name) {
    const side = FR.buildSide(S);
    return { name: name || S.playerName || 'Du', champ: S.champ, rating: S.arena.rating, stage: S.stage, power: Math.round(FR.teamPower(S)),
      side: JSON.parse(JSON.stringify(side)), at: FR.now(S) };
  };
  FR.snapshotSide = (snap) => JSON.parse(JSON.stringify(snap.side));

  FR.ArenaServer = {
    // Verteidigung hinterlegen (Reddit: redis.hSet + zAdd)
    publish(S) { S.arena.defense = FR.championSnapshot(S); return S.arena.defense; },
    // Drei Gegner rund um die eigene Wertung (Reddit: zRange um die eigene Wertung, Stände laden)
    opponents(S) {
      const power = Math.max(50, FR.teamPower(S));
      const rand = FR.rng(FR.weekId(FR.now(S)) * 31 + S.arena.wins * 7 + 3);
      return [0.82, 1.0, 1.18].map((f) => {
        const pool = FR.HEROES.filter((h) => h.tier !== 'E' || rand() < 0.3);
        const h = pool[Math.floor(rand() * pool.length)];
        const look = Math.min(3, Math.floor(rand() * 4));
        const u = { ...FR.baseStats(h.id, 1, 1), heroId: h.id, name: h.name, role: h.role, nation: h.nation, tier: h.tier, look };
        const units = [u];
        if (rand() < 0.6) { const sp = FR.NATION_IDS[Math.floor(rand() * 5)]; units.push(FR.petUnit({ species: sp, tier: FR.TIERS[Math.floor(rand() * 5)].id }, u)); }
        const raw = units.reduce((a, x) => a + FR.unitPower(x), 0);
        const k = (power * f) / raw;
        units.forEach((x) => { x.maxHp *= k; x.atk *= k; });
        const name = FR.NPC_NAMES[Math.floor(rand() * FR.NPC_NAMES.length)];
        const snap = { name, champ: h.id, rating: Math.round(S.arena.rating + (f - 1) * 400 + (rand() - 0.5) * 60), stage: Math.max(1, Math.round(S.stage * (0.8 + rand() * 0.4))),
          power: Math.round(power * f), side: { units, specials: {} }, bot: true };
        return { ...snap, factor: f, ids: units.map((x) => x.heroId), snap };
      });
    },
    // Bestenliste: kind = arena | stage | power. Liefert die Top 10 und den eigenen Platz (Reddit: zRevRange + zRevRank)
    leaderboard(S, kind) {
      const mine = { arena: S.arena.rating, stage: S.stage - 1, power: Math.round(FR.teamPower(S)) }[kind];
      const rand = FR.rng(FR.weekId(FR.now(S)) * 13 + { arena: 1, stage: 2, power: 3 }[kind]);
      const n = 60; // simulierte Spieler im Subreddit
      const rows = [];
      for (let i = 0; i < n; i++) {
        const q = Math.pow(rand(), 1.8); // wenige sehr starke, viele mittlere
        const v = kind === 'arena' ? 900 + q * 1300 : kind === 'stage' ? 1 + q * Math.max(60, mine * 1.6) : Math.max(50, mine) * (0.2 + q * 2.2);
        rows.push({ name: FR.NPC_NAMES[i % FR.NPC_NAMES.length] + (i >= FR.NPC_NAMES.length ? '_' + (Math.floor(i / FR.NPC_NAMES.length) + 1) : ''), v: Math.round(v),
          champ: FR.HEROES[Math.floor(rand() * FR.HEROES.length)].id });
      }
      rows.push({ name: 'Du', v: mine, champ: S.champ, me: true });
      rows.sort((x, y) => y.v - x.v || (x.me ? -1 : 1));
      rows.forEach((r, i) => (r.rank = i + 1));
      return { top: rows.slice(0, 10), me: rows.find((r) => r.me), total: rows.length };
    },
  };
  FR.arenaOpponents = (S) => FR.ArenaServer.opponents(S);
  FR.arenaResult = function (S, opp, win) {
    S.arena.tickets--;
    FR.quest(S, 'arena');
    if (win) {
      const gain = Math.round(16 * opp.factor + 4);
      S.arena.rating += gain; S.arena.wins++;
      S.kronen += 4;
      S.gold += Math.round(FR.stageReward(S.stage).gold * 0.6);
      return { gain };
    }
    S.arena.rating = Math.max(0, S.arena.rating - 10);
    return { gain: -10 };
  };
  FR.ARENA_RANKS = [[0, 'Bronze'], [1100, 'Silber'], [1250, 'Gold'], [1450, 'Platin'], [1700, 'Diamant'], [2000, 'Champion']];
  FR.arenaRank = (r) => FR.ARENA_RANKS.filter((x) => r >= x[0]).pop()[1];

  // ---------- Speichern ----------
  FR.KEY = 'fuenfReiche.v1';
  // Alter Spielstand (Team aus 5 Helden) -> ein Champion; stärkster Held wird Champion
  FR.migrate = function (S) {
    const t = FR.clock();
    const ids = Object.keys(S.heroes);
    S.champ = ids.sort((a, b) => FR.tierIdx(FR.HERO[b].tier) - FR.tierIdx(FR.HERO[a].tier) || S.heroes[b].lvl - S.heroes[a].lvl)[0];
    delete S.team;
    S.gear = {}; S.pending = null; S.autoSell = true; S.autoStop = 'SS';
    S.hammers = 60 + 3 * S.stage; S.hammerAt = t;
    const old = S.buildings.schmiede;
    S.anvil = { lvl: Math.min(10, old ? old.lvl : 1), until: 0, start: 0 };
    delete S.buildings.schmiede;
    S.buildings.stall = { lvl: 1, until: 0, start: 0 };
    S.eggs = []; S.hatch = null; S.pets = []; S.pet = null; S.petSeq = 0;
    if (S.seen) S.seen.tabs = S.seen.tabs.map((x) => (x === 'team' ? 'held' : x));
    S.v = 2;
    return S;
  };
  FR.save = function (S) { try { localStorage.setItem(FR.KEY, JSON.stringify(S)); } catch (e) { /* ohne Speicher spielbar */ } };
  FR.load = function () {
    try { const s = JSON.parse(localStorage.getItem(FR.KEY)); if (s && s.v === 1) FR.migrate(s); if (s && s.v === 2) return s; } catch (e) { /* neu starten */ }
    return null;
  };
})(typeof window !== 'undefined' ? window : globalThis);
