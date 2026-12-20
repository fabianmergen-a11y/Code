// Fünf Reiche – Oberfläche
{
  const FR = window.FR;
  const $ = (s, el) => (el || document).querySelector(s);
  const app = $('#app'), main = $('#main');
  let S = null;
  let tab = 'kampf';
  let rosterFilter = 'alle';
  let lastLoss = false;
  let battleOpen = false;

  // ---------- Hilfen ----------
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => {
    n = Math.floor(n);
    if (n < 10000) return n.toLocaleString('de-DE');
    if (n < 1e6) return (n / 1000).toFixed(n < 1e5 ? 1 : 0).replace('.', ',') + 'k';
    if (n < 1e9) return (n / 1e6).toFixed(n < 1e7 ? 2 : 1).replace('.', ',') + ' Mio';
    return (n / 1e9).toFixed(2).replace('.', ',') + ' Mrd';
  };
  FR.fmtNum = (n) => fmt(n);
  const fmtTime = (sec) => {
    sec = Math.max(0, Math.ceil(sec));
    if (sec < 60) return sec + ' Sek';
    const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (d) return d + ' T ' + h + ' Std';
    if (h) return h + ' Std ' + m + ' Min';
    return m + ' Min ' + (m < 5 ? s + ' Sek' : '');
  };
  const gold = (n) => `<span class="price">${FR.icon('gold')}${fmt(n)}</span>`;
  const kron = (n) => `<span class="price">${FR.icon('krone')}${fmt(n)}</span>`;
  const tierColor = (t) => FR.tier(t).color;
  const tierName = (t) => FR.tier(t).name;
  const now = () => FR.now(S);
  const save = () => FR.save(S);

  function toast(text) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = text;
    $('#toasts').appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }

  // ---------- Bausteine ----------
  function heroCard(id, opts = {}) {
    const h = FR.HERO[id], o = S.heroes[id];
    const owned = !!o;
    const inTeam = S.team.includes(id);
    const canLv = owned && FR.canLevel(S, id);
    const stars = owned ? o.stars : 0;
    return `<button class="hcard${owned ? '' : ' locked'}${inTeam && !opts.noTeam ? ' in' : ''}${FR.tierIdx(h.tier) >= 3 ? ' glow' : ''}" style="--tc:${tierColor(h.tier)}" data-act="hero" data-id="${id}" aria-label="${esc(h.name)}">
      ${FR.heroSvg(id)}
      <span class="tag">${tierName(h.tier)}</span>
      ${owned ? `<span class="lv">Lv ${o.lvl}</span>` : ''}
      ${canLv && !opts.noUp ? '<span class="up">+</span>' : ''}
      <span class="nm">${esc(h.name)}</span>
      ${FR.nationBadge(h.nation)}
      ${freshHeroes.has(id) && !opts.noTeam ? '<span class="newtag">Neu</span>' : ''}
      <span class="st">${owned ? FR.icon('stern').repeat(stars) : '<span class="small muted">Nicht gefunden</span>'}</span>
    </button>`;
  }
  const mini = (id, enemy) => `<span class="mini" style="border-color:${FR.HERO[id] ? tierColor(FR.HERO[id].tier) : '#888'}">${FR.heroSvg(id, { enemy })}</span>`;
  const sidePower = (side) => side.units.reduce((a, u) => a + FR.unitPower(u), 0);

  // ---------- Kopfzeile & Navigation ----------
  function questBadge() {
    let n = FR.activeQuests(S).filter((q) => FR.questDone(S, q) && !S.questClaimed[q.id]).length;
    if (!S.login.claimed) n++;
    if (!S.questBonus && FR.activeQuests(S).every((q) => S.questClaimed[q.id])) n++;
    return n;
  }
  function renderTop() {
    $('#top').innerHTML = `
      <div id="power"><span class="crest">${FR.icon('schwert')}</span><div><b>${fmt(FR.teamPower(S))}</b><small>Kampfkraft</small></div></div>
      <span class="pill">${FR.icon('gold')}${fmt(S.gold)}</span>
      <button class="pill plus" data-act="tab" data-tab="truhen" aria-label="Kronen kaufen">${FR.icon('krone')}${fmt(S.kronen)}<span class="add">${FR.icon('plus')}</span></button>
      <button class="iconbtn" data-act="quests" aria-label="Aufgaben">${FR.icon('aufgaben')}${questBadge() ? `<span class="badge">${questBadge()}</span>` : ''}</button>
      <button class="iconbtn" data-act="settings" aria-label="Einstellungen">${FR.icon('zahnrad')}</button>`;
  }
  const TABS = [['kampf', 'Kampf', 'kampf'], ['team', 'Team', 'team'], ['festung', 'Festung', 'festung'], ['truhen', 'Truhen', 'truhe'], ['buendnis', 'Bündnis', 'buendnis'], ['arena', 'Arena', 'arena']];
  // Gesehen-Liste: Hinweise in der Leiste nur für wirklich Neues
  const buildSum = () => Object.values(S.buildings).reduce((a, b) => a + b.lvl, 0);
  const starReady = () => Object.keys(S.heroes).filter((id) => S.heroes[id].stars < 5 && S.heroes[id].shards >= FR.starCost(S, id));
  let freshHeroes = new Set(); // im Team-Bereich als „Neu“ markiert, bis man ihn verlässt
  function seenInit() {
    if (S.seen) return;
    S.seen = { heroes: Object.keys(S.heroes), stars: starReady(), built: buildSum(), tabs: ['kampf', 'team', 'truhen'].concat(FR.UNLOCKS.filter((u) => FR.isUnlocked(S, u.id)).map((u) => u.id)), day: {} };
  }
  function markSeen(t) {
    const sn = S.seen;
    if (t === 'team') {
      Object.keys(S.heroes).filter((id) => !sn.heroes.includes(id)).forEach((id) => freshHeroes.add(id));
      sn.heroes = Object.keys(S.heroes);
      sn.stars = starReady();
    } else freshHeroes = new Set();
    if (t === 'festung') sn.built = buildSum();
    if (!sn.tabs.includes(t)) sn.tabs.push(t);
    sn.day[t] = S.day;
  }
  function navBadge(t) {
    const sn = S.seen;
    if (!sn.tabs.includes(t)) return '!';
    if (t === 'team') return Object.keys(S.heroes).some((id) => !sn.heroes.includes(id)) || starReady().some((id) => !sn.stars.includes(id)) ? '!' : '';
    if (t === 'festung') return buildSum() > sn.built ? '!' : '';
    if (t === 'truhen') return S.chests.kampf + (FR.freeChestReady(S) ? 1 : 0) || '';
    if (sn.day[t] === S.day) return '';
    if (t === 'buendnis') return S.alliance ? (S.alliance.attempts || '') : '';
    if (t === 'arena') return S.arena.tickets || '';
    return '';
  }
  function renderNav() {
    seenInit();
    markSeen(tab);
    const list = TABS.filter(([id]) => FR.isUnlocked(S, id));
    const nu = FR.UNLOCKS.find((u) => !FR.isUnlocked(S, u.id));
    let html = list.map(([id, label, ic]) => {
      const b = navBadge(id);
      return `<button data-act="tab" data-tab="${id}" ${tab === id ? 'aria-current="page"' : ''}><span class="ni">${FR.icon(ic)}</span><span class="nl">${label}</span>${b ? `<span class="badge">${b}</span>` : ''}</button>`;
    }).join('');
    if (nu) html += `<button class="locked" data-act="lockinfo" data-u="${nu.id}" aria-label="${esc(nu.name)}: nach Stufe ${nu.stage}"><span class="ni">${FR.icon('schloss')}</span><span class="nl">Stufe ${nu.stage}</span></button>`;
    $('#nav').style.setProperty('--n', list.length + (nu ? 1 : 0));
    $('#nav').innerHTML = html;
  }

  function render() {
    if (!FR.isUnlocked(S, tab)) tab = 'kampf';
    renderTop();
    renderNav();
    main.innerHTML = VIEWS[tab]();
    updateTimers();
  }

  // ---------- Kampf (Kampagne) ----------
  function nextHint() {
    if (!S.team.some(Boolean)) return 'Stelle im Team-Bereich bis zu 5 Helden auf.';
    if (lastLoss) return FR.advice(S)[0];
    if (S.chests.kampf > 0) return `Du hast ${S.chests.kampf} Kampftruhe${S.chests.kampf > 1 ? 'n' : ''}. Öffne sie unter Truhen für neue Helden.`;
    if (S.team.filter(Boolean).some((id) => FR.canLevel(S, id))) return 'Du hast genug Gold, um Helden zu verbessern.';
    if (FR.busyBuilders(S) < S.builders && Object.keys(S.buildings).some((b) => FR.canUpgrade(S, b))) return 'Ein Baumeister ist frei. Baue deine Festung aus.';
    const syn = FR.synergy(S.team);
    if (!Object.values(syn.active).some((x) => x >= 3)) return 'Tipp: 3 oder mehr Helden derselben Nation geben einen starken Nationsbonus.';
    return 'Weiter so! Jede 10. Stufe wartet ein Anführer mit Extra-Belohnung.';
  }

  function viewKampf() {
    const n = S.stage, ch = Math.floor((n - 1) / 10);
    const enemy = FR.stageEnemies(n);
    const myP = FR.teamPower(S), enP = sidePower(enemy);
    const dots = Array.from({ length: 10 }, (_, i) => {
      const st = ch * 10 + i + 1;
      return `<i class="${st < n ? 'done' : st === n ? 'now' : ''}${st % 10 === 0 ? ' boss' : ''}">${st % 10 === 0 ? FR.icon('krone') : ''}</i>`;
    }).join('');
    const r = FR.stageReward(n);
    const mineG = Math.floor(S.mineStored), cap = FR.mineCap(S);
    const qs = FR.activeQuests(S), done = qs.filter((q) => S.questClaimed[q.id]).length;
    const nu = FR.UNLOCKS.find((u) => !FR.isUnlocked(S, u.id));
    const fig = (id, foe, i, len) => `<img src="art/sprites/${id}.webp" alt="" style="--i:${i};--n:${len}" class="${foe ? 'foe' : ''}" onerror="this.remove()">`;
    const mine = S.team.filter(Boolean);
    return `
    <section class="scene sec" style="background-image:url(art/bg/${BG_OF_CHAPTER(n)}.webp)">
      <div class="scene-top">
        <span class="chap">Kapitel ${ch + 1} · ${FR.chapterName(n)}</span>
        <h2>Stufe ${n}</h2>
        ${FR.isBossStage(n) ? '<span class="bosstag">Anführer</span>' : ''}
      </div>
      <div class="path">${dots}</div>
      <div class="lineup"><div class="side me">${mine.map((id, i) => fig(id, false, i, mine.length)).join('')}</div><div class="side foe">${enemy.units.map((u, i) => fig(u.heroId, true, i, enemy.units.length)).join('')}</div></div>
      <div class="vsbar"><div><small>Dein Team</small><b class="${myP >= enP ? 'hi' : 'lo'}">${fmt(myP)}</b></div><span class="vs">VS</span><div class="r"><small>Gegner</small><b>${fmt(enP)}</b></div></div>
    </section>
    ${enemy.trait ? `<div class="trait sec"><b>Anführer: ${esc(enemy.trait.name)}</b><p class="small">${esc(enemy.trait.text)}</p><p class="small"><b>Konter:</b> ${esc(enemy.trait.counter)}</p></div>` : ''}
    <button class="btn main big fight" data-act="fight" ${S.team.some(Boolean) ? '' : 'disabled'}>${FR.icon('schwert')}Kämpfen</button>
    <p class="reward">Belohnung ${gold(r.gold)}${r.kronen ? kron(r.kronen) : ''}${r.chests ? `<span class="price">${FR.icon('truhe')}+${r.chests}</span>` : ''}</p>
    <div class="hint sec">${FR.icon('stern')}<span>${esc(nextHint())}</span></div>
    <div class="quick sec">
      <button class="tile" data-act="tab" data-tab="truhen">${FR.chestImg('kampf')}<b>Truhen</b><small>${S.chests.kampf ? S.chests.kampf + ' bereit' : FR.freeChestReady(S) ? 'Gratis bereit' : 'Gratis in <span data-until="' + S.freeChestAt + '"></span>'}</small>${S.chests.kampf || FR.freeChestReady(S) ? '<span class="badge">!</span>' : ''}</button>
      <button class="tile" data-act="quests"><span class="ti">${FR.icon('aufgaben')}</span><b>Aufgaben</b><small>${done} von ${qs.length} erledigt</small><span class="tbar"><i style="width:${(done / qs.length) * 100}%"></i></span></button>
      ${FR.isUnlocked(S, 'festung') ? `<button class="tile" data-act="collect" ${mineG >= 1 ? '' : 'disabled'}><span class="ti">${FR.icon('gold')}</span><b>Goldmine</b><small>${fmt(mineG)} / ${fmt(cap)}</small><span class="tbar"><i style="width:${Math.min(100, (mineG / cap) * 100)}%"></i></span></button>` : ''}
      ${FR.isUnlocked(S, 'arena') ? `<button class="tile" data-act="tab" data-tab="arena"><span class="ti">${FR.icon('arena')}</span><b>Arena</b><small>${FR.arenaRank(S.arena.rating)} · ${S.arena.tickets} Kämpfe</small></button>` : ''}
      ${nu ? `<div class="tile teaser"><span class="ti">${FR.icon('schloss')}</span><b>${esc(nu.name)}</b><small>Nach Stufe ${nu.stage} · noch ${Math.max(0, nu.stage - (n - 1))}</small><span class="tbar"><i style="width:${Math.min(100, ((n - 1) / nu.stage) * 100)}%"></i></span></div>` : ''}
    </div>`;
  }

  // ---------- Team ----------
  function viewTeam() {
    const syn = FR.synergy(S.team);
    const slots = S.team.map((id, i) => `<div class="slot">${id ? heroCard(id, { noTeam: true, noUp: true }) : `<span>Platz ${i + 1}<br>frei</span>`}</div>`).join('');
    const synRows = FR.NATION_IDS.map((n) => {
      const nat = FR.NATIONS[n], c = syn.counts[n] || 0, act = syn.active[n];
      const pips = [2, 3, 4, 5].map((x) => `<span class="${act && x <= act ? 'on' : ''}">${x}</span>`).join('');
      const b = act ? nat.tiers[act] : null;
      const btxt = b ? Object.entries(b).map(([k, v]) => '+' + Math.round(v * 100) + ' % ' + ({ hp: 'Leben', atk: 'Angriff', spd: 'Tempo', crit: 'Krit', dodge: 'Ausweichen', ls: 'Lebensraub', dr: 'Rüstung' }[k])).join(', ') : nat.bonusText;
      return `<div class="synrow${act ? '' : ' off'}" style="--nc:${nat.color}">${FR.nationBadge(n, 'sm')}<b>${c}×</b><div><b>${nat.name}</b> <span class="small muted">${esc(btxt)}</span><div class="pips">${pips}</div>${act === 5 ? `<p class="small" style="margin-top:4px">${esc(nat.special)}</p>` : ''}</div></div>`;
    }).join('');
    const owned = Object.keys(S.heroes);
    let list = FR.HEROES.map((h) => h.id);
    if (rosterFilter !== 'alle') list = list.filter((id) => FR.HERO[id].nation === rosterFilter);
    list.sort((a, b) => (!!S.heroes[b] - !!S.heroes[a]) || FR.tierIdx(FR.HERO[b].tier) - FR.tierIdx(FR.HERO[a].tier) || ((S.heroes[b] || {}).lvl || 0) - ((S.heroes[a] || {}).lvl || 0));
    const filters = [['alle', 'Alle']].concat(FR.NATION_IDS.map((n) => [n, FR.NATIONS[n].name])).map(([k, l]) => `<button data-act="filter" data-f="${k}" aria-pressed="${rosterFilter === k}">${k === 'alle' ? '' : FR.nationBadge(k, 'sm')}${l}</button>`).join('');
    return `
    <section class="card sec">
      <div class="h-row"><h2>Dein Team</h2><span class="pw">${fmt(FR.teamPower(S))}</span></div>
      <div class="slots">${slots}</div>
      <p class="small muted" style="margin-top:8px">Tanks und Krieger kämpfen vorne, die anderen dahinter. Tippe auf einen Helden, um ihn zu verbessern oder zu tauschen.</p>
      <div class="syn">${synRows}</div>
    </section>
    <section class="sec">
      <div class="h-row"><h2>Helden</h2><span class="muted">${owned.length} / ${FR.HEROES.length}</span></div>
      <div class="filters">${filters}</div>
      <div class="hgrid">${list.map((id) => heroCard(id)).join('')}</div>
    </section>`;
  }

  function heroSheet(id) {
    const h = FR.HERO[id], o = S.heroes[id], nat = FR.NATIONS[h.nation], role = FR.ROLES[h.role];
    const ab = FR.ABILITIES[id] || FR.ABILITIES[h.role];
    if (!o) {
      const where = Object.entries(FR.CHESTS).map(([cid, c]) => { const p = FR.chestPool(cid).find((x) => x.id === id); return p ? `<li>${esc(c.name)}: <b>${p.p.toFixed(2).replace('.', ',')} %</b></li>` : ''; }).join('');
      return sheet(`<h2>${esc(h.name)}</h2><p class="muted">${esc(h.title)} · ${nat.name} · ${role.name} · Stufe ${tierName(h.tier)}</p>
        <div style="width:140px;margin:14px auto">${heroCard(id, { noTeam: true })}</div>
        <p>Noch nicht gefunden. Erhältlich in:</p><ul>${where}</ul>
        <p class="small muted">Fähigkeit: <b>${esc(ab.name)}</b> – ${esc(ab.text)}</p>`);
    }
    const st = FR.heroStats(S, id, S.team.includes(id) ? S.team : null);
    const cap = FR.levelCap(S), cost = FR.levelCost(S, id), inTeam = S.team.includes(id);
    const starNeed = FR.starCost(S, id);
    sheet(`
      <div class="hero-top">${heroCard(id, { noTeam: true, noUp: true })}
        <div><h2>${esc(h.name)}</h2><p class="muted">${esc(h.title)}</p><p style="margin-top:6px"><b style="color:${nat.color}">${nat.name}</b> · ${role.name}</p><p class="small muted">Stufe ${tierName(h.tier)} · Kampfkraft ${fmt(FR.unitPower(st))}</p></div></div>
      <div class="stats">
        <div><span>Leben</span><b>${fmt(st.maxHp)}</b></div><div><span>Angriff</span><b>${fmt(st.atk)}</b></div>
        <div><span>Tempo</span><b>${st.spd.toFixed(2).replace('.', ',')}/s</b></div><div><span>Krit</span><b>${Math.round(st.crit * 100)} %</b></div>
        <div><span>Ausweichen</span><b>${Math.round(st.dodge * 100)} %</b></div><div><span>Rüstung</span><b>${Math.round(st.dr * 100)} %</b></div>
      </div>
      <p><b>${esc(ab.name)}:</b> ${esc(ab.text)}</p>
      <div class="card" style="margin-top:12px">
        <div class="h-row"><b>Heldenstufe ${o.lvl} / ${cap}</b><span class="small muted">${FR.isUnlocked(S, 'festung') ? 'Grenze: Kaserne' : 'Grenze steigt mit der Festung'}</span></div>
        <div class="row wrap">
          <button class="btn main grow" data-act="lvl" data-id="${id}" ${FR.canLevel(S, id) ? '' : 'disabled'}>Verbessern ${gold(cost)}</button>
          <button class="btn" data-act="lvlmax" data-id="${id}" ${FR.canLevel(S, id) ? '' : 'disabled'}>Max</button>
        </div>
        ${o.lvl >= cap ? `<p class="small muted" style="margin-top:6px">${FR.isUnlocked(S, 'festung') ? 'Stufengrenze erreicht. Baue die Kaserne aus.' : 'Stufengrenze erreicht. Nach Stufe ' + FR.UNLOCKS[0].stage + ' wird die Festung freigeschaltet.'}</p>` : ''}
      </div>
      <div class="card" style="margin-top:10px">
        <div class="h-row"><b>Sterne ${o.stars} / 5</b><span class="small muted">${FR.icon('splitter')} ${o.shards}${o.stars < 5 ? ' / ' + starNeed : ''} Splitter</span></div>
        <button class="btn blue" data-act="star" data-id="${id}" ${o.stars < 5 && o.shards >= starNeed ? '' : 'disabled'}>Stern aufwerten (+7 % Werte)</button>
        <p class="small muted" style="margin-top:6px">Splitter gibt es, wenn du einen Helden doppelt aus einer Truhe bekommst.</p>
      </div>
      <div style="margin-top:12px">${inTeam ? `<button class="btn red big" data-act="team-out" data-id="${id}">Aus dem Team</button>` : `<button class="btn go big" data-act="team-in" data-id="${id}">Ins Team</button>`}</div>
    `, { hero: id });
  }

  function teamIn(id) {
    const i = S.team.indexOf(null);
    if (i >= 0) { S.team[i] = id; afterTeamChange(); return; }
    sheet(`<h2>Wen ersetzen?</h2><p class="muted">Dein Team ist voll (5 Helden).</p>
      <div class="slots" style="margin-top:12px">${S.team.map((t, k) => `<div class="slot"><button class="hcard" style="--tc:${tierColor(FR.HERO[t].tier)}" data-act="replace" data-id="${id}" data-slot="${k}">${FR.heroSvg(t)}<span class="nm">${esc(FR.HERO[t].name)}</span></button></div>`).join('')}</div>`);
  }
  function afterTeamChange() {
    // Frontrollen zuerst, damit die Aufstellung übersichtlich bleibt
    const ids = S.team.filter(Boolean).sort((a, b) => (FR.ROLES[FR.HERO[b].role].front ? 1 : 0) - (FR.ROLES[FR.HERO[a].role].front ? 1 : 0));
    S.team = ids.concat([null, null, null, null, null]).slice(0, 5);
    closeSheet(); save(); render();
  }

  // ---------- Festung ----------
  function effectText(b, lvl) {
    const fake = { ...S, buildings: { ...S.buildings, [b]: { ...S.buildings[b], lvl } } };
    if (b === 'mine') return fmt(FR.mineRate(fake)) + ' Gold/Std';
    if (b === 'kaserne') return 'Heldenstufe bis ' + FR.levelCap(fake);
    if (b === 'schmiede') return '+' + (FR.BAL.forgeStat * (lvl - 1) * 100).toFixed(1).replace('.', ',') + ' % Werte';
    if (b === 'schatz') return FR.mineCapHours(fake) + ' Std Speicher';
  }
  function viewFestung() {
    const free = S.builders - FR.busyBuilders(S);
    const cards = Object.keys(FR.BUILDINGS).map((b) => {
      const def = FR.BUILDINGS[b], x = S.buildings[b], busy = x.until > now(), max = x.lvl >= def.max;
      const cost = FR.upgradeCost(b, x.lvl), time = FR.upgradeTime(b, x.lvl);
      let act;
      if (busy) {
        act = `<div class="bar" style="margin:6px 0"><i data-prog="${b}" style="width:0"></i></div>
          <p class="small">Fertig in <b data-until="${x.until}"></b></p>
          <div class="row wrap" style="margin-top:6px"><button class="btn main" data-act="speed" data-b="${b}"><span data-speed="${b}"></span></button>
          ${S.alliance && !x.helped ? `<button class="btn blue" data-act="help" data-b="${b}">Bündnis-Hilfe</button>` : S.alliance ? '<span class="small muted">Hilfe angefordert</span>' : ''}</div>`;
      } else if (max) act = '<p class="small muted">Höchste Stufe erreicht.</p>';
      else act = `<p class="small muted">${FR.icon('uhr')} ${fmtTime(time)}</p>
          <button class="btn go" data-act="build" data-b="${b}" ${FR.canUpgrade(S, b) ? '' : 'disabled'} style="margin-top:6px">Ausbauen ${gold(cost)}</button>
          ${!free && !busy ? '<p class="small muted">Kein Baumeister frei.</p>' : ''}`;
      return `<div class="card bcard">${FR.buildingImg(b)}<div>
        <div class="h-row" style="margin-bottom:4px"><h3>${def.name}</h3><b>Stufe ${x.lvl}</b></div>
        <p class="small muted">${def.text}</p>
        <p class="eff">Jetzt <b>${effectText(b, x.lvl)}</b>${max ? '' : ` → <b>${effectText(b, x.lvl + 1)}</b>`}</p>
        ${b === 'mine' ? `<div class="row" style="margin:6px 0"><span class="small">${fmt(S.mineStored)} / ${fmt(FR.mineCap(S))}</span><button class="btn" data-act="collect" style="min-height:36px;padding:4px 12px">Einsammeln</button></div>` : ''}
        ${act}</div></div>`;
    }).join('');
    return `
    <section class="sec"><div class="h-row"><h2>Festung</h2><span class="muted">Baumeister ${free} / ${S.builders} frei</span></div>
      ${S.builders < 2 ? `<div class="hint" style="margin-bottom:12px"><span class="grow">Zweiter Baumeister: zwei Gebäude gleichzeitig ausbauen.</span><button class="btn main" data-act="builder" ${S.kronen >= FR.BUILDER_PRICE ? '' : 'disabled'}>${kron(FR.BUILDER_PRICE)}</button></div>` : ''}
      <div class="gap">${cards}</div>
      <p class="note" style="margin-top:14px">Bauzeiten unter ${FR.BAL.freeSpeedup} Sekunden kannst du gratis beenden. Längere Bauzeiten lassen sich mit Kronen verkürzen.</p>
    </section>`;
  }

  // ---------- Truhen & Shop ----------
  const TIER_SHORT = (t) => (t === 'E' ? 'Elite' : t);
  function chestCard(cid) {
    const c = FR.CHESTS[cid];
    const color = c.color;
    const pool = FR.chestPool(cid);
    const bars = FR.TIERS.filter((t) => c.odds[t.id]).map((t) => `<li style="--tc:${t.color}"><span>${TIER_SHORT(t.id)}</span><i><b style="width:${Math.max(1.5, c.odds[t.id])}%"></b></i><em>${String(c.odds[t.id]).replace('.', ',')} %</em></li>`).join('');
    const left = FR.pityLeft(S, cid);
    const pity = c.pity ? `<p class="pity">Garantie: spätestens bei der ${c.pity.n}. Öffnung mindestens <b style="color:${tierColor(c.pity.min)}">${TIER_SHORT(c.pity.min)}</b> · noch <b>${left}</b></p>` : '';
    const odds = `<details class="odds"><summary>Alle Helden einzeln</summary><ul>${pool.map((e) => `<li><span>${esc(FR.HERO[e.id].name)} <span class="muted">(${tierName(e.tier)}, ${FR.NATIONS[FR.HERO[e.id].nation].name})</span></span><b>${e.p.toFixed(2).replace('.', ',')} %</b></li>`).join('')}</ul></details>`;
    const can = FR.canOpenChest(S, cid);
    const btn = c.cur === 'frei'
      ? `<button class="btn go" data-act="open" data-c="${cid}" ${can ? '' : 'disabled'}>Öffnen (${S.chests.kampf})</button>`
      : c.cur === 'gold'
        ? `<button class="btn main" data-act="open" data-c="${cid}" ${can ? '' : 'disabled'}>${gold(FR.chestPrice(S, cid))}</button>`
        : `<button class="btn main" data-act="open" data-c="${cid}" ${can ? '' : 'disabled'}>${kron(c.price)}</button>`;
    return `<div class="chest" style="--tc:${color}"><span class="gt">Elite ${String(c.odds.E).replace('.', ',')} %</span>${FR.chestImg(cid, color)}
      <b>${esc(c.name)}</b><p class="tagline">${esc(c.text)}</p>${btn}<ul class="tierodds">${bars}</ul>${pity}${odds}</div>`;
  }

  function viewTruhen() {
    const freeReady = FR.freeChestReady(S);
    return `
    <section class="sec">
      <div class="h-row"><h2>Truhen</h2></div>
      <div class="card hint" style="margin-bottom:12px"><span class="grow">${freeReady ? '<b>Gratis-Kampftruhe bereit!</b>' : 'Nächste Gratis-Kampftruhe in <b data-until="' + S.freeChestAt + '"></b>'}</span>
        <button class="btn go" data-act="freechest" ${freeReady ? '' : 'disabled'}>Abholen</button></div>
      <div class="chests">${Object.keys(FR.CHESTS).map(chestCard).join('')}</div>
      <p class="note" style="margin-top:12px">Jede Truhe kann jeden Helden von C bis Elite enthalten, die Chancen stehen auf der Truhe. Innerhalb einer Stufe ist jeder Held gleich wahrscheinlich. Der Garantie-Zähler zählt pro Truhe und beginnt nach jedem Treffer neu. Doppelte Helden werden zu ${FR.DUPE_SHARDS} Splittern für Sterne. Die Goldtruhe wird mit der Kampagne teurer.</p>
    </section>
    <section class="sec">
      <div class="h-row"><h2>Shop</h2></div>
      ${!S.bought.starter ? `<div class="card starter sec"><div class="row wrap"><div class="grow"><h3>${FR.STARTER.name}</h3><p class="small">${esc(FR.STARTER.text)}</p></div>
        <button class="btn main" data-act="buy" data-p="starter">${FR.STARTER.gold} Reddit-Gold</button></div></div>` : ''}
      <div class="packs">${FR.PACKS.map((p) => `<div class="pack"><span class="amt">${FR.icon('krone')}${fmt(p.kronen)}</span><span class="small muted">${esc(p.name)}</span>
        <button class="btn main" data-act="buy" data-p="${p.id}">${p.gold} Reddit-Gold</button></div>`).join('')}
        ${FR.GOLD_OFFERS.map((o) => `<div class="pack"><span class="amt">${FR.icon('gold')}${fmt(FR.goldOfferAmount(S, o.id))}</span><span class="small muted">${esc(o.name)} · reicht für ${o.chests} Goldtruhe${o.chests > 1 ? 'n' : ''}</span>
        <button class="btn" data-act="goldsack" data-o="${o.id}" ${S.kronen >= o.kronen ? '' : 'disabled'}>${kron(o.kronen)}</button></div>`).join('')}
      </div>
      <p class="note" style="margin-top:12px">Prototyp: Käufe sind simuliert, es wird kein echtes Geld abgebucht. In der Reddit-Version läuft die Zahlung über Reddit-Gold. Du hast bisher simuliert ${S.spentReal} Reddit-Gold ausgegeben.</p>
    </section>`;
  }

  function buySheet(pid) {
    const p = pid === 'starter' ? FR.STARTER : FR.PACKS.find((x) => x.id === pid);
    sheet(`<h2 style="font-family:system-ui;font-size:20px">Kronen kaufen</h2>
      <div class="row" style="margin:16px 0;gap:14px"><div style="width:64px;height:64px;border-radius:14px;background:#ff4500;display:grid;place-items:center">${FR.icon('krone')}</div>
      <div class="grow"><b>${esc(p.name)}</b><p class="muted">${pid === 'starter' ? esc(p.text) : fmt(p.kronen) + ' Kronen'}</p></div><b>${p.gold} Gold</b></div>
      <button class="btn big" style="background:#111;color:#fff;font-family:system-ui;border:0" data-act="confirmbuy" data-p="${pid}">Kaufen (simuliert)</button>
      <p class="muted small center" style="margin-top:10px">Prototyp: Es wird kein echtes Geld abgebucht. In der Reddit-Version bestätigt man hier mit Reddit-Gold.</p>`, { light: true });
  }

  // Beschwörung: Truhe lädt sich auf, Lichtsäule in der Farbe der gezogenen Stufe, dann die Karte
  function openChest(cid) {
    const res = FR.openChest(S, cid);
    const cur = FR.CHESTS[cid].cur;
    if (!res) { toast(cur === 'frei' ? 'Keine Kampftruhe vorhanden.' : cur === 'gold' ? 'Nicht genug Gold.' : 'Nicht genug Kronen.'); return; }
    save();
    closeSheet();
    const old = $('#summon');
    if (old) old.remove();
    const c = FR.CHESTS[cid];
    const color = c.color;
    const h = FR.HERO[res.heroId];
    const hc = tierColor(h.tier);
    const lvl = Math.max(0, FR.tierIdx(h.tier) - 2); // ab S steigt die Pracht
    const again = FR.canOpenChest(S, cid);
    const ov = document.createElement('div');
    ov.id = 'summon';
    ov.className = 'summon lv' + lvl;
    ov.style.setProperty('--c', hc);
    const shards = Array.from({ length: 14 }, (_, i) => `<i style="--a:${(i * 360) / 14 + Math.random() * 12}deg;--r:${110 + Math.random() * 90}px;--d:${(Math.random() * 0.15).toFixed(2)}s"></i>`).join('');
    ov.innerHTML = `<div class="sm-stage"><div class="sm-pillar"></div><div class="sm-chest">${FR.chestImg(cid, color)}</div><div class="sm-shards">${shards}</div></div><div class="sm-flash"></div><p class="sm-hint">${esc(c.name)}</p>`;
    app.appendChild(ov);
    FR.sfx && FR.sfx.play('charge');
    let shown = false;
    const t1 = setTimeout(burst, 1050);
    function burst() {
      ov.classList.add('burst');
      FR.sfx && FR.sfx.play('reveal', lvl);
      setTimeout(show, 420);
    }
    function show() {
      if (shown || !ov.isConnected) return;
      shown = true;
      clearTimeout(t1);
      ov.classList.add('burst', 'shown');
      ov.innerHTML = `${lvl ? '<div class="rays"></div>' : ''}<div class="sm-card">
        <p class="sm-kind">${esc(c.name)}</p>
        <div class="sm-tier" style="color:${hc}">${esc(tierName(h.tier))}</div>
        ${heroCard(res.heroId, { noTeam: true, noUp: true })}
        <h2>${esc(h.name)}</h2><p class="muted">${esc(h.title)} · ${FR.NATIONS[h.nation].name} · ${FR.ROLES[h.role].name}</p>
        <p class="sm-new">${res.isNew ? 'Neuer Held!' : 'Doppelt: +' + res.shards + ' Splitter'}</p>
        ${res.pity ? '<p class="small" style="color:var(--gold)">Garantie eingelöst</p>' : ''}
        ${res.autoTeam ? '<p class="small muted">Automatisch ins Team gesetzt.</p>' : ''}
        <div class="row" style="margin-top:14px;justify-content:center">${again ? `<button class="btn main" data-act="open" data-c="${cid}">Noch eine</button>` : ''}<button class="btn" data-act="closesummon">Weiter</button></div></div>`;
    }
    ov.addEventListener('click', () => { if (!ov.classList.contains('burst')) { clearTimeout(t1); burst(); } });
  }

  // ---------- Bündnis ----------
  function chatLines() {
    const rand = FR.rng(FR.weekId(now()) * 13 + (S.alliance ? S.alliance.myDmg % 97 : 0));
    const t = ['Boss ist bei {p} %, weiter so!', 'Danke für die Hilfe beim Bauen!', 'Hat jemand Tipps für Stufe {s}?', 'Nebelwald-Team mit 5 Helden ist echt stark.', 'Bin heute Abend wieder dabei.', 'Wer hat schon einen Elite-Helden?', 'Nicht vergessen: 3 Angriffe pro Tag!', 'Frostklan + Heiler hält ewig durch.'];
    const pct = S.alliance ? Math.floor((FR.bossTotal(S) / S.alliance.bossHp) * 100) : 0;
    return Array.from({ length: 4 }, () => `<p><b>${esc(FR.NPC_NAMES[Math.floor(rand() * FR.NPC_NAMES.length)])}:</b> ${esc(t[Math.floor(rand() * t.length)].replace('{p}', pct).replace('{s}', S.stage + 2))}</p>`).join('');
  }
  function viewBuendnis() {
    if (!S.alliance) {
      return `<section class="sec"><h2>Bündnis</h2><p class="muted" style="margin:6px 0 12px">Tritt einem Bündnis bei: gemeinsamer Wochenboss, Bauhilfe und +10 % Gold aus der Mine.</p>
        <div class="gap">${FR.ALLIANCES.map((a) => `<div class="card alli"><span class="crest">${esc(a.tag)}</span><div><h3>${esc(a.name)}</h3><p class="small muted">${esc(a.motto)}</p><p class="small">${a.size}/30 Mitglieder · Aktivität ${a.activity >= 1 ? 'hoch' : a.activity >= 0.8 ? 'mittel' : 'gemütlich'}</p></div>
          <button class="btn go" data-act="join" data-a="${a.id}">Beitreten</button></div>`).join('')}</div>
        <p class="note" style="margin-top:12px">Im Prototyp sind die anderen Mitglieder Computer-Spieler. In der Reddit-Version sind es echte Spieler aus dem Subreddit.</p></section>`;
    }
    const a = S.alliance, info = FR.allianceInfo(S), boss = FR.bossOf(S);
    const total = FR.bossTotal(S), pct = Math.min(100, (total / a.bossHp) * 100);
    const miles = FR.BOSS_MILESTONES.map((m, i) => {
      const got = a.claimed.includes(i), ready = !got && pct >= m.pct;
      return `<button class="${got ? 'got' : ready ? 'ready' : ''}" data-act="mile" data-i="${i}" ${ready ? '' : 'disabled'}>${FR.chestImg(ready ? 'gSS' : 'kampf')}${m.pct} %<span class="price">${FR.icon('krone')}${m.kronen}</span></button>`;
    }).join('');
    const members = FR.allianceMembers(S);
    const dcost = Math.round(FR.stageReward(S.stage).gold * 0.5);
    return `
    <section class="card alli sec"><span class="crest">${esc(info.tag)}</span><div><h3>${esc(info.name)}</h3><p class="small muted">${esc(info.motto)}</p></div><button class="btn" data-act="leave" style="min-height:36px;padding:4px 10px">Verlassen</button></section>
    <section class="bosscard sec">
      <div class="h-row"><h2>${esc(boss.name)}</h2><span class="small muted">Endet in <b data-until="${FR.weekEnd(now())}"></b></span></div>
      <div class="bossimg"><img src="art/bosses/${boss.nation}.webp" alt="${esc(boss.name)}" onerror="this.replaceWith(Object.assign(document.createElement('span'),{innerHTML:FR.bossSvg({nation:'${boss.nation}'})}))"></div>
      <div class="h-row" style="margin:8px 0 4px"><b>${fmt(total)} / ${fmt(a.bossHp)}</b><b>${pct.toFixed(1).replace('.', ',')} %</b></div>
      <div class="bar hp"><i style="width:${pct}%"></i></div>
      <p class="small muted" style="margin-top:6px">Dein Schaden diese Woche: <b>${fmt(a.myDmg)}</b> · Angriffe heute: <b>${a.attempts} / ${FR.BAL.bossAttempts}</b></p>
      <button class="btn red big" style="margin-top:10px" data-act="boss" ${a.attempts > 0 && S.team.some(Boolean) ? '' : 'disabled'}>Boss angreifen</button>
      <div class="miles">${miles}</div>
    </section>
    <section class="card sec"><div class="h-row"><h3>Spenden</h3><span class="small muted">${a.donated} / 3 heute</span></div>
      <p class="small muted">Spende Gold an das Bündnis und erhalte ${FR.icon('krone')} 3 Kronen.</p>
      <button class="btn" style="margin-top:8px" data-act="donate" ${a.donated < 3 && S.gold >= dcost ? '' : 'disabled'}>Spenden ${gold(dcost)}</button></section>
    <section class="card sec"><h3 style="margin-bottom:8px">Rangliste Bossschaden</h3><div class="list">${members.slice(0, 12).map((m, i) => `<div class="lrow${m.me ? ' me' : ''}"><b>${i + 1}</b><span class="n">${esc(m.name)}</span><span>${fmt(m.dmg)}</span></div>`).join('')}</div></section>
    <section class="card sec"><h3 style="margin-bottom:8px">Bündnis-Chat</h3><div class="chat">${chatLines()}</div></section>`;
  }

  // ---------- Arena ----------
  let arenaOpps = null;
  function viewArena() {
    arenaOpps = FR.arenaOpponents(S);
    const rank = FR.arenaRank(S.arena.rating);
    const rand = FR.rng(FR.weekId(now()) + 5);
    const board = FR.NPC_NAMES.slice(0, 9).map((n, i) => ({ name: n, r: Math.round(1000 + rand() * 900 - i * 15) }));
    board.push({ name: 'Du', r: S.arena.rating, me: true });
    board.sort((x, y) => y.r - x.r);
    return `
    <section class="card sec rank"><span class="medal">${rank}</span><div><h2>${S.arena.rating}</h2><p class="muted">Arena-Wertung · ${S.arena.wins} Siege</p><p class="small">${S.arena.tickets} / ${FR.BAL.arenaTickets} Kämpfe heute</p></div></section>
    <section class="sec"><h2 style="margin-bottom:10px">Gegner</h2><div class="gap">
      ${arenaOpps.map((o, i) => `<div class="card opp"><div><div class="row"><b>${esc(o.name)}</b><span class="small muted">${o.rating}</span></div>
        <div class="minis" style="margin:6px 0">${o.ids.map((id) => mini(id, true)).join('')}</div><span class="small">Kampfkraft <b class="pw ${o.power <= FR.teamPower(S) ? 'hi' : 'lo'}" style="font-size:15px">${fmt(o.power)}</b></span></div>
        <button class="btn red" data-act="arena" data-i="${i}" ${S.arena.tickets > 0 && S.team.some(Boolean) ? '' : 'disabled'}>Angreifen</button></div>`).join('')}
    </div></section>
    <section class="card sec"><h3 style="margin-bottom:8px">Rangliste im Subreddit</h3><div class="list">${board.map((m, i) => `<div class="lrow${m.me ? ' me' : ''}"><b>${i + 1}</b><span class="n">${esc(m.name)}</span><span>${m.r}</span></div>`).join('')}</div>
      <p class="small muted" style="margin-top:8px">Im Prototyp sind die Gegner Computer-Teams. In der Reddit-Version kämpfst du gegen gespeicherte Teams echter Spieler.</p></section>`;
  }

  const VIEWS = { kampf: viewKampf, team: viewTeam, festung: viewFestung, truhen: viewTruhen, buendnis: viewBuendnis, arena: viewArena };

  // ---------- Aufgaben, Einstellungen ----------
  function questSheet() {
    const days = FR.LOGIN_REWARDS.map((k, i) => `<div class="${i + 1 === S.login.streak ? 'on' : i + 1 < S.login.streak ? 'past' : ''}">Tag ${i + 1}<br>${k}</div>`).join('');
    const rows = FR.activeQuests(S).map((q) => {
      const p = Math.min(q.goal, S.quests[q.id] || 0), done = p >= q.goal, got = S.questClaimed[q.id];
      return `<div class="qrow"><div><b>${esc(q.text)}</b><div class="bar" style="margin-top:6px"><i style="width:${(p / q.goal) * 100}%"></i></div><span class="small muted">${p} / ${q.goal}</span></div>
        <button class="btn ${done && !got ? 'main' : ''}" data-act="claimq" data-q="${q.id}" ${done && !got ? '' : 'disabled'}>${got ? 'Erledigt' : kron(q.kronen)}</button></div>`;
    }).join('');
    const allGot = FR.activeQuests(S).every((q) => S.questClaimed[q.id]);
    sheet(`<h2>Täglich</h2>
      <div class="card" style="margin:12px 0"><div class="h-row"><b>Login-Serie</b><span class="small muted">Tag ${S.login.streak} von 7</span></div><div class="days">${days}</div>
      <button class="btn main" data-act="login" ${S.login.claimed ? 'disabled' : ''}>${S.login.claimed ? 'Heute abgeholt' : 'Abholen ' + kron(FR.LOGIN_REWARDS[S.login.streak - 1])}</button></div>
      <div class="gap">${rows}</div>
      <div class="qrow" style="margin-top:12px;background:#ffd23f22"><div><b>Alle Aufgaben erledigt</b><p class="small muted">${FR.QUEST_BONUS.kronen} Kronen und eine Kampftruhe</p></div>
        <button class="btn main" data-act="qbonus" ${allGot && !S.questBonus ? '' : 'disabled'}>${S.questBonus ? 'Erledigt' : 'Abholen'}</button></div>
      <p class="small muted" style="margin-top:10px">Neue Aufgaben gibt es jeden Tag um Mitternacht.</p>`, { quests: true });
  }
  function settingsSheet(confirmReset) {
    sheet(`<h2>Einstellungen</h2>
      <p class="muted" style="margin:6px 0 14px">Prototyp von „Fünf Reiche“. Der Spielstand wird in diesem Browser gespeichert.</p>
      <div class="card"><h3>Testfunktionen</h3><p class="small muted" style="margin:4px 0 10px">Nur im Prototyp, um späte Spielphasen auszuprobieren.</p>
        <div class="row wrap"><button class="btn" data-act="skip" data-h="1">Zeit +1 Std</button><button class="btn" data-act="skip" data-h="8">+8 Std</button><button class="btn" data-act="skip" data-h="24">+1 Tag</button><button class="btn" data-act="testkronen">+20.000 Kronen</button></div></div>
      <div class="card" style="margin-top:12px"><div class="row"><span class="grow"><h3>Ton</h3><p class="small muted">Kampfklänge, Fanfare und Truhen</p></span><button class="btn" data-act="sound">${FR.icon(FR.sfx.muted ? 'stumm' : 'ton')} ${FR.sfx.muted ? 'Aus' : 'An'}</button></div></div>
      <div class="card" style="margin-top:12px"><h3>Spielstand</h3>
        ${confirmReset ? '<p style="margin:8px 0">Wirklich alles löschen und neu beginnen?</p><div class="row"><button class="btn red" data-act="reset2">Ja, löschen</button><button class="btn" data-act="settings">Abbrechen</button></div>'
          : '<button class="btn red" style="margin-top:8px" data-act="reset">Neu beginnen</button>'}</div>`);
  }

  // ---------- Dialog-Rahmen ----------
  let sheetCtx = null;
  function sheet(html, ctx) {
    closeSheet();
    sheetCtx = ctx || {};
    const bg = document.createElement('div');
    bg.className = 'sheet-bg';
    bg.id = 'sheet';
    bg.innerHTML = `<div class="sheet${sheetCtx.light ? ' light' : ''}" role="dialog" aria-modal="true"><button class="x" data-act="close" aria-label="Schließen">${FR.icon('schliessen')}</button>${html}</div>`;
    bg.addEventListener('click', (e) => { if (e.target === bg) closeSheet(); });
    app.appendChild(bg);
  }
  function closeSheet() { const s = $('#sheet'); if (s) s.remove(); sheetCtx = null; }
  function refreshSheet() {
    if (!sheetCtx) return;
    if (sheetCtx.hero) heroSheet(sheetCtx.hero);
    else if (sheetCtx.quests) questSheet();
  }

  // ---------- Kampfansicht ----------
  const BG_OF_CHAPTER = (n) => FR.NATION_IDS[Math.floor((n - 1) / 10) % 5];
  function runBattle(battle, kind, onEnd) {
    battleOpen = true;
    closeSheet();
    const el = document.createElement('div');
    el.id = 'battle';
    const boss = kind === 'boss' ? FR.bossOf(S) : null;
    const bgN = boss ? boss.nation : kind === 'arena' ? FR.NATION_IDS[S.arena.wins % 5] : BG_OF_CHAPTER(S.stage);
    const sub = kind === 'stage' ? `Kapitel ${Math.floor((S.stage - 1) / 10) + 1} · ${FR.chapterName(S.stage)}` : kind === 'boss' ? 'Bündnis-Boss' : 'Arena';
    const title = kind === 'stage' ? `Stufe ${S.stage}${FR.isBossStage(S.stage) ? ' · Anführer' : ''}` : boss ? boss.name : 'Arena-Kampf';
    const mine = battle.sides[0];
    el.innerHTML = `
      <div class="bhead">
        <div class="btitle"><small>${esc(sub)}</small><b>${esc(title)}</b></div>
        <button class="snd" id="bsnd" aria-label="Ton an oder aus">${FR.icon(FR.sfx && FR.sfx.muted ? 'stumm' : 'ton')}</button>
        <span class="timer" id="btime">0 s</span>
      </div>
      <div class="arena">
        <div class="world" style="background-image:url(art/bg/${bgN}.webp)"></div>
        <div class="units"></div><div class="fx"></div>
        ${kind === 'boss' ? '<div class="bossdmg"><small>Schaden</small><b id="bdmg">0</b></div>' : ''}
      </div>
      <div class="bfoot">
        <div class="pts">${mine.map((u) => `<div class="pt" data-k="${u.key}" style="--tc:${tierColor(u.tier)}"><span class="face">${FR.heroSvg(u.heroId)}</span><i class="hp"><b></b></i><i class="en"><b></b></i></div>`).join('')}</div>
        <div class="bctl"><div class="speed">${[1, 2, 4].map((x) => `<button data-sp="${x}" aria-pressed="${x === 1}">${x}×</button>`).join('')}</div>
        <button class="btn ghost" id="bskip">Überspringen</button></div>
      </div>`;
    app.appendChild(el);
    const view = FR.battleStage($('.arena', el), battle);
    const pts = {};
    mine.forEach((u) => (pts[u.key] = el.querySelector(`.pt[data-k="${u.key}"]`)));
    let speed = 1, last = 0, acc = 0, finished = false, raf = 0, started = false;
    el.querySelectorAll('[data-sp]').forEach((b) => b.addEventListener('click', () => {
      speed = +b.dataset.sp;
      view.setSpeed(speed);
      el.querySelectorAll('[data-sp]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    }));
    $('#bskip', el).addEventListener('click', () => { if (finished) return; battle.runToEnd(); view.tally(battle.events); battle.events = []; view.settle(); draw(); end(); });
    $('#bsnd', el).addEventListener('click', (e) => { const m = FR.sfx.toggle(); e.currentTarget.innerHTML = FR.icon(m ? 'stumm' : 'ton'); });

    function draw() {
      view.draw();
      for (const u of mine) {
        const p = pts[u.key];
        p.querySelector('.hp b').style.width = Math.max(0, (u.hp / u.maxHp) * 100) + '%';
        p.querySelector('.en b').style.width = u.energy + '%';
        p.classList.toggle('full', u.energy >= 100 && u.alive);
        p.classList.toggle('down', !u.alive);
      }
      $('#btime', el).textContent = Math.floor(battle.time) + ' s' + (kind === 'boss' ? ' / 30 s' : '');
      const bd = $('#bdmg', el);
      if (bd) bd.textContent = fmt(battle.damageDealt[0]);
    }
    function frame(t) {
      const dt = Math.min(0.1, (t - (last || t)) / 1000);
      last = t;
      acc += dt * speed * (performance.now() < view.slowUntil ? 0.18 : 1);
      let steps = 0;
      while (acc >= 0.05 && !battle.done && steps++ < 8) { battle.step(0.05); acc -= 0.05; }
      const ev = battle.events;
      battle.events = [];
      view.handle(ev);
      draw();
      if (battle.done) { setTimeout(end, 700 / speed); return; }
      raf = requestAnimationFrame(frame);
    }
    function end() {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf);
      const res = onEnd(battle);
      save();
      setTimeout(() => showResult(res), 350);
    }
    function showResult(res) {
      const win = res.win;
      const box = document.createElement('div');
      box.className = 'result ' + (win ? 'win' : 'lose');
      const score = (u) => { const st = view.stats[u.key] || { dmg: 0, heal: 0 }; return st.dmg + st.heal; };
      const top = Math.max(1, ...mine.map(score));
      const mvp = mine.slice().sort((a, b) => score(b) - score(a))[0];
      const mst = view.stats[mvp.key] || { dmg: 0, heal: 0 };
      const mh = FR.HERO[mvp.heroId];
      box.innerHTML = `${win ? '<div class="rays"></div>' : ''}<div class="rbox">
        <div class="rtitle">${res.title}</div>
        <div class="mvp" style="--tc:${tierColor(mh.tier)}"><img src="art/heroes/${mvp.heroId}.webp" alt=""><div><small>Bester Kämpfer</small><b>${esc(mh.name)}</b><span>${fmt(mst.dmg)} Schaden${mst.heal ? ' · ' + fmt(mst.heal) + ' Heilung' : ''}</span></div></div>
        <div class="dbars">${mine.map((u, i) => `<div class="db${u.alive ? '' : ' down'}" style="--d:${0.25 + i * 0.08}s"><span class="face" style="border-color:${tierColor(u.tier)}">${FR.heroSvg(u.heroId)}</span><i><b style="--w:${((score(u) / top) * 100).toFixed(1)}%"></b></i><em>${fmt(score(u))}</em></div>`).join('')}</div>
        <div class="rbody">${res.body}</div>
        <div class="row" style="justify-content:center;margin-top:16px">${res.next ? `<button class="btn main" id="bnext">${res.next}</button>` : ''}<button class="btn" id="bclose">Zurück</button></div></div>`;
      el.appendChild(box);
      box.querySelectorAll('.loot > *').forEach((n, i) => (n.style.animationDelay = 0.7 + i * 0.18 + 's'));
      FR.sfx && FR.sfx.play(win ? 'win' : 'lose');
      const close = () => { el.remove(); battleOpen = false; render(); };
      $('#bclose', box).addEventListener('click', close);
      const nx = $('#bnext', box);
      if (nx) nx.addEventListener('click', () => { el.remove(); battleOpen = false; res.onNext(); });
    }
    draw();
    view.intro(() => { if (!finished) { started = true; raf = requestAnimationFrame(frame); } });
  }

  // Neu freigeschaltete Bereiche nach einem Sieg
  function unlockBox(before) {
    const fresh = FR.UNLOCKS.filter((u) => !before.includes(u.id) && FR.isUnlocked(S, u.id));
    return fresh.map((u) => `<div class="unlock"><span class="ui">${FR.icon(TABS.find((t) => t[0] === u.id)[2])}</span><div><small>Neu freigeschaltet</small><b>${esc(u.name)}</b><p>${esc(u.text)}</p></div></div>`).join('');
  }
  const unlockedIds = () => FR.UNLOCKS.filter((u) => FR.isUnlocked(S, u.id)).map((u) => u.id);

  function fightStage() {
    if (!S.team.some(Boolean) || battleOpen) return;
    const b = FR.fightStage(S);
    const before = unlockedIds();
    runBattle(b, 'stage', (battle) => {
      const r = FR.resolveStage(S, battle);
      const ub = r.win ? unlockBox(before) : '';
      lastLoss = !r.win;
      if (r.win) {
        const rw = r.reward;
        const nu = FR.UNLOCKS.find((u) => !before.includes(u.id) && FR.isUnlocked(S, u.id));
        return { win: true, title: 'Sieg', next: nu ? 'Zu: ' + nu.name : 'Nächste Stufe', onNext: nu ? () => { tab = nu.id; render(); } : fightStage,
          body: `<p class="muted">Stufe ${r.stage} geschafft</p><div class="loot">${gold(rw.gold)}${rw.kronen ? kron(rw.kronen) : ''}${rw.chests ? '<span class="price">' + FR.icon('truhe') + '+' + rw.chests + '</span>' : ''}</div>${ub}` };
      }
      const tips = FR.advice(S).map((t) => `<li>${esc(t)}</li>`).join('');
      return { win: false, title: 'Niederlage', body: `<p class="muted">Die Gegner waren zu stark. Das kannst du jetzt tun:</p><ul class="tips">${tips}</ul>`,
        next: 'Zum Team', onNext: () => { tab = 'team'; render(); } };
    });
  }
  function fightBoss() {
    if (!S.alliance || S.alliance.attempts <= 0 || battleOpen) return;
    const b = FR.bossBattle(S);
    runBattle(b, 'boss', (battle) => {
      const r = FR.attackBoss(S, battle);
      return { win: true, title: fmt(r.dmg) + ' Schaden', next: null, body: `<p>Dein Beitrag zum Bündnis-Boss. Noch ${S.alliance.attempts} Angriff${S.alliance.attempts === 1 ? '' : 'e'} heute.</p>` };
    });
  }
  function fightArena(i) {
    if (S.arena.tickets <= 0 || battleOpen || !arenaOpps) return;
    const opp = arenaOpps[i];
    const b = new FR.Battle(FR.buildSide(S, S.team), opp.side, { seed: now() });
    runBattle(b, 'arena', (battle) => {
      const win = battle.winner === 0;
      const r = FR.arenaResult(S, opp, win);
      return { win, title: win ? 'Sieg' : 'Niederlage', body: `<p>Wertung ${r.gain > 0 ? '+' : ''}${r.gain} → ${S.arena.rating}</p>${win ? '<p class="muted small">+4 Kronen und Gold</p>' : ''}` };
    });
  }

  // ---------- Aktionen ----------
  const ACTIONS = {
    tab: (d) => { tab = d.tab; closeSheet(); main.scrollTop = 0; render(); },
    fight: fightStage,
    collect: () => { const g = FR.collectMine(S); if (g > 0) toast('+' + fmt(g) + ' Gold'); },
    hero: (d) => heroSheet(d.id),
    lvl: (d) => { if (FR.levelUp(S, d.id)) refreshSheet(); },
    lvlmax: (d) => { let n = 0; while (FR.levelUp(S, d.id)) n++; if (n) toast(FR.HERO[d.id].name + ' +' + n + ' Stufen'); refreshSheet(); },
    star: (d) => { if (FR.starUp(S, d.id)) { toast('Neuer Stern für ' + FR.HERO[d.id].name + '!'); refreshSheet(); } },
    'team-in': (d) => teamIn(d.id),
    'team-out': (d) => { const i = S.team.indexOf(d.id); if (i >= 0) S.team[i] = null; afterTeamChange(); },
    replace: (d) => { S.team[+d.slot] = d.id; afterTeamChange(); },
    filter: (d) => { rosterFilter = d.f; },
    build: (d) => { if (FR.startUpgrade(S, d.b)) toast(FR.BUILDINGS[d.b].name + ': Ausbau gestartet'); },
    speed: (d) => { const c = FR.speedupCost(FR.remaining(S, d.b)); if (FR.speedup(S, d.b)) toast(c ? 'Beschleunigt für ' + c + ' Kronen' : 'Gratis fertiggestellt'); else toast('Nicht genug Kronen.'); },
    help: (d) => { const n = FR.requestHelp(S, d.b); if (n) toast('Hilfe angefordert. Bündnismitglieder helfen gleich.'); },
    builder: () => { if (FR.buyBuilder(S)) toast('Zweiter Baumeister eingestellt!'); },
    open: (d) => openChest(d.c),
    closesummon: () => { const o = $('#summon'); if (o) o.remove(); },
    sound: () => { FR.sfx.toggle(); settingsSheet(false); },
    freechest: () => { if (FR.claimFreeChest(S)) toast('Gratis-Kampftruhe erhalten!'); },
    buy: (d) => buySheet(d.p),
    confirmbuy: (d) => {
      const r = FR.buyPack(S, d.p);
      closeSheet();
      if (r && typeof r === 'object') { toast('Starterpaket gekauft!'); save(); render(); return; }
      if (r) toast('Kronen gutgeschrieben (simuliert).');
    },
    goldsack: (d) => { const g = FR.buyGoldsack(S, d.o); if (g) toast('+' + fmt(g) + ' Gold'); },
    join: (d) => { FR.joinAlliance(S, d.a); toast('Willkommen im Bündnis!'); },
    leave: () => { FR.leaveAlliance(S); },
    boss: fightBoss,
    mile: (d) => { if (FR.claimMilestone(S, +d.i)) toast('Bündnis-Belohnung erhalten!'); },
    donate: () => { if (FR.donate(S)) toast('Danke für die Spende! +3 Kronen'); },
    arena: (d) => fightArena(+d.i),
    quests: questSheet,
    claimq: (d) => { if (FR.claimQuest(S, d.q)) refreshSheet(); },
    qbonus: () => { if (FR.claimQuestBonus(S)) { toast('Bonus: Kronen und Kampftruhe!'); refreshSheet(); } },
    login: () => { const k = FR.claimLogin(S); if (k) { toast('+' + k + ' Kronen'); refreshSheet(); } },
    settings: () => settingsSheet(false),
    skip: (d) => { S.timeOffset = (S.timeOffset || 0) + d.h * 3600e3; tickNow(); toast('Zeit vorgespult: +' + d.h + ' Std'); },
    testkronen: () => { S.kronen += 20000; toast("+20.000 Kronen (Test)"); },
    reset: () => settingsSheet(true),
    reset2: () => { S = FR.newState(); FR.tick(S); lastLoss = false; tab = 'kampf'; closeSheet(); toast('Neues Spiel gestartet'); },
    close: closeSheet,
    lockinfo: (d) => { const u = FR.UNLOCKS.find((x) => x.id === d.u); toast(`${u.name} wird nach Stufe ${u.stage} freigeschaltet.`); },
  };

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled || battleOpen) return;
    const fn = ACTIONS[b.dataset.act];
    if (!fn) return;
    if (FR.sfx && !['open', 'sound'].includes(b.dataset.act)) FR.sfx.play('click');
    fn(b.dataset);
    save();
    if (!battleOpen) { renderTop(); renderNav(); if (!['quests', 'settings', 'hero', 'buy', 'close', 'reset', 'open', 'team-in'].includes(b.dataset.act) || !$('#sheet')) main.innerHTML = VIEWS[tab](); updateTimers(); }
  });

  // ---------- Uhr ----------
  function updateTimers() {
    document.querySelectorAll('[data-until]').forEach((n) => (n.textContent = fmtTime((+n.dataset.until - now()) / 1000)));
    document.querySelectorAll('[data-prog]').forEach((n) => {
      const x = S.buildings[n.dataset.prog];
      if (x.until) n.style.width = Math.min(100, ((now() - x.start) / (x.until - x.start)) * 100) + '%';
    });
    document.querySelectorAll('[data-speed]').forEach((n) => {
      const c = FR.speedupCost(FR.remaining(S, n.dataset.speed));
      n.innerHTML = c ? 'Beschleunigen ' + kron(c) : 'Gratis fertigstellen';
    });
  }
  let lastDay = null;
  function tickNow() {
    const ev = FR.tick(S);
    for (const e of ev) {
      if (e.type === 'built') toast(FR.BUILDINGS[e.b].name + ' ist jetzt Stufe ' + e.lvl + '!');
      if (e.type === 'help') toast(esc(e.who) + ' hilft beim Bau: ' + FR.BUILDINGS[e.b].name);
    }
    const dayChanged = lastDay !== S.day;
    lastDay = S.day;
    if (!battleOpen) {
      if (ev.length || dayChanged) { renderTop(); renderNav(); if (!$('#sheet')) main.innerHTML = VIEWS[tab](); }
      else renderTop();
      updateTimers();
    }
    save();
  }

  // ---------- Start ----------
  function start(data) {
    const stored = FR.load();
    S = data && data.v === 1 ? data : null;
    if (stored && (!S || stored.lastTick > S.lastTick)) S = stored;
    if (!S) S = FR.newState();
    FR.tick(S);
    lastDay = S.day;
    window.claude && window.claude.hot && window.claude.hot.snapshot && window.claude.hot.snapshot(() => S);
    render();
    motes();
    titleScreen(() => { if (!S.login.claimed) setTimeout(questSheet, 300); });
    setInterval(tickNow, 1000);
  }

  // Schwebende Lichtfunken hinter der Oberfläche
  function motes() {
    const m = document.createElement('div');
    m.className = 'motes';
    m.setAttribute('aria-hidden', 'true');
    m.innerHTML = Array.from({ length: 18 }, () => `<i style="left:${(Math.random() * 100).toFixed(1)}%;--t:${(9 + Math.random() * 10).toFixed(1)}s;animation-delay:-${(Math.random() * 18).toFixed(1)}s;--x:${(Math.random() * 60 - 30).toFixed(0)}px;--z:${(0.5 + Math.random()).toFixed(2)}"></i>`).join('');
    app.prepend(m);
  }

  // Titelbildschirm mit den fünf Kristallen; die erste Berührung schaltet auch den Ton frei
  function titleScreen(done) {
    const gem = (c) => `<svg viewBox="0 0 20 34" aria-hidden="true"><path d="M10 0 20 11 10 34 0 11Z" fill="${c}"/><path d="M10 0 14 11 10 34 6 11Z" fill="#fff" opacity=".38"/><path d="M0 11h20" stroke="#fff" stroke-opacity=".5" stroke-width=".8"/></svg>`;
    const t = document.createElement('div');
    t.id = 'title';
    t.innerHTML = `<div class="t-art"></div><div class="t-veil"></div>
      <div class="t-logo"><div class="t-gems">${FR.NATION_IDS.map((n, i) => `<span style="--i:${i}">${gem(FR.NATIONS[n].color)}</span>`).join('')}</div>
        <h1>Fünf Reiche</h1><p>Helden · Kristalle · Bündnisse</p></div>
      <button class="t-start">Tippe, um zu beginnen</button>
      <small class="t-foot">Prototyp · Spielstand wird im Browser gespeichert</small>`;
    app.appendChild(t);
    let gone = false;
    t.addEventListener('click', () => {
      if (gone) return;
      gone = true;
      if (FR.sfx) { FR.sfx.unlock(); FR.sfx.play('start'); }
      t.classList.add('go');
      setTimeout(() => { t.remove(); done(); }, 650);
    });
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
}
