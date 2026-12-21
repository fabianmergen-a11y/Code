// Fünf Reiche: Boss des Tages (Subreddit-Rangliste) und Erfolge mit Belohnungen.
// Läuft im Browser und in Node (sim/balance.js), keine DOM-Zugriffe.
(function (root) {
  const FR = root.FR;

  // =====================================================================
  // Boss des Tages
  // Server: ein täglicher Post im Subreddit; Schaden je Spieler in einem
  // Sorted Set lb:daily:{Tag}, Rang und Belohnung am nächsten Tag abholbar.
  // Im Prototyp spielen 40 Computer-Spieler mit, ihr Schaden richtet sich
  // nach deiner eigenen Stärke, damit die Rangliste spannend bleibt.
  // =====================================================================
  const ui = FR.UNLOCKS.findIndex((u) => u.stage > 15); // Liste bleibt nach Stufe sortiert
  FR.UNLOCKS.splice(ui, 0, { id: 'tagesboss', stage: 15, name: 'Boss des Tages', icon: 'schwert', text: 'Jeden Tag ein Boss für das ganze Subreddit: drei Versuche, eine Schwäche des Tages und eine Rangliste mit Belohnung am nächsten Morgen.' });

  FR.DAILY_TRIES = 3;
  FR.DAILY_WEAK_BONUS = 0.3; // +30 % Angriff für Champion und Begleiter aus dem Reich der Schwäche
  FR.DAILY_RIVALS = 40;
  FR.DAILY_REWARDS = [
    { top: 1, kronen: 80, chests: 2 },
    { top: 3, kronen: 50, chests: 1 },
    { top: 10, kronen: 30, chests: 1 },
    { pct: 0.25, kronen: 20, chests: 0 },
    { pct: 0.5, kronen: 12, chests: 0 },
    { pct: 1, kronen: 6, chests: 0 },
  ];

  // Tageszahl in lokaler Zeit (passt zu FR.dayId)
  FR.dayNum = (t) => { const d = new Date(t); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
  FR.dailyOf = function (t) {
    const n = FR.dayNum(t);
    const boss = FR.BOSSES[n % FR.BOSSES.length];
    // Schwäche: ein anderes Reich als das des Bosses, wechselt täglich
    const others = FR.NATION_IDS.filter((x) => x !== boss.nation);
    return { n, boss, weak: others[Math.floor(n / FR.BOSSES.length) % others.length], end: (() => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(); })() };
  };
  FR.daily = function (S) {
    const t = FR.now(S), n = FR.dayNum(t);
    if (!S.daily) S.daily = { n: 0, tries: FR.DAILY_TRIES, best: 0, total: 0, ref: 0, prev: null };
    const d = S.daily;
    if (d.n !== n) {
      // Ergebnis von gestern festhalten, Belohnung ist heute abholbar
      if (d.n && d.best > 0) {
        const r = FR.dailyRank(S, d.n, d.best, d.ref);
        d.prev = { n: d.n, best: d.best, rank: r.rank, of: r.of, reward: FR.dailyReward(r.rank, r.of), claimed: false };
      } else if (d.prev && d.prev.claimed) d.prev = null;
      d.n = n; d.tries = FR.DAILY_TRIES; d.best = 0; d.total = 0; d.ref = 0;
    }
    return d;
  };
  FR.dailySide = function (S) {
    const side = FR.buildSide(S), day = FR.dailyOf(FR.now(S));
    side.units.forEach((u) => { if (u.nation === day.weak) { u.atk *= 1 + FR.DAILY_WEAK_BONUS; u.weak = true; } });
    return side;
  };
  FR.dailyBossSide = function (S) {
    const side = FR.buildSide(S), day = FR.dailyOf(FR.now(S));
    const avgHp = side.units.reduce((s, u) => s + u.maxHp, 0) / Math.max(1, side.units.length);
    return { units: [{ heroId: 'boss', name: day.boss.name, role: 'tank', nation: day.boss.nation, tier: 'E', isBoss: true, maxHp: 1e12, atk: avgHp * 0.18, spd: 0.75, crit: 0.05, dodge: 0, ls: 0, dr: 0 }], specials: {} };
  };
  FR.dailyBattle = (S, seed) => new FR.Battle(FR.dailySide(S), FR.dailyBossSide(S), { seed: seed || FR.now(S), maxTime: 30, bossMode: true });
  // Bezugsgröße für die Computer-Spieler: einmal am Tag beim ersten Kampf festgelegt
  FR.dailyRef = function (S) {
    const d = FR.daily(S);
    // ohne Schwäche-Bonus gerechnet: wer das passende Reich aufstellt, steigt in der Rangliste
    if (!d.ref) d.ref = Math.max(50, new FR.Battle(FR.buildSide(S), FR.dailyBossSide(S), { seed: 11, maxTime: 30, bossMode: true }).runToEnd().damageDealt[0]);
    return d.ref;
  };
  FR.dailyRivals = function (n, ref) {
    const rand = FR.rng(n * 7919 + 13);
    return Array.from({ length: FR.DAILY_RIVALS }, (_, i) => {
      // grob logarithmisch verteilt: wenige sehr starke, viele schwächere Spieler
      const f = Math.exp((rand() + rand() + rand() - 1.5) * 1.6) * (i < 3 ? 1.8 : 1);
      const all = FR.RANK_NAMES || FR.NPC_NAMES; // dieselben Spieler wie in der Rangliste
      return { name: all[(i * 7 + n * 3) % all.length], dmg: Math.round(ref * f) };
    });
  };
  FR.dailyBoard = function (S) {
    const d = FR.daily(S);
    const ref = d.ref || FR.dailyRef(S);
    const list = FR.dailyRivals(d.n, ref).map((x) => ({ ...x, me: false }));
    list.push({ name: 'Du', dmg: d.best, me: true });
    // Spieler, die noch nicht angegriffen haben, stehen unten
    return list.sort((a, b) => b.dmg - a.dmg).map((x, i) => ({ ...x, rank: i + 1 }));
  };
  FR.dailyRank = function (S, n, best, ref) {
    const rivals = FR.dailyRivals(n, ref || best);
    return { rank: 1 + rivals.filter((x) => x.dmg > best).length, of: rivals.length + 1 };
  };
  FR.dailyReward = function (rank, of) {
    const r = FR.DAILY_REWARDS.find((x) => (x.top ? rank <= x.top : rank <= Math.ceil(of * x.pct)));
    return { kronen: r.kronen, chests: r.chests };
  };
  FR.dailyCommunity = (S) => FR.dailyBoard(S).reduce((a, x) => a + x.dmg, 0);
  FR.attackDaily = function (S, battle) {
    const d = FR.daily(S);
    if (d.tries <= 0) return null;
    FR.dailyRef(S);
    d.tries--;
    const dmg = battle.damageDealt[0];
    const rec = dmg > d.best;
    d.best = Math.max(d.best, dmg);
    d.total += dmg;
    FR.quest(S, 'tagesboss');
    const me = FR.dailyBoard(S).find((x) => x.me);
    return { dmg, rec, rank: me.rank, of: FR.DAILY_RIVALS + 1 };
  };
  FR.claimDaily = function (S) {
    const d = FR.daily(S), p = d.prev;
    if (!p || p.claimed) return null;
    p.claimed = true;
    S.kronen += p.reward.kronen;
    S.chests.kampf += p.reward.chests;
    return p;
  };

  // =====================================================================
  // Erfolge: dauerhafte Ziele in Stufen, jede Stufe einmal Kronen
  // =====================================================================
  FR.stats = (S) => (S.stats = S.stats || {});
  const st = (k) => (S) => FR.stats(S)[k] || 0;
  FR.ACH_KRONEN = [10, 20, 40, 70, 120, 200];
  FR.ACHIEVEMENTS = [
    { id: 'stufe', name: 'Eroberer', unit: 'Stufen geschafft', val: (S) => S.stage - 1, goals: [10, 25, 50, 100, 200, 400] },
    { id: 'siege', name: 'Kriegsherr', unit: 'Kämpfe gewonnen', val: st('win'), goals: [25, 100, 500, 2000, 8000] },
    { id: 'schmied', name: 'Meisterschmied', unit: 'Teile geschmiedet', val: st('forge'), goals: [50, 250, 1000, 5000, 20000] },
    { id: 'truhen', name: 'Schatzjäger', unit: 'Truhen geöffnet', val: st('chest'), goals: [10, 50, 200, 800] },
    { id: 'helden', name: 'Sammler', unit: 'Helden im Besitz', val: (S) => Object.keys(S.heroes).length, goals: [5, 10, 15, 20, 25, 30] },
    { id: 'ruestung', name: 'Glanzrüstung', unit: 'Rüstungs-Look erreicht', val: (S) => FR.gearLook(S.gear), goals: [1, 2, 3, 4, 5, 6], fmt: (v) => ['Grundbild', 'B', 'A', 'S', 'SS', 'SS+', 'Elite'][v] },
    { id: 'tiere', name: 'Tierfreund', unit: 'Einträge im Begleiter-Buch', val: (S) => Object.keys(FR.petBook(S)).length, goals: [3, 8, 15, 25, 35], needs: 'stall' },
    { id: 'fusion', name: 'Verschmelzer', unit: 'Begleiter verschmolzen', val: st('fuse'), goals: [1, 5, 20, 50], needs: 'stall' },
    { id: 'amboss', name: 'Hammerwerk', unit: 'Amboss-Stufe', val: (S) => S.anvil.lvl, goals: [5, 10, 20, 30, 40] },
    { id: 'arena', name: 'Gladiator', unit: 'Arena-Siege', val: (S) => S.arena.wins || 0, goals: [5, 25, 100, 400], needs: 'arena' },
    { id: 'bosse', name: 'Bossbezwinger', unit: 'Boss-Angriffe', val: (S) => st('boss')(S) + st('tagesboss')(S), goals: [5, 25, 100, 300], needs: 'tagesboss' },
    { id: 'treue', name: 'Treue', unit: 'Tage Login-Serie', val: st('loginMax'), goals: [3, 7, 14, 28] },
  ];
  FR.achLevel = (S, a) => (S.ach = S.ach || {})[a.id] || 0; // abgeholte Stufen
  FR.achReached = (S, a) => a.goals.filter((g) => a.val(S) >= g).length;
  FR.achVisible = (S) => FR.ACHIEVEMENTS.filter((a) => !a.needs || FR.isUnlocked(S, a.needs));
  FR.achClaimable = (S) => FR.achVisible(S).reduce((n, a) => n + Math.max(0, FR.achReached(S, a) - FR.achLevel(S, a)), 0);
  FR.claimAch = function (S, id) {
    const a = FR.ACHIEVEMENTS.find((x) => x.id === id);
    if (!a) return null;
    const lv = FR.achLevel(S, a);
    if (FR.achReached(S, a) <= lv) return null;
    const kronen = FR.ACH_KRONEN[Math.min(lv, FR.ACH_KRONEN.length - 1)];
    S.ach[a.id] = lv + 1;
    S.kronen += kronen;
    return { kronen, level: lv + 1, goal: a.goals[lv] };
  };

  // Zähler aus den normalen Aktionen
  const quest = FR.quest;
  FR.quest = function (S, id, n) {
    quest(S, id, n);
    const s = FR.stats(S);
    s[id] = (s[id] || 0) + (n || 1);
  };
  const fusePet = FR.fusePet;
  FR.fusePet = function (S, id) {
    const r = fusePet(S, id);
    if (r) FR.stats(S).fuse = (FR.stats(S).fuse || 0) + 1;
    return r;
  };
  const tick = FR.tick;
  FR.tick = function (S) {
    const done = tick(S);
    FR.daily(S);
    const s = FR.stats(S);
    s.loginMax = Math.max(s.loginMax || 0, (S.login && S.login.streak) || 0);
    return done;
  };
})(typeof window !== 'undefined' ? window : globalThis);
