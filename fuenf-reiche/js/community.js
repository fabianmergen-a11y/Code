// Fünf Reiche – Gemeinschaft: Gemeinschaftsziel des Subreddits, Freunde und Geschenke, Teilen auf Reddit,
// Bündnisse mit Gründung, Anführer und Rängen.
// Im Prototyp sind die anderen Spieler simuliert. Für Reddit (Devvit) werden die mit "Server:" markierten Stellen
// durch Redis-Aufrufe ersetzt; die Regeln bleiben gleich.
(function (G) {
  const FR = G.FR;
  const DAY = 86400000, WEEK = 7 * DAY;
  const dnum = (t) => Math.floor(t / DAY); // Tageszahl für Zufalls-Seeds

  // ---------- Grundzustand ----------
  FR.comm = function (S) {
    if (!S.comm) S.comm = { week: null, pts: 0, claimed: [], day: null, friends: [], giftsGot: 0, borrowDay: null, borrow: null, feed: [], liked: [], helped: 0 };
    const c = S.comm, t = FR.now(S);
    if (c.week !== FR.weekId(t)) { c.week = FR.weekId(t); c.pts = 0; c.claimed = []; }
    if (c.day !== S.day) {
      c.day = S.day; c.giftsGot = 0; c.helped = 0;
      const rand = FR.rng(dnum(t) * 7 + c.friends.length);
      c.friends.forEach((f) => { f.sent = false; f.giftIn = f.giftIn || rand() < 0.6; });
    }
    return c;
  };

  // ---------- Gemeinschaftsziel (ganzes Subreddit, wöchentlich) ----------
  FR.COMM_TARGET = 2000000; // Punkte, die das Subreddit pro Woche gemeinsam sammeln soll
  FR.COMM_MIN = 60;         // eigener Mindestbeitrag, um Belohnungen abzuholen
  FR.COMM_POINTS = { win: 10, boss: 10, tagesboss: 10, arena: 10, chest: 5, forge: 1, build: 5, level: 1 };
  FR.COMM_GOALS = [
    { name: 'Der Weltenfresser', text: 'Ein Drache aus der Tiefe bedroht alle fünf Reiche.' },
    { name: 'Die Flutkrone',     text: 'Eine Sturmflut rollt auf die Küsten zu.' },
    { name: 'Der Aschenkönig',   text: 'Aus der Ascheebene marschiert ein Heer ohne Ende.' },
    { name: 'Die Frostnacht',    text: 'Der Winter will nicht mehr gehen.' },
  ];
  FR.COMM_MILES = [
    { pct: 25, text: '30 Hämmer', hammers: 30 },
    { pct: 50, text: '2 Kampftruhen', chests: 2 },
    { pct: 75, text: 'ein Kampf-Ei', egg: 1 },
    { pct: 100, text: '200 Kronen und 3 Kampftruhen', kronen: 200, chests: 3 },
  ];
  FR.commGoal = (S) => FR.COMM_GOALS[FR.weekId(FR.now(S)) % FR.COMM_GOALS.length];
  // Server: Summe aller Beiträge des Subreddits (Redis INCRBY auf "comm:{woche}")
  FR.commTotal = function (S) {
    const c = FR.comm(S), t = FR.now(S);
    const start = FR.weekEnd(t) - WEEK, frac = Math.min(1, Math.max(0, (t - start) / WEEK));
    const act = 0.95 + FR.rng(c.week * 17)() * 0.25; // manche Wochen ist das Subreddit fleißiger
    return Math.min(FR.COMM_TARGET, Math.round(FR.COMM_TARGET * act * Math.pow(frac, 0.85)) + c.pts);
  };
  FR.commAdd = function (S, id, n) {
    const p = FR.COMM_POINTS[id];
    if (p) FR.comm(S).pts += p * (n || 1);
  };
  FR.commClaim = function (S, i) {
    const c = FR.comm(S), m = FR.COMM_MILES[i];
    if (!m || c.claimed.includes(i) || c.pts < FR.COMM_MIN || FR.commTotal(S) < FR.COMM_TARGET * m.pct / 100) return false;
    c.claimed.push(i);
    if (m.hammers) S.hammers += m.hammers;
    if (m.chests) S.chests.kampf += m.chests;
    if (m.kronen) S.kronen += m.kronen;
    if (m.egg) S.chests.ei = (S.chests.ei || 0) + m.egg;
    return true;
  };
  // Beiträge laufen über die täglichen Aufgaben-Zähler
  const quest = FR.quest;
  FR.quest = function (S, id, n) { quest(S, id, n); FR.commAdd(S, id, n); };

  // ---------- Freunde und Geschenke ----------
  FR.FRIEND_MAX = 20;
  FR.GIFT_HAMMERS = 5;
  FR.GIFT_GOT_MAX = 10;
  // Server: Vorschläge aus aktiven Spielern ähnlicher Stärke
  FR.friendSuggestions = function (S) {
    const c = FR.comm(S), have = new Set(c.friends.map((f) => f.name));
    const rand = FR.rng(dnum(FR.now(S)) * 3 + 11);
    const names = FR.NPC_NAMES.filter((n) => !have.has(n)).sort(() => rand() - 0.5).slice(0, 3);
    return names.map((name) => ({ name, champ: FR.HEROES[Math.floor(rand() * FR.HEROES.length)].id, f: 0.6 + rand() * 0.8 }));
  };
  FR.addFriend = function (S, name) {
    const c = FR.comm(S);
    if (c.friends.length >= FR.FRIEND_MAX || c.friends.some((f) => f.name === name)) return false;
    const sug = FR.friendSuggestions(S).find((x) => x.name === name);
    if (!sug) return false;
    c.friends.push({ name, champ: sug.champ, f: sug.f, sent: false, giftIn: false, since: FR.now(S) });
    return true;
  };
  FR.removeFriend = function (S, name) { const c = FR.comm(S); c.friends = c.friends.filter((f) => f.name !== name); };
  // Geschenk senden kostet nichts; Freunde schenken oft zurück
  FR.sendGift = function (S, name) {
    const c = FR.comm(S), f = c.friends.find((x) => x.name === name);
    if (!f || f.sent) return false;
    f.sent = true;
    if (!f.giftIn && Math.random() < 0.5) f.giftIn = true;
    return true;
  };
  FR.sendAllGifts = function (S) { return FR.comm(S).friends.filter((f) => FR.sendGift(S, f.name)).length; };
  FR.takeGift = function (S, name) {
    const c = FR.comm(S), f = c.friends.find((x) => x.name === name);
    if (!f || !f.giftIn || c.giftsGot >= FR.GIFT_GOT_MAX) return false;
    f.giftIn = false; c.giftsGot++;
    S.hammers += FR.GIFT_HAMMERS;
    return true;
  };
  FR.takeAllGifts = function (S) { return FR.comm(S).friends.filter((f) => f.giftIn && FR.takeGift(S, f.name)).length; };
  // Champion eines Freundes leihen: kämpft im nächsten Kampagnenkampf mit (einmal am Tag)
  FR.friendUnit = function (S, f) {
    const h = FR.HERO[f.champ];
    const u = { ...FR.baseStats(f.champ, 1, 1), heroId: f.champ, name: h.name + ' (' + f.name + ')', role: h.role, nation: h.nation, tier: h.tier, look: 0, friend: true };
    const k = (Math.max(50, FR.teamPower(S)) * 0.45 * f.f) / FR.unitPower(u);
    u.maxHp *= k; u.atk *= k;
    return u;
  };
  FR.borrowChamp = function (S, name) {
    const c = FR.comm(S), f = c.friends.find((x) => x.name === name);
    if (!f || c.borrowDay === S.day) return false;
    c.borrowDay = S.day;
    c.borrow = { name: f.name, champ: f.champ, f: f.f };
    return true;
  };
  FR.fightStage = function (S, seed) {
    const side = FR.buildSide(S);
    if (S.comm && S.comm.borrow) side.units.push(FR.friendUnit(S, S.comm.borrow));
    return new FR.Battle(side, FR.stageEnemies(S.stage), { seed: seed || (S.stage * 31 + FR.now(S)) });
  };
  const resolveStage = FR.resolveStage;
  FR.resolveStage = function (S, battle) {
    const r = resolveStage(S, battle);
    if (S.comm && S.comm.borrow) { r.borrowed = S.comm.borrow.name; S.comm.borrow = null; }
    return r;
  };

  // ---------- Teilen auf Reddit ----------
  // Server: Devvit postet den Text als Kommentar unter dem Spiel-Post (reddit.submitComment)
  FR.shareText = function (S, kind, d) {
    const champ = FR.HERO[S.champ];
    if (kind === 'hero') return `Gerade gezogen: ${FR.HERO[d.heroId].name} (${FR.tier(FR.HERO[d.heroId].tier).name})!`;
    if (kind === 'stage') return `Stufe ${d.stage} geschafft mit ${champ.name}. Kampfkraft ${Math.round(FR.teamPower(S)).toLocaleString('de-DE')}.`;
    if (kind === 'rank') return `Platz ${d.rank} in der Rangliste mit Kampfkraft ${Math.round(FR.teamPower(S)).toLocaleString('de-DE')}.`;
    if (kind === 'daily') { const dd = FR.daily(S), me = FR.dailyBoard(S).find((x) => x.me); return `Boss des Tages (${FR.dailyOf(FR.now(S)).boss.name}): ${Math.round(dd.best).toLocaleString('de-DE')} Schaden, Platz ${me.rank} im Subreddit. Schaffst du mehr?`; }
    if (kind === 'ach') { const a = FR.ACHIEVEMENTS.find((x) => x.id === d.id), lv = FR.achLevel(S, a);
      if (FR.lang === 'en') return `Achievement “${FR.tr(a.name)}” tier ${lv} of ${a.goals.length}: ${FR.tr((a.fmt ? a.fmt(a.goals[lv - 1]) : a.goals[lv - 1].toLocaleString('de-DE')) + ' ' + a.unit)}.`;
      return `Erfolg „${a.name}“ Stufe ${lv} von ${a.goals.length}: ${a.fmt ? a.fmt(a.goals[lv - 1]) : a.goals[lv - 1].toLocaleString('de-DE')} ${a.unit}.`; }
    if (kind === 'pet') return `Mein Begleiter: ${FR.PETS[d.s].name} in ${FR.tier(d.t).name}!`;
    return `Ich spiele Fünf Reiche: Stufe ${S.stage - 1}, Champion ${champ.name}. Wer ist dabei?`;
  };
  FR.share = function (S, kind, d) {
    const c = FR.comm(S);
    const text = FR.shareText(S, kind, d || {});
    c.feed.unshift({ id: 'm' + FR.now(S), who: 'Du', text, at: FR.now(S), mine: true });
    c.feed = c.feed.slice(0, 20);
    return text;
  };
  // Reaktionen anderer Spieler auf eigene Beiträge wachsen mit der Zeit
  FR.likesOf = (S, p) => (p.mine ? Math.min(40, Math.floor(Math.sqrt(Math.max(0, FR.now(S) - p.at) / 60000) * 2)) : p.likes) + (FR.comm(S).liked.includes(p.id) ? 1 : 0);
  // Server: neueste Kommentare des Spiel-Posts
  FR.feed = function (S) {
    const c = FR.comm(S), t = FR.now(S), rand = FR.rng(dnum(t) * 31);
    const tpl = [
      (n) => `Gerade gezogen: ${FR.HEROES[n % FR.HEROES.length].name}!`,
      (n) => `Stufe ${40 + (n % 70)} endlich geschafft, der Anführer war zäh.`,
      () => `Unser Bündnis hat den Wochenboss gelegt. Danke an alle!`,
      () => `Tipp: Gegen gepanzerte Gegner hilft ein Magier.`,
      (n) => `Elite-Ausrüstung aus dem Amboss, Amboss-Stufe ${20 + (n % 20)}. Endlich!`,
      () => `Suche aktive Freunde für Geschenke, schreibt mir.`,
    ];
    const npc = Array.from({ length: 6 }, (_, i) => {
      const n = Math.floor(rand() * 1000);
      return { id: 'n' + dnum(t) + '_' + i, who: FR.NPC_NAMES[n % FR.NPC_NAMES.length], text: tpl[Math.floor(rand() * tpl.length)](n), at: t - (i + 1) * (20 + rand() * 90) * 60000, likes: Math.floor(rand() * 30) };
    });
    return c.feed.concat(npc).sort((a, b) => b.at - a.at).slice(0, 10);
  };
  FR.likePost = function (S, id) {
    const c = FR.comm(S);
    if (c.liked.includes(id)) c.liked = c.liked.filter((x) => x !== id); else c.liked.push(id);
  };

  // ---------- Bündnis: Gründung, Anführer, Ränge ----------
  FR.ALLY_RANKS = [
    { id: 'leader',   name: 'Anführer',  max: 1, can: ['promote', 'kick', 'accept', 'edit', 'handover'] },
    { id: 'offizier', name: 'Offizier',  max: 3, can: ['promote', 'kick', 'accept'] },
    { id: 'veteran',  name: 'Veteran',   can: [] },
    { id: 'mitglied', name: 'Mitglied',  can: [] },
    { id: 'rekrut',   name: 'Rekrut',    can: [] },
  ];
  FR.ALLY_MAX = 30;
  FR.ALLY_FOUND_COST = 500; // Kronen
  FR.rankIdx = (id) => FR.ALLY_RANKS.findIndex((r) => r.id === id);
  FR.rankName = (id) => FR.ALLY_RANKS[FR.rankIdx(id)].name;
  FR.allyCan = (S, what) => !!S.alliance && FR.ALLY_RANKS[FR.rankIdx(S.alliance.rank || 'mitglied')].can.includes(what);

  // Mitgliederliste eines vorhandenen Bündnisses (Server: Hash "ally:{id}:members")
  function rosterFor(S, info) {
    const rand = FR.rng(info.id.length * 977 + 5);
    const names = FR.NPC_NAMES.slice().sort(() => rand() - 0.5).slice(0, info.size - 1);
    return names.map((name, i) => ({ name, rank: i === 0 ? 'leader' : i < 3 ? 'offizier' : i < 7 ? 'veteran' : 'mitglied', w: 0.3 + rand(), champ: FR.HEROES[Math.floor(rand() * FR.HEROES.length)].id }));
  }
  const join = FR.joinAlliance;
  FR.joinAlliance = function (S, id) {
    if (join(S, id) === false) return false;
    const info = FR.ALLIANCES.find((a) => a.id === id);
    S.alliance.roster = rosterFor(S, info);
    S.alliance.rank = 'rekrut';
    S.alliance.chat = [];
    S.alliance.apps = [];
    return true;
  };
  FR.foundAlliance = function (S, name, tag, motto) {
    name = String(name || '').trim().slice(0, 24); tag = String(tag || '').trim().toUpperCase().replace(/[^A-ZÄÖÜ0-9]/g, '').slice(0, 4);
    motto = String(motto || '').trim().slice(0, 60);
    if (!FR.isUnlocked(S, 'buendnis') || S.alliance) return 'Du bist schon in einem Bündnis.';
    if (name.length < 3) return 'Der Name braucht mindestens 3 Zeichen.';
    if (tag.length < 2) return 'Das Kürzel braucht 2 bis 4 Buchstaben.';
    if (FR.ALLIANCES.some((a) => a.name.toLowerCase() === name.toLowerCase() || a.tag === tag)) return 'Name oder Kürzel ist schon vergeben.';
    if (S.kronen < FR.ALLY_FOUND_COST) return 'Nicht genug Kronen.';
    S.kronen -= FR.ALLY_FOUND_COST;
    S.alliance = { id: 'own', own: { name, tag, motto: motto || 'Gemeinsam stark.' }, week: null, myDmg: 0, attempts: FR.BAL.bossAttempts, claimed: [], bossHp: 0, joinedAt: FR.now(S), donated: 0,
      roster: [], rank: 'leader', chat: [], apps: [], appsDay: null };
    FR.newWeek(S);
    return true;
  };
  // Infos für vorhandene und selbst gegründete Bündnisse. Aktivität wächst mit der Mitgliederzahl.
  FR.allianceInfo = function (S) {
    const a = S.alliance;
    if (!a) return null;
    const size = (a.roster ? a.roster.length : 0) + 1;
    if (a.own) return { id: 'own', ...a.own, size, activity: Math.min(1.2, 0.15 + size * 0.04) };
    const base = FR.ALLIANCES.find((x) => x.id === a.id);
    return { ...base, size: a.roster ? size : base.size };
  };
  FR.allianceMembers = function (S) {
    const a = S.alliance;
    if (!a) return [];
    const others = FR.othersDamage(S), myPower = FR.teamPower(S);
    const ros = a.roster || [];
    const ws = ros.reduce((s, m) => s + m.w, 0) || 1;
    const list = ros.map((m) => ({ ...m, dmg: Math.round(others * m.w / ws), power: Math.round(myPower * (0.5 + m.w)), me: false }));
    list.push({ name: 'Du', rank: a.rank, dmg: a.myDmg, power: myPower, me: true, champ: S.champ });
    return list.sort((x, y) => y.dmg - x.dmg);
  };
  // Bewerbungen kommen über den Tag verteilt (Server: Liste "ally:{id}:apps")
  FR.allianceApps = function (S) {
    const a = S.alliance;
    if (!a || !a.apps) return [];
    if (a.appsDay !== S.day && a.own) {
      a.appsDay = S.day;
      const rand = FR.rng(dnum(FR.now(S)) * 13 + a.roster.length);
      const taken = new Set(a.roster.map((m) => m.name));
      const n = 1 + Math.floor(rand() * 3);
      for (let i = 0; i < n; i++) {
        const name = FR.NPC_NAMES[Math.floor(rand() * FR.NPC_NAMES.length)];
        if (!taken.has(name) && !a.apps.some((x) => x.name === name)) a.apps.push({ name, champ: FR.HEROES[Math.floor(rand() * FR.HEROES.length)].id, w: 0.3 + rand() });
      }
    }
    return a.apps;
  };
  FR.answerApp = function (S, name, yes) {
    const a = S.alliance;
    if (!FR.allyCan(S, 'accept')) return false;
    const app = a.apps.find((x) => x.name === name);
    if (!app) return false;
    a.apps = a.apps.filter((x) => x !== app);
    if (yes && a.roster.length + 1 < FR.ALLY_MAX) { a.roster.push({ name, rank: 'rekrut', w: app.w, champ: app.champ }); return 'yes'; }
    return 'no';
  };
  // Freunde einladen: sie treten als Rekrut bei
  FR.inviteFriend = function (S, name) {
    const a = S.alliance, f = FR.comm(S).friends.find((x) => x.name === name);
    if (!a || !f || a.roster.some((m) => m.name === name) || a.roster.length + 1 >= FR.ALLY_MAX) return false;
    a.roster.push({ name, rank: 'rekrut', w: 0.4 + f.f * 0.5, champ: f.champ, friend: true });
    return true;
  };
  // Befördern und Zurückstufen: nur Ränge unterhalb des eigenen, Offiziere höchstens bis Veteran
  FR.setRank = function (S, name, dir) {
    const a = S.alliance;
    if (!FR.allyCan(S, 'promote')) return false;
    const m = a.roster.find((x) => x.name === name);
    if (!m) return false;
    const me = FR.rankIdx(a.rank), cur = FR.rankIdx(m.rank), next = cur - dir; // kleiner Index = höherer Rang
    if (cur <= me || next <= me || next < 1 || next >= FR.ALLY_RANKS.length) return false;
    const r = FR.ALLY_RANKS[next];
    if (r.max && a.roster.filter((x) => x.rank === r.id).length >= r.max) return 'voll';
    m.rank = r.id;
    return true;
  };
  FR.kickMember = function (S, name) {
    const a = S.alliance;
    if (!FR.allyCan(S, 'kick')) return false;
    const m = a.roster.find((x) => x.name === name);
    if (!m || FR.rankIdx(m.rank) <= FR.rankIdx(a.rank)) return false;
    a.roster = a.roster.filter((x) => x !== m);
    return true;
  };
  FR.handover = function (S, name) {
    const a = S.alliance;
    if (!FR.allyCan(S, 'handover')) return false;
    const m = a.roster.find((x) => x.name === name);
    if (!m) return false;
    m.rank = 'leader';
    a.rank = 'offizier';
    if (a.roster.filter((x) => x.rank === 'offizier').length >= 3) a.rank = 'veteran';
    return true;
  };
  FR.editAlliance = function (S, motto) {
    if (!FR.allyCan(S, 'edit') || !S.alliance.own) return false;
    S.alliance.own.motto = String(motto || '').trim().slice(0, 60) || S.alliance.own.motto;
    return true;
  };
  const leave = FR.leaveAlliance;
  FR.leaveAlliance = function (S) {
    const a = S.alliance;
    if (a && a.rank === 'leader' && a.roster && a.roster.length) return 'Übergib zuerst die Führung an ein anderes Mitglied.';
    leave(S);
    return true;
  };
  // Rekruten werden nach einem Tag automatisch Mitglied
  const tick = FR.tick;
  FR.tick = function (S) {
    const r = tick.apply(this, arguments);
    const a = S.alliance;
    if (a && !a.roster && !a.own) { // älterer Spielstand ohne Mitgliederliste
      const info = FR.ALLIANCES.find((x) => x.id === a.id);
      if (info) { a.roster = rosterFor(S, info); a.rank = 'mitglied'; a.chat = []; a.apps = []; }
    }
    if (a && a.rank === 'rekrut' && FR.now(S) - a.joinedAt > DAY) a.rank = 'mitglied';
    if (a && a.roster) a.roster.forEach((m) => { if (m.rank === 'rekrut' && Math.random() < 0.002) m.rank = 'mitglied'; });
    return r;
  };

  // Chat (Server: Liste "ally:{id}:chat", Devvit Realtime für Live-Nachrichten)
  const REPLIES = ['Willkommen!', 'Gute Idee, bin dabei.', 'Danke dir!', 'Heute Abend greife ich den Boss an.', 'Wer braucht noch Bauhilfe?', 'Stark!', 'Haha, genau.'];
  FR.chatSend = function (S, text) {
    const a = S.alliance;
    text = String(text || '').trim().slice(0, 140);
    if (!a || !text) return false;
    a.chat.push({ who: 'Du', text, at: FR.now(S), rank: a.rank });
    const ros = a.roster || [];
    if (ros.length && Math.random() < 0.8) {
      const m = ros[Math.floor(Math.random() * ros.length)];
      a.chat.push({ who: m.name, text: REPLIES[Math.floor(Math.random() * REPLIES.length)], at: FR.now(S) + (4 + Math.random() * 20) * 1000, rank: m.rank });
    }
    a.chat = a.chat.slice(-30);
    return true;
  };
  FR.chatVisible = (S) => (S.alliance && S.alliance.chat ? S.alliance.chat.filter((m) => m.at <= FR.now(S)) : []);

  // Anderen Mitgliedern helfen (Bauzeiten verkürzen). Belohnung: 1 Hammer pro Hilfe, bis 10 am Tag.
  FR.HELP_MAX = 10;
  FR.helpRequests = function (S) {
    const a = S.alliance;
    if (!a || !a.roster || !a.roster.length) return [];
    const c = FR.comm(S), rand = FR.rng(dnum(FR.now(S)) * 29 + a.roster.length);
    const what = ['Goldmine', 'Kaserne', 'Stall', 'Schatzkammer', 'Ei-Brut', 'Amboss'];
    return Array.from({ length: Math.min(5, a.roster.length) }, (_, i) => {
      const m = a.roster[Math.floor(rand() * a.roster.length)];
      return { id: i, who: m.name, what: what[Math.floor(rand() * what.length)], lvl: 2 + Math.floor(rand() * 20) };
    }).filter((r) => !(c.helpedIds || []).includes(S.day + ':' + r.id));
  };
  FR.helpMember = function (S, id) {
    const c = FR.comm(S);
    if (!S.alliance || c.helped >= FR.HELP_MAX) return false;
    c.helpedIds = (c.helpedIds || []).filter((x) => x.startsWith(S.day + ':'));
    if (c.helpedIds.includes(S.day + ':' + id)) return false;
    c.helpedIds.push(S.day + ':' + id);
    c.helped++;
    S.hammers += 1;
    FR.commAdd(S, 'build', 1);
    return true;
  };
})(typeof window !== 'undefined' ? window : globalThis);
