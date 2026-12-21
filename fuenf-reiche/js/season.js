// Fünf Reiche – Saison-Pass, Wochen-Ereignis, Ausrüstungs-Sets und Begleiter verschmelzen
(function (G) {
  const FR = G.FR;
  const EPOCH = Date.UTC(2024, 0, 1);
  const DAY = 86400000;

  // =====================================================================
  // Ausrüstungs-Sets: Jedes Teil gehört zu einem Reich. Mehrere Teile desselben Reichs geben einen Bonus.
  // Es zählt die höchste erreichte Schwelle (2/4/6/8 Teile). Zwei Sets gleichzeitig sind möglich (z. B. 4 + 4).
  // =====================================================================
  FR.SET_BONUS = {
    eisen: { 2: { hp: 0.05 }, 4: { hp: 0.10, dr: 0.03 }, 6: { hp: 0.16, dr: 0.05 }, 8: { hp: 0.24, dr: 0.08 } },
    glut:  { 2: { atk: 0.05 }, 4: { atk: 0.10 }, 6: { atk: 0.16 }, 8: { atk: 0.24 } },
    nebel: { 2: { crit: 0.04 }, 4: { crit: 0.07, dodge: 0.02 }, 6: { crit: 0.11, dodge: 0.04 }, 8: { crit: 0.16, dodge: 0.06 } },
    frost: { 2: { ls: 0.03 }, 4: { ls: 0.06, hp: 0.04 }, 6: { ls: 0.09, hp: 0.07 }, 8: { ls: 0.13, hp: 0.10 } },
    sturm: { 2: { spd: 0.04 }, 4: { spd: 0.07 }, 6: { spd: 0.11 }, 8: { spd: 0.16 } },
  };
  FR.SET_STEPS = [2, 4, 6, 8];
  FR.SET_EVENT_SHARE = 0.3; // Anteil geschmiedeter Teile aus dem Reich der Woche
  FR.setCounts = function (gear) {
    const c = {};
    for (const k in gear || {}) { const it = gear[k]; if (it && it.set) c[it.set] = (c[it.set] || 0) + 1; }
    return c;
  };
  FR.setStep = (n) => FR.SET_STEPS.filter((s) => n >= s).pop() || 0;
  FR.setBonus = function (gear) {
    const out = {}, c = FR.setCounts(gear);
    for (const n in c) {
      const st = FR.setStep(c[n]);
      if (!st) continue;
      for (const [k, v] of Object.entries(FR.SET_BONUS[n][st])) out[k] = (out[k] || 0) + v;
    }
    return Object.keys(out).length ? out : null;
  };
  const makeItem = FR.makeItem;
  FR.makeItem = function (S, rand, slot, tier) {
    rand = rand || Math.random;
    const it = makeItem(S, rand, slot, tier);
    const ev = FR.eventOf(S);
    it.set = rand() < FR.SET_EVENT_SHARE ? ev.realm : FR.NATION_IDS[Math.floor(rand() * 5)];
    return it;
  };
  // ältere Teile ohne Reich bekommen einmalig eins
  FR.migrateSets = function (S) {
    if (S.setsV) return;
    for (const k in S.gear || {}) if (S.gear[k] && !S.gear[k].set) S.gear[k].set = FR.NATION_IDS[Math.floor(Math.random() * 5)];
    if (S.pending && !S.pending.set) S.pending.set = FR.NATION_IDS[Math.floor(Math.random() * 5)];
    S.setsV = 1;
  };

  // Set-Bonus und Reich der Woche wirken auf die Champion-Werte
  const heroStats = FR.heroStats;
  FR.heroStats = function (S, id, gear) {
    let st = heroStats(S, id, gear);
    const g = gear === undefined ? (id === S.champ ? S.gear : {}) : gear;
    st = FR.applyBonus(st, FR.setBonus(g));
    if (FR.isUnlocked(S, 'ereignis') && FR.HERO[id].nation === FR.eventOf(S).realm) st = FR.applyBonus(st, FR.EVENT_REALM_BONUS);
    return st;
  };

  // =====================================================================
  // Wochen-Ereignis: jede Woche ein Reich der Woche und eine Besonderheit, dazu vier Ereignis-Aufgaben
  // =====================================================================
  FR.EVENT_REALM_BONUS = { hp: 0.15, atk: 0.15 };
  FR.EVENT_MODS = [
    { id: 'eier',     name: 'Tierwoche',      text: 'Doppelt so oft folgt dir nach einem Sieg ein wildes Tier.' },
    { id: 'gold',     name: 'Goldrausch',     text: '+50 % Gold aus Kampagnen-Siegen.' },
    { id: 'schmiede', name: 'Schmiedewoche',  text: 'Umschmieden kostet nur die Hälfte der Hämmer.' },
    { id: 'ruhm',     name: 'Ruhmeswoche',    text: '+50 % Saison-Punkte, auch das Tageslimit steigt um die Hälfte.' },
  ];
  FR.EVENT_TASKS = [
    { id: 'siege',  text: 'Gewinne 40 Kampagnen-Kämpfe',                    goal: 40,  reward: { chests: 2 } },
    { id: 'reich',  text: 'Gewinne 20 Kämpfe mit einem Champion aus REICH', goal: 20,  reward: { kronen: 150 } },
    { id: 'schmied', text: 'Schmiede 300 Gegenstände',                      goal: 300, reward: { hammers: 120 } },
    { id: 'truhen', text: 'Öffne 10 Truhen oder Ei-Truhen',                 goal: 10,  reward: { eggs: 1 } },
  ];
  FR.EVENT_BONUS = { nest: 'selten', kronen: 50 }; // alle vier Aufgaben erledigt
  FR.eventOf = function (S) {
    const w = FR.weekId(FR.now(S));
    return { week: w, realm: FR.NATION_IDS[((w % 5) + 5) % 5], mod: FR.EVENT_MODS[((w % 4) + 4) % 4], end: FR.weekEnd(FR.now(S)) };
  };
  FR.eventModOn = (S, id) => FR.isUnlocked(S, 'ereignis') && FR.eventOf(S).mod.id === id;
  FR.event = function (S) {
    const w = FR.weekId(FR.now(S));
    if (!S.event || S.event.week !== w) S.event = { week: w, p: {}, c: {}, bonus: false };
    return S.event;
  };
  FR.eventTaskText = (S, t) => t.text.replace('REICH', FR.NATIONS[FR.eventOf(S).realm].name);
  FR.eventDone = (S, t) => (FR.event(S).p[t.id] || 0) >= t.goal;
  FR.eventClaim = function (S, id) {
    const e = FR.event(S), t = FR.EVENT_TASKS.find((x) => x.id === id);
    if (!t || e.c[id] || !FR.eventDone(S, t)) return null;
    e.c[id] = true;
    return FR.grantReward(S, t.reward);
  };
  FR.eventBonusReady = (S) => { const e = FR.event(S); return !e.bonus && FR.EVENT_TASKS.every((t) => e.c[t.id]); };
  FR.eventClaimBonus = function (S) {
    if (!FR.eventBonusReady(S)) return null;
    FR.event(S).bonus = true;
    return FR.grantReward(S, FR.EVENT_BONUS);
  };
  FR.eventClaimable = (S) => FR.isUnlocked(S, 'ereignis') && (FR.EVENT_TASKS.some((t) => FR.eventDone(S, t) && !FR.event(S).c[t.id]) || FR.eventBonusReady(S));

  // Besonderheiten der Woche
  const resolveStage = FR.resolveStage;
  FR.resolveStage = function (S, battle, rand) {
    rand = rand || Math.random;
    const r = resolveStage(S, battle, rand);
    if (r.win && r.reward && FR.eventModOn(S, 'gold')) { const g = Math.round(r.reward.gold * 0.5); S.gold += g; r.reward = { ...r.reward, gold: r.reward.gold + g }; }
    if (r.win && !r.wildEgg && FR.eventModOn(S, 'eier') && FR.isUnlocked(S, 'stall') && rand() < FR.WILD_EGG) { S.chests.ei = FR.eggTokens(S) + 1; r.wildEgg = true; }
    return r;
  };
  const rerollCost = FR.rerollCost;
  FR.rerollCost = function (it, lock, S) {
    const c = rerollCost(it, lock);
    const st = S || FR._S;
    if (st && FR.eventModOn(st, 'schmiede')) c.hammers = Math.ceil(c.hammers / 2);
    return c;
  };
  // FR.reroll kennt den Spielstand; für die Kostenberechnung kurz merken
  const reroll = FR.reroll;
  FR.reroll = function (S, slot, lock, rand) { FR._S = S; try { return reroll(S, slot, lock, rand); } finally { FR._S = null; } };

  // =====================================================================
  // Saison-Pass: 30 Tage, 30 Stufen. Gratis-Spur für alle, Königs-Spur nach Kauf (rückwirkend abholbar).
  // Punkte aus normalem Spielen, mit Tageslimit, damit niemand in zwei Tagen durch ist.
  // =====================================================================
  FR.SEASON_DAYS = 30;
  FR.PASS_LEVELS = 30;
  FR.PASS_XP = 300;        // Punkte je Stufe
  FR.PASS_DAY_CAP = 450;   // höchstens so viele Punkte pro Tag
  FR.PASS_PRICE = 500;     // Reddit-Gold (simuliert)
  FR.PASS_POINTS = { win: 15, boss: 25, tagesboss: 20, arena: 15, chest: 15, forge: 0.5, level: 5, build: 20 };
  FR.seasonId = (t) => Math.floor((t - EPOCH) / (FR.SEASON_DAYS * DAY));
  FR.seasonEnd = (t) => EPOCH + (FR.seasonId(t) + 1) * FR.SEASON_DAYS * DAY;
  FR.passFree = function (l) {
    if (l === 30) return { chests: 3, kronen: 100 };
    if (l % 10 === 0) return { chests: 2 };
    if (l % 5 === 0) return { eggs: 1 };
    if (l % 3 === 0) return { kronen: 15 };
    return { hammers: 40 };
  };
  FR.passPrem = function (l) {
    if (l === 30) return { hero: 'SS+' };
    if (l === 15) return { hero: 'SS' };
    if (l % 10 === 0) return { nest: 'legende' };
    if (l % 5 === 0) return { chests: 2 };
    if (l % 2 === 0) return { kronen: 40 };
    return { hammers: 100 };
  };
  FR.pass = function (S) {
    const t = FR.now(S), sid = FR.seasonId(t), day = Math.floor((t - EPOCH) / DAY);
    if (!S.pass || S.pass.season !== sid) S.pass = { season: sid, xp: 0, day, dayXp: 0, free: {}, prem: {}, premium: false };
    if (S.pass.day !== day) { S.pass.day = day; S.pass.dayXp = 0; }
    return S.pass;
  };
  FR.passMul = (S) => (FR.eventModOn(S, 'ruhm') ? 1.5 : 1);
  FR.passCap = (S) => FR.PASS_DAY_CAP * FR.passMul(S);
  FR.passLevel = (S) => Math.min(FR.PASS_LEVELS, Math.floor(FR.pass(S).xp / FR.PASS_XP));
  FR.passAddXp = function (S, n) {
    if (!FR.isUnlocked(S, 'pass')) return 0;
    const p = FR.pass(S);
    const add = Math.max(0, Math.min(n * FR.passMul(S), FR.passCap(S) - p.dayXp, FR.PASS_LEVELS * FR.PASS_XP - p.xp));
    p.xp += add; p.dayXp += add;
    return add;
  };
  FR.passCanClaim = (S, track, l) => { const p = FR.pass(S); return l <= FR.passLevel(S) && !p[track][l] && (track === 'free' || p.premium); };
  FR.passClaim = function (S, track, l) {
    if (!FR.passCanClaim(S, track, l)) return null;
    FR.pass(S)[track][l] = true;
    return FR.grantReward(S, track === 'free' ? FR.passFree(l) : FR.passPrem(l));
  };
  FR.passClaimAll = function (S) {
    const out = [];
    for (let l = 1; l <= FR.passLevel(S); l++) for (const tr of ['free', 'prem']) { const r = FR.passClaim(S, tr, l); if (r) out.push(r); }
    return out;
  };
  FR.passClaimable = (S) => {
    if (!FR.isUnlocked(S, 'pass')) return 0;
    let n = 0;
    for (let l = 1; l <= FR.passLevel(S); l++) for (const tr of ['free', 'prem']) if (FR.passCanClaim(S, tr, l)) n++;
    return n;
  };
  FR.buyPass = function (S) {
    const p = FR.pass(S);
    if (p.premium) return false;
    p.premium = true;
    S.spentReal += FR.PASS_PRICE;
    return true;
  };
  const buyPack = FR.buyPack;
  FR.buyPack = (S, id) => (id === 'pass' ? FR.buyPass(S) : buyPack(S, id));

  // Belohnung gutschreiben; liefert, was es gab (für die Anzeige)
  FR.grantReward = function (S, rw) {
    const r = { ...rw };
    if (rw.kronen) S.kronen += rw.kronen;
    if (rw.hammers) S.hammers += rw.hammers;
    if (rw.chests) S.chests.kampf += rw.chests;
    if (rw.eggs) S.chests.ei = FR.eggTokens(S) + rw.eggs;
    if (rw.nest) { const egg = { tier: FR.rollTier(FR.nestOdds(S, rw.nest), Math.random), species: FR.NATION_IDS[Math.floor(Math.random() * 5)] }; S.eggs.push(egg); r.egg = egg; }
    if (rw.hero) r.heroRes = FR.grantTierHero(S, rw.hero);
    return r;
  };
  FR.rewardText = function (rw) {
    const a = [];
    if (rw.kronen) a.push(rw.kronen + ' Kronen');
    if (rw.hammers) a.push(rw.hammers + ' Hämmer');
    if (rw.chests) a.push(rw.chests + (rw.chests > 1 ? ' Kampftruhen' : ' Kampftruhe'));
    if (rw.eggs) a.push(rw.eggs + (rw.eggs > 1 ? ' Kampf-Eier' : ' Kampf-Ei'));
    if (rw.nest) a.push(FR.NESTS[rw.nest].name);
    if (rw.hero) a.push(FR.tier(rw.hero).name + '-Champion');
    return a.join(', ');
  };

  // Punkte und Ereignis-Fortschritt aus den normalen Aktionen
  const quest = FR.quest;
  FR.quest = function (S, id, n) {
    quest(S, id, n);
    n = n || 1;
    if (FR.PASS_POINTS[id]) FR.passAddXp(S, FR.PASS_POINTS[id] * n);
    if (FR.isUnlocked(S, 'ereignis')) {
      const p = FR.event(S).p, add = (k) => (p[k] = (p[k] || 0) + n);
      if (id === 'win') { add('siege'); if (FR.HERO[S.champ].nation === FR.eventOf(S).realm) add('reich'); }
      if (id === 'forge') add('schmied');
      if (id === 'chest') add('truhen');
    }
  };

  // =====================================================================
  // Begleiter verschmelzen: gleiche Tierart und Seltenheit -> eine Stufe höher
  // =====================================================================
  FR.FUSE_NEED = [3, 3, 3, 3, 3, 5]; // C..SS+ (Elite nur aus fünf SS+)
  FR.fuseNeed = (tier) => FR.FUSE_NEED[FR.tierIdx(tier)] || 0;
  FR.fuseMates = (S, id) => {
    const p = S.pets.find((x) => x.id === id);
    if (!p) return [];
    return S.pets.filter((x) => x.id !== id && x.species === p.species && x.tier === p.tier).sort((a, b) => (a.id === S.pet) - (b.id === S.pet));
  };
  FR.canFuse = (S, id) => { const p = S.pets.find((x) => x.id === id); return !!p && FR.fuseNeed(p.tier) > 0 && FR.fuseMates(S, id).length >= FR.fuseNeed(p.tier) - 1; };
  FR.fusePet = function (S, id) {
    if (!FR.canFuse(S, id)) return null;
    const p = S.pets.find((x) => x.id === id);
    const used = [p].concat(FR.fuseMates(S, id).slice(0, FR.fuseNeed(p.tier) - 1));
    const wasActive = used.some((x) => x.id === S.pet);
    S.pets = S.pets.filter((x) => !used.includes(x));
    const tier = FR.TIERS[FR.tierIdx(p.tier) + 1].id;
    const isNew = !FR.petBook(S)[p.species + ':' + tier];
    const np = { id: ++S.petSeq, species: p.species, tier };
    S.pets.push(np);
    FR.petBook(S);
    const cur = FR.activePet(S);
    if (wasActive || !cur || FR.tierIdx(np.tier) > FR.tierIdx(cur.tier)) S.pet = np.id;
    return { pet: np, used: used.length, isNew };
  };

  // Zustand anlegen und alte Spielstände ergänzen
  const tick = FR.tick;
  FR.tick = function (S) {
    FR.migrateSets(S);
    const done = tick(S);
    FR.pass(S); FR.event(S);
    return done;
  };
})(typeof window !== 'undefined' ? window : globalThis);
