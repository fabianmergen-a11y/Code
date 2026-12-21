// Fünf Reiche: Profilbild, Rangliste aller Spieler, „Alles abholen“ und „Willkommen zurück“.
// Läuft im Browser und in Node, keine DOM-Zugriffe.
(function (root) {
  const FR = root.FR;
  const HOUR = 3600000;

  // =====================================================================
  // Profilbild: ein Held aus der Sammlung oder ein Begleiter, den man schon einmal hatte
  // pic = {k:'hero', id} oder {k:'pet', species, tier}; ohne Auswahl zeigt das Profil den aktuellen Champion
  // =====================================================================
  FR.prof = (S) => (S.prof = S.prof || { pic: null, top: 0 });
  const picOwned = (S, p) => (p.k === 'hero' ? !!S.heroes[p.id] : !!FR.petBook(S)[p.species + ':' + p.tier]);
  FR.picKey = (p) => (p.k === 'hero' ? 'hero:' + p.id : 'pet:' + p.species + ':' + p.tier);
  FR.picOf = function (key) {
    const [k, a, tier] = String(key).split(':');
    if (k === 'hero' && FR.HERO[a]) return { k, id: a };
    if (k === 'pet' && FR.PETS[a] && FR.TIERS.some((t) => t.id === tier)) return { k, species: a, tier };
    return null;
  };
  FR.profPic = function (S) {
    const p = FR.prof(S).pic;
    return p && picOwned(S, p) ? p : { k: 'hero', id: S.champ };
  };
  FR.setPic = function (S, key) {
    const p = FR.picOf(key);
    if (!p || !picOwned(S, p)) return false;
    FR.prof(S).pic = p;
    return true;
  };
  FR.picChoices = function (S) {
    const heroes = Object.keys(S.heroes).sort((a, b) => FR.tierIdx(FR.HERO[b].tier) - FR.tierIdx(FR.HERO[a].tier)).map((id) => ({ k: 'hero', id }));
    const pets = Object.keys(FR.petBook(S)).map((x) => FR.picOf('pet:' + x)).filter(Boolean).sort((a, b) => FR.tierIdx(b.tier) - FR.tierIdx(a.tier));
    return { heroes, pets };
  };

  // =====================================================================
  // Rangliste aller Spieler
  // Sie ordnet sich immer nach der aktuellen Kampfkraft (die Zahl oben links im Spiel).
  // Platz 1 bis 3 tragen überall einen goldenen, silbernen oder bronzenen Rahmen.
  // Server (Reddit): nach jeder Änderung zAdd auf lb:power und hSet prof:{userId} (Profilbild);
  // board = zRange der ersten Plätze und zRank für den eigenen. Im Prototyp spielen 99 Computer-Spieler mit,
  // die sich mit der Zeit nach der Kurve aus sim/multi.js entwickeln; ein Teil von ihnen hört früh auf.
  // =====================================================================
  FR.RANK_BOTS = 99;
  const A = ['Eisen', 'Glut', 'Nebel', 'Frost', 'Sturm', 'Runen', 'Kristall', 'Schatten', 'Donner', 'Silber', 'Wald', 'Drachen', 'Aschen'];
  const B = ['jan', 'hexe', 'wolf', 'falke', 'greta', 'knappe', '_Lena', 'rabe', 'meister', '77', 'mila', 'x'];
  const names = FR.NPC_NAMES.slice();
  for (let i = 0; i < A.length * B.length && names.length < FR.RANK_BOTS; i++) { const a = i % A.length, n = A[a] + B[(a * 5 + Math.floor(i / A.length)) % B.length]; if (!names.includes(n)) names.push(n); }

  FR.RANK_NAMES = names;

  // Kampagnenstufe eines Gratis-Spielers nach so vielen Stunden (Median der Simulation)
  const CURVE = [[0, 1], [0.05, 15], [0.27, 50], [26, 60], [53, 70], [149, 80], [391, 90], [686, 100], [1152, 110], [1584, 120], [2600, 135], [6000, 170]];
  function stageAt(h) {
    for (let i = 1; i < CURVE.length; i++) if (h <= CURVE[i][0]) { const [h0, s0] = CURVE[i - 1], [h1, s1] = CURVE[i]; return s0 + ((h - h0) / (h1 - h0)) * (s1 - s0); }
    return 170 + (h - 6000) / 150;
  }
  // Übliche Kampfkraft auf einer Stufe: so stark wie die Gegner dort
  const kr = FR.ROLES.krieger;
  const powerAt = (n) => { const f = FR.enemyFactor(n); return 1.3 * FR.unitPower({ ...kr, maxHp: kr.hp * f, atk: kr.atk * f, ls: 0 }) * (1 + 2 * Math.min(1, (n - 1) / 14)); };
  const BOTS = names.map((name, i) => {
    const r = FR.rng(5000 + i * 97), pace = 0.25 + 1.9 * Math.pow(r(), 2.2), head = Math.pow(r(), 2) * 30, quits = r() < 0.5, cap = 3 + r() * 70, mul = 0.85 + r() * 0.7;
    const arena = Math.round(880 + Math.pow(r(), 1.8) * 1200);
    const top = Math.min(6, Math.floor(1 + pace * 2.4 + r() * 1.5)), tier = FR.TIERS[Math.max(0, top - Math.floor(r() * 3))].id;
    let pic;
    if (r() < 0.28) pic = { k: 'pet', species: FR.NATION_IDS[Math.floor(r() * 5)], tier };
    else { const pool = FR.HEROES.filter((h) => h.tier === tier); pic = { k: 'hero', id: pool[Math.floor(r() * pool.length)].id }; }
    return { name, pace, head, cap: quits ? cap : Infinity, mul, arena, pic };
  });

  FR.RankServer = {
    // kind = power (die Rangliste) oder arena (Arena-Wertung); alle Spieler, der stärkste zuerst
    board(S, kind) {
      const h = Math.max(0, (FR.now(S) - (S.created || FR.now(S))) / HOUR), wk = FR.weekId(FR.now(S));
      const rows = BOTS.map((b, i) => {
        const st = Math.min(b.cap, stageAt((h + b.head) * b.pace));
        return { name: b.name, pic: b.pic, v: kind === 'arena' ? (st > 50 ? b.arena + ((i * 31 + wk * 17) % 40) : 0) : Math.round(powerAt(st) * b.mul) };
      }).filter((x) => x.v > 0);
      rows.push({ name: 'Du', pic: FR.profPic(S), me: true, v: kind === 'arena' ? S.arena.rating : Math.round(FR.teamPower(S)) });
      rows.sort((a, b) => b.v - a.v || (b.me ? 1 : 0) - (a.me ? 1 : 0));
      rows.forEach((x, i) => (x.rank = i + 1));
      return { rows, me: rows.find((x) => x.me), total: rows.length };
    },
  };
  // Plätze für Rahmen und Profilbilder; höchstens alle 20 Sekunden oder nach einer Änderung der eigenen Kampfkraft neu gerechnet
  let cache = null;
  FR.ranks = function (S) {
    const pw = Math.round(FR.teamPower(S)), t = FR.now(S), key = S.created + '|' + FR.picKey(FR.profPic(S)) + '|' + pw;
    if (!cache || cache.key !== key || Math.abs(t - cache.at) > 20000) {
      const b = FR.RankServer.board(S, 'power');
      cache = { key, at: t, rows: b.rows, of: Object.fromEntries(b.rows.map((x) => [x.name, x])), me: b.me, total: b.total };
    }
    return cache;
  };
  FR.playerCard = (S, name) => FR.ranks(S).of[name] || null; // {pic, rank} eines Spielers

  // =====================================================================
  // Alles abholen: Login-Serie, Aufgaben, Erfolge, Saison-Pass, Ereignis und Boss des Tages
  // =====================================================================
  const questsReady = (S) => FR.activeQuests(S).filter((q) => FR.questDone(S, q) && !S.questClaimed[q.id]);
  const SOURCES = [
    { id: 'login', name: 'Login-Serie', n: (S) => (S.login.claimed ? 0 : 1), take: (S) => { const r = FR.claimLogin(S); return r && r.hero ? [r.hero] : []; } },
    { id: 'pass', name: 'Saison-Pass', n: (S) => FR.passClaimable(S), take: (S) => FR.passClaimAll(S).map((r) => r.heroRes).filter(Boolean) },
    { id: 'event', name: 'Wochen-Ereignis',
      n: (S) => { if (!FR.isUnlocked(S, 'ereignis')) return 0; const e = FR.event(S), l = FR.EVENT_TASKS.filter((t) => !e.c[t.id]), r = l.filter((t) => FR.eventDone(S, t)); return r.length + (!e.bonus && r.length === l.length ? 1 : 0); },
      take: (S) => { FR.EVENT_TASKS.forEach((t) => FR.eventClaim(S, t.id)); FR.eventClaimBonus(S); return []; } },
    { id: 'daily', name: 'Boss des Tages', n: (S) => { const p = FR.isUnlocked(S, 'tagesboss') && FR.daily(S).prev; return p && !p.claimed ? 1 : 0; }, take: (S) => { FR.claimDaily(S); return []; } },
    { id: 'quests', name: 'Aufgaben',
      n: (S) => { const l = FR.activeQuests(S).filter((q) => !S.questClaimed[q.id]), r = questsReady(S); return r.length + (!S.questBonus && r.length === l.length ? 1 : 0); },
      take: (S) => { questsReady(S).forEach((q) => FR.claimQuest(S, q.id)); FR.claimQuestBonus(S); return []; } },
    { id: 'ach', name: 'Erfolge', n: (S) => FR.achClaimable(S), take: (S) => { for (const a of FR.achVisible(S)) while (FR.claimAch(S, a.id)); return []; } },
  ];
  FR.claimCount = (S) => SOURCES.reduce((a, x) => a + x.n(S), 0);
  const bag = (S) => ({ kronen: S.kronen, hammers: S.hammers, chests: S.chests.kampf, eggs: FR.eggTokens(S) + S.eggs.length }); // Eier: zum Öffnen und schon im Stall
  // liefert je Quelle, was sie gebracht hat, die Summe und neue Champions
  FR.claimAll = function (S) {
    const diff = (a, b) => Object.fromEntries(Object.keys(a).map((k) => [k, b[k] - a[k]]));
    const start = bag(S), rows = [], heroes = [];
    for (const x of SOURCES) {
      const n = x.n(S);
      if (!n) continue;
      const a = bag(S), h = x.take(S);
      heroes.push(...h);
      rows.push({ id: x.id, name: x.name, n, got: diff(a, bag(S)), heroes: h });
    }
    return { rows, heroes, sum: diff(start, bag(S)), n: rows.reduce((a, r) => a + r.n, 0) };
  };

  // =====================================================================
  // Willkommen zurück: was in der Abwesenheit passiert ist
  // =====================================================================
  FR.AWAY_MIN = 10; // Minuten, ab denen eine Pause als Abwesenheit zählt
  FR.awayTick = function (S) {
    const from = S.lastTick, ham = S.hammers, ev = FR.tick(S), min = (FR.now(S) - from) / 60000;
    if (min < FR.AWAY_MIN) return { ev, away: null };
    const fort = FR.isUnlocked(S, 'festung'), a = { min, gold: fort ? Math.floor(S.mineStored) : 0, full: fort && S.mineStored >= FR.mineCap(S) - 1, capH: FR.mineCapHours(S),
      hammers: Math.max(0, S.hammers - ham), chest: FR.freeChestReady(S), done: ev.filter((e) => e.type !== 'help') };
    return { ev, away: a.gold || a.hammers || a.chest || a.done.length ? a : null };
  };
  FR.awayCollect = function (S) {
    const r = { gold: FR.isUnlocked(S, 'festung') ? FR.collectMine(S) : 0, chest: FR.freeChestReady(S) };
    if (r.chest) FR.claimFreeChest(S);
    return r;
  };
})(typeof window !== 'undefined' ? window : globalThis);
