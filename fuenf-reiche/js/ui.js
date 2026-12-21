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
  let autoFight = false;   // Auto-Kampf: nach jedem Sieg direkt die nächste Stufe
  let battleSpeed = 1;     // gewählte Kampfgeschwindigkeit bleibt erhalten
  let autoForge = null, af = null; // Auto-Schmieden: Takt und Zähler

  // ---------- Hilfen ----------
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => {
    n = Math.floor(n);
    if (n < 10000) return n.toLocaleString('de-DE');
    if (n < 1e6) return (n / 1000).toFixed(n < 1e5 ? 1 : 0).replace('.', ',') + 'k';
    if (n < 1e9) return (n / 1e6).toFixed(n < 1e7 ? 2 : 1).replace('.', ',') + ' Mio';
    if (n < 1e12) return (n / 1e9).toFixed(2).replace('.', ',') + ' Mrd';
    return (n / 1e12).toFixed(2).replace('.', ',') + ' Bio';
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
    const inTeam = S.champ === id;
    const canLv = owned && FR.canLevel(S, id);
    const stars = owned ? o.stars : 0;
    return `<button class="hcard${owned ? '' : ' locked'}${inTeam && !opts.noTeam ? ' in' : ''}${FR.tierIdx(h.tier) >= 3 ? ' glow' : ''}" style="--tc:${tierColor(h.tier)}" data-act="hero" data-id="${id}" aria-label="${esc(h.name)}">
      ${FR.heroSvg(id, { look: opts.look || (S.champ === id ? FR.gearLook(S.gear) : 0) })}
      ${inTeam && !opts.noTeam ? '<span class="ctag">Champion</span>' : ''}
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
  const faceOf = (u) => (u.isPet ? FR.petImg(u.nation, u.tier, 'face') : FR.heroSvg(u.heroId, { look: u.look }));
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
  const TABS = [['kampf', 'Kampf', 'kampf'], ['held', 'Held', 'held'], ['festung', 'Festung', 'festung'], ['truhen', 'Truhen', 'truhe'], ['gemeinschaft', 'Gemeinschaft', 'team'], ['arena', 'Arena', 'arena']];
  // Gesehen-Liste: Hinweise in der Leiste nur für wirklich Neues
  const buildSum = () => Object.values(S.buildings).reduce((a, b) => a + b.lvl, 0);
  const starReady = () => Object.keys(S.heroes).filter((id) => S.heroes[id].stars < 5 && S.heroes[id].shards >= FR.starCost(S, id));
  let freshHeroes = new Set(); // im Team-Bereich als „Neu“ markiert, bis man ihn verlässt
  function seenInit() {
    if (S.seen) return;
    S.seen = { heroes: Object.keys(S.heroes), stars: starReady(), built: buildSum(), tabs: ['kampf', 'held', 'truhen'].concat(FR.UNLOCKS.filter((u) => FR.isUnlocked(S, u.id)).map((u) => u.id)), day: {} };
  }
  function markSeen(t) {
    const sn = S.seen;
    if (t === 'held') {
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
    if (t === 'held') return Object.keys(S.heroes).some((id) => !sn.heroes.includes(id)) || starReady().some((id) => !sn.stars.includes(id)) ? '!' : '';
    if (t === 'festung') return buildSum() > sn.built ? '!' : '';
    if (t === 'held' && FR.isUnlocked(S, 'stall') && !S.hatch && S.eggs.length) return '!';
    if (t === 'truhen') return S.chests.kampf + (FR.freeChestReady(S) ? 1 : 0) + (FR.isUnlocked(S, 'stall') ? FR.eggTokens(S) : 0) || '';
    if (sn.day[t] === S.day) return '';
    if (t === 'gemeinschaft') { const c = FR.comm(S); const g = c.friends.filter((f) => f.giftIn).length; return g || (S.alliance && S.alliance.attempts) || ''; }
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
    if (tab === 'buendnis') { tab = 'gemeinschaft'; commSub = 'buendnis'; }
    if (!FR.isUnlocked(S, tab) || !VIEWS[tab]) tab = 'kampf';
    renderTop();
    renderNav();
    main.innerHTML = VIEWS[tab]();
    updateTimers();
  }

  // ---------- Kampf (Kampagne) mit Ausrüstung und Amboss ----------
  function nextHint() {
    if (lastLoss) return FR.advice(S)[0];
    const empty = FR.SLOTS.filter((sl) => !S.gear[sl.id]).length;
    if (empty && S.hammers > 0) return `Noch ${empty} Ausrüstungsplätze frei. Tippe auf den Amboss und schmiede Ausrüstung.`;
    if (S.chests.kampf > 0) return `Du hast ${S.chests.kampf} Kampftruhe${S.chests.kampf > 1 ? 'n' : ''}. Neue Helden stärken deine Sammlung und können Champion werden.`;
    if (FR.canUpgradeAnvil(S)) return 'Verbessere den Amboss: Er schmiedet dann seltenere Gegenstände.';
    if (FR.canLevel(S, S.champ)) return 'Du hast genug Gold, um deinen Champion zu verbessern.';
    return 'Weiter so! Jede 10. Stufe wartet ein Anführer mit Extra-Belohnung.';
  }
  const champLook = () => FR.gearLook(S.gear);
  const fig = (id, foe, i, len, look, tier) => { const pet = String(id).startsWith('pet_');
    return `<img src="${pet ? FR.petSrc(id.slice(4), tier) : `art/sprites/${FR.lookId(id, look)}.webp`}" alt="" style="--i:${i};--n:${len}" class="${foe ? 'foe' : ''}${pet ? ' petfig' : ''}" onerror="${pet ? `if(this.dataset.f)this.remove();else{this.dataset.f=1;this.src='art/sprites/${id}.webp'}` : 'this.remove()'}">`; };
  function slotBtn(sl) {
    const it = S.gear[sl.id];
    return `<button class="gslot${it ? ' has t' + FR.tierIdx(it.tier) : ''}" data-act="slot" data-s="${sl.id}" aria-label="${esc(sl.name)}" style="${it ? '--tc:' + tierColor(it.tier) : ''}">
      ${it ? FR.itemImg(it) + `<span class="glv">Lv ${it.lvl}</span>` + (it.set ? `<span class="gset" style="--nc:${FR.NATIONS[it.set].color}" title="${FR.NATIONS[it.set].name}">${FR.sealImg(it.set)}</span>` : '') : `<span class="gempty">${esc(sl.name)}</span>`}</button>`;
  }
  const STOP_OPTS = [['A', 'A'], ['S', 'S'], ['SS', 'SS'], ['SS+', 'SS+'], ['E', 'Elite'], ['nie', 'Nie']];
  const stopLabel = () => (STOP_OPTS.find((o) => o[0] === (S.autoStop || 'SS')) || STOP_OPTS[2])[1];

  // ---------- Auto-Schmieden ----------
  function stopAutoForge(why) {
    if (!autoForge) return;
    clearInterval(autoForge);
    autoForge = null;
    if (af && af.n) toast(`Auto-Schmieden: ${af.n}× geschmiedet, ${af.eq} angelegt${af.gold ? ', +' + fmt(af.gold) + ' Gold' : ''}${why ? ' · ' + why : ''}`);
    af = null;
    if (!battleOpen) { renderTop(); if (tab === 'kampf' && !$('#sheet')) main.innerHTML = VIEWS[tab](); updateTimers(); }
  }
  function startAutoForge() {
    if (S.pending) { forgeSheet(false); return; }
    if (S.hammers <= 0) { toast('Keine Hämmer mehr.'); return; }
    af = { n: 0, eq: 0, gold: 0 };
    autoForge = setInterval(autoForgeStep, 380);
    autoForgeStep();
  }
  function autoForgeStep() {
    if (!autoForge || battleOpen || $('#sheet') || S.pending) return; // pausiert, solange etwas anderes offen ist
    if (S.hammers <= 0) { stopAutoForge('Hämmer aufgebraucht'); return; }
    const it = FR.forge(S);
    if (!it) { stopAutoForge(); return; }
    af.n++;
    const ti = FR.tierIdx(it.tier), stop = S.autoStop === 'nie' ? 99 : FR.tierIdx(S.autoStop || 'SS');
    if (ti >= stop) {
      stopAutoForge(tierName(it.tier) + ' gefunden!');
      save();
      FR.sfx && FR.sfx.play('reveal', Math.max(0, ti - 2));
      forgeSheet(true);
      return;
    }
    if (FR.itemDelta(S, it) > 0) { FR.equipPending(S); af.eq++; gearFlash(it); }
    else af.gold += FR.sellPending(S);
    save();
    renderTop();
    if (tab === 'kampf') {
      main.innerHTML = VIEWS[tab]();
      updateTimers();
      const b = $('.forgebtn');
      if (b) { b.style.setProperty('--tc', tierColor(it.tier)); b.classList.add('strike'); }
    }
    FR.sfx && FR.sfx.play('hit', 0);
  }

  function forgePanel() {
    const look = champLook(), h = FR.HERO[S.champ];
    const left = FR.SLOTS.slice(0, 4).map(slotBtn).join(''), right = FR.SLOTS.slice(4).map(slotBtn).join('');
    const up = S.anvil.until > now();
    const nextH = S.hammers < FR.BAL.hammerCap ? S.hammerAt + FR.BAL.hammerRegenMin * 60000 : 0;
    return `<section class="forge sec">
      <div class="doll">
        <div class="gcol">${left}</div>
        <button class="champ g${FR.lookFx(look)}" data-act="hero" data-id="${S.champ}" style="--tc:${tierColor(h.tier)}" aria-label="Champion ${esc(h.name)}">
          <span class="aura"></span><img src="art/sprites/${FR.lookId(S.champ, look)}.webp" alt="">
          <span class="cname">${esc(h.name)} <small>${tierName(h.tier)} · Lv ${S.heroes[S.champ].lvl}</small></span></button>
        <div class="gcol">${right}</div>
      </div>
      ${setLine()}
      <div class="anvilrow">
        <button class="anvilinfo" data-act="anvil"><b>Amboss</b><span>Stufe ${S.anvil.lvl}</span>${up ? '<small data-until="' + S.anvil.until + '"></small>' : FR.canUpgradeAnvil(S) ? '<small class="up">Verbessern!</small>' : '<small>Chancen</small>'}</button>
        <button class="forgebtn" data-act="forge" ${S.hammers > 0 ? '' : 'disabled'}><img src="art/ui/amboss.webp" alt=""><span class="hc">${FR.icon('hammer')}${fmt(S.hammers)}</span><b>Schmieden</b></button>
        <button class="autobtn${autoForge ? ' on' : ''}" data-act="forgeauto" ${S.hammers > 0 || autoForge ? '' : 'disabled'}><b>${autoForge ? 'Stopp' : 'Auto'}</b><small>${autoForge ? af.n + '× geschmiedet' : 'Halt ab ' + stopLabel()}</small></button>
      </div>
      <p class="small muted center">${nextH ? 'Nächster Hammer in <b data-until="' + nextH + '"></b> · ' : ''}Hämmer gibt es für jeden Sieg (Anführer: ${FR.BAL.hammerBoss}).</p>
    </section>`;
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
    const me = FR.buildSide(S).units;
    return `
    <section class="scene sec" style="background-image:url(art/bg/${BG_OF_CHAPTER(n)}.webp)">
      <div class="scene-top">
        <span class="chap">Kapitel ${ch + 1} · ${FR.chapterName(n)}</span>
        <h2>Stufe ${n}</h2>
        ${FR.isBossStage(n) ? '<span class="bosstag">Anführer</span>' : ''}
      </div>
      <div class="path">${dots}</div>
      <div class="lineup"><div class="side me">${me.map((u, i) => fig(u.heroId, false, i, me.length, u.look, u.tier)).join('')}</div><div class="side foe">${enemy.units.map((u, i) => fig(u.heroId, true, i, enemy.units.length)).join('')}</div></div>
      <div class="vsbar"><div><small>Dein Champion</small><b class="${myP >= enP ? 'hi' : 'lo'}">${fmt(myP)}</b></div><span class="vs">VS</span><div class="r"><small>Gegner</small><b>${fmt(enP)}</b></div></div>
    </section>
    ${enemy.trait ? `<div class="trait sec"><b>Anführer: ${esc(enemy.trait.name)}</b><p class="small">${esc(enemy.trait.text)}</p><p class="small"><b>Konter:</b> ${esc(enemy.trait.counter)}</p></div>` : ''}
    <div class="fightrow"><button class="btn main big fight" data-act="fight">${FR.icon('schwert')}Kämpfen</button>
      <button class="autofight${autoFight ? ' on' : ''}" data-act="autofight" aria-pressed="${autoFight}"><span class="ai">${FR.icon('schwert')}</span><b>Auto</b><small>${autoFight ? 'an' : 'aus'}</small></button></div>
    <p class="reward">Belohnung ${gold(r.gold)}<span class="price">${FR.icon('hammer')}+${r.hammers}</span>${r.kronen ? kron(r.kronen) : ''}${r.chests ? `<span class="price">${FR.icon('truhe')}+${r.chests}</span>` : ''}${r.eggs ? `<span class="price">${FR.icon('ei')}+${r.eggs}</span>` : ''}</p>
    ${forgePanel()}
    <div class="hint sec">${FR.icon('stern')}<span>${esc(nextHint())}</span></div>
    <div class="quick sec">
      <button class="tile" data-act="tab" data-tab="truhen">${FR.chestImg('kampf')}<b>Truhen</b><small>${S.chests.kampf ? S.chests.kampf + ' bereit' : FR.freeChestReady(S) ? 'Gratis bereit' : 'Gratis in <span data-until="' + S.freeChestAt + '"></span>'}</small>${S.chests.kampf || FR.freeChestReady(S) ? '<span class="badge">!</span>' : ''}</button>
      <button class="tile" data-act="quests"><span class="ti">${FR.icon('aufgaben')}</span><b>Aufgaben</b><small>${done} von ${qs.length} erledigt</small><span class="tbar"><i style="width:${(done / qs.length) * 100}%"></i></span></button>
      ${FR.isUnlocked(S, 'pass') ? passTile() : ''}
      ${FR.isUnlocked(S, 'ereignis') ? eventTile() : ''}
      ${FR.isUnlocked(S, 'tagesboss') ? dailyTile() : ''}
      ${achTile()}
      ${FR.isUnlocked(S, 'festung') ? `<button class="tile" data-act="collect" ${mineG >= 1 ? '' : 'disabled'}><span class="ti">${FR.icon('gold')}</span><b>Goldmine</b><small>${fmt(mineG)} / ${fmt(cap)}</small><span class="tbar"><i style="width:${Math.min(100, (mineG / cap) * 100)}%"></i></span></button>` : ''}
      ${FR.isUnlocked(S, 'arena') ? `<button class="tile" data-act="tab" data-tab="arena"><span class="ti">${FR.icon('arena')}</span><b>Arena</b><small>${FR.arenaRank(S.arena.rating)} · ${S.arena.tickets} Kämpfe</small></button>` : ''}
      ${nu ? `<div class="tile teaser"><span class="ti">${FR.icon('schloss')}</span><b>${esc(nu.name)}</b><small>Nach Stufe ${nu.stage} · noch ${Math.max(0, nu.stage - (n - 1))}</small><span class="tbar"><i style="width:${Math.min(100, ((n - 1) / nu.stage) * 100)}%"></i></span></div>` : ''}
    </div>`;
  }

  // ---------- Gegenstände: Anzeige, Schmieden, Vergleich ----------
  const subText = (it) => Object.entries(it.subs || {}).map(([k, v]) => `+${(v * 100).toFixed(1).replace('.', ',')} % ${FR.SUBSTATS[k].name}`);
  const mainText = (it) => (FR.SLOT[it.slot].main === 'atk' ? '+' + fmt(FR.itemMain(it)) + ' Angriff' : '+' + fmt(FR.itemMain(it)) + ' Leben');
  function itemCard(it, label) {
    return `<div class="icard t${FR.tierIdx(it.tier)}" style="--tc:${tierColor(it.tier)}">
      ${label ? `<small class="ilab">${label}</small>` : ''}${FR.itemImg(it, 'big')}
      <b class="iname">${esc(FR.itemName(it))}</b><span class="itier">${tierName(it.tier)} · ${esc(FR.SLOT[it.slot].name)} · Lv ${it.lvl}</span>
      <ul><li>${mainText(it)}</li>${subText(it).map((t) => `<li>${t}</li>`).join('')}</ul>${it.set ? `<span class="iset" style="--nc:${FR.NATIONS[it.set].color}">${FR.sealImg(it.set)}Set ${FR.NATIONS[it.set].name}</span>` : ''}</div>`;
  }
  function forgeSheet(fresh) {
    const it = S.pending;
    if (!it) return;
    const cur = S.gear[it.slot], d = FR.itemDelta(S, it);
    const ti = FR.tierIdx(it.tier);
    sheet(`<div class="forgeres lv${ti}${fresh ? ' fresh' : ''}" style="--tc:${tierColor(it.tier)}">${ti >= 3 ? '<div class="rays"></div>' : ''}
      <h2 style="color:${tierColor(it.tier)}">${tierName(it.tier)}</h2>
      <div class="cmp">${itemCard(it, 'Neu')}${cur ? itemCard(cur, 'Angelegt') : `<div class="icard empty"><small class="ilab">Angelegt</small><p class="muted">Platz frei</p></div>`}</div>
      <p class="delta ${d >= 0 ? 'hi' : 'lo'}">Kampfkraft ${d >= 0 ? '+' : ''}${fmt(Math.abs(d)) === '0' ? '0' : (d < 0 ? '−' : '') + fmt(Math.abs(d))}</p>
      <div class="row" style="justify-content:center;gap:10px">
        <button class="btn ${d >= 0 ? 'go' : ''}" data-act="equip">Anlegen</button>
        <button class="btn ${d < 0 ? 'main' : ''}" data-act="sell">Verkaufen ${gold(FR.sellValue(it))}</button></div>
      ${cur ? `<p class="small muted center" style="margin-top:6px">Beim Anlegen wird das alte Teil für ${fmt(FR.sellValue(cur))} Gold verkauft.</p>` : ''}
      ${S.hammers > 0 ? '<p class="small muted center" style="margin-top:8px">Nach der Entscheidung kannst du weiterschmieden.</p>' : ''}</div>`, { forge: true });
  }
  function doForge() {
    if (S.pending) { forgeSheet(false); return; }
    const it = FR.forge(S);
    if (!it) { toast('Keine Hämmer mehr. Gewinne Kämpfe oder warte kurz.'); return; }
    save();
    const ti = FR.tierIdx(it.tier);
    FR.sfx && FR.sfx.play(ti >= 3 ? 'reveal' : 'hit', Math.max(0, ti - 2));
    const b = $('.forgebtn');
    if (b) { b.classList.remove('strike'); void b.offsetWidth; b.classList.add('strike'); b.style.setProperty('--tc', tierColor(it.tier)); }
    setTimeout(() => { forgeSheet(true); renderTop(); }, ti >= 4 ? 520 : 260);
  }
  function slotSheet(sid) {
    const it = S.gear[sid], sl = FR.SLOT[sid];
    sheet(`<h2>${esc(sl.name)}</h2>${it ? `<div class="cmp one">${itemCard(it)}</div>` : '<p class="muted" style="margin:10px 0">Noch nichts angelegt. Schmiede am Amboss.</p>'}
      ${FR.canReroll(it) ? `<button class="btn main" style="margin-top:10px" data-act="reroll" data-s="${sid}">${FR.icon('hammer')} Umschmieden</button>` : ''}
      <p class="small muted" style="margin-top:10px">${sl.main === 'atk' ? 'Hauptwert: Angriff' : 'Hauptwert: Leben'}. Seltenere Gegenstände haben mehr Zusatzwerte und sehen prächtiger aus. Die Gegenstandsstufe folgt deiner Kampagnenstufe.${it && !FR.canReroll(it) ? ' C-Teile haben keine Zusatzwerte und lassen sich nicht umschmieden.' : ''}</p>`);
  }
  // Umschmieden: Zusatzwerte neu würfeln, optional einen festhalten
  let rrLock = null;
  const rollText = (r) => `+${(r.v * 100).toFixed(1).replace('.', ',')} % ${FR.SUBSTATS[r.k].name}`;
  function rerollSheet(sid) {
    const it = S.gear[sid];
    if (!it) return;
    const res = S.reroll && S.reroll.slot === sid ? S.reroll : null;
    const rolls = FR.itemRolls(it);
    if (rrLock != null && !rolls[rrLock]) rrLock = null;
    const lockable = FR.canLock(it), c = FR.rerollCost(it, rrLock, S), ti = FR.tierIdx(it.tier);
    const lockRows = rolls.map((r, i) => `<button class="lockrow${rrLock === i ? ' on' : ''}" data-act="rrlock" data-i="${i}" ${lockable ? '' : 'disabled'}><span>${rollText(r)}</span><span class="lk">${rrLock === i ? FR.icon('schloss') + ' fest' : lockable ? 'festhalten' : ''}</span></button>`).join('');
    const btn = `<button class="btn main big rrbtn" data-act="rrgo" data-s="${sid}" ${S.hammers >= c.hammers && S.kronen >= c.kronen ? "" : "disabled"}><span>Umschmieden</span><span class="cost">${FR.icon("hammer")}${c.hammers}${c.kronen ? " + " + kron(c.kronen) : ""}</span></button>`;
    if (res) {
      const ni = FR.rerollItem(S), d = FR.rerollDelta(S);
      sheet(`<h2>Umschmieden</h2>
        <div class="cmp">${itemCard(ni, 'Neu')}${itemCard(it, 'Jetzt')}</div>
        <p class="delta ${d >= 0 ? 'hi' : 'lo'}">Kampfkraft ${d >= 0 ? '+' : '−'}${fmt(Math.abs(d))}</p>
        <div class="row" style="justify-content:center;gap:10px"><button class="btn go" data-act="rrok">Übernehmen</button><button class="btn" data-act="rrno" data-s="${sid}">Alte behalten</button></div>
        <p class="small muted center" style="margin-top:8px">Erst mit „Übernehmen“ ändert sich dein Teil.</p>`, { reroll: sid });
      return;
    }
    sheet(`<h2>Umschmieden</h2><div class="cmp one">${itemCard(it)}</div>
      <p class="small" style="margin:10px 0 6px">Die ${FR.ITEM_SUBS[ti]} Zusatzwerte werden neu gewürfelt (Art und Höhe). Platz, Seltenheit, Stufe und Hauptwert bleiben. Du entscheidest danach, ob du das Ergebnis übernimmst.</p>
      <div class="locks">${lockRows}</div>
      <p class="small muted" style="margin:6px 0 10px">${lockable ? `Einen Wert festhalten kostet zusätzlich ${kron(FR.LOCK_KRONEN[ti])}. Er bleibt genau so, die anderen werden neu gewürfelt.` : 'Bei nur einem Zusatzwert gibt es nichts festzuhalten.'}</p>
      ${btn}<p class="small muted" style="margin-top:6px">Du hast ${FR.icon('hammer')}${fmt(S.hammers)}</p>`, { reroll: sid });
  }
  // ---------- Ausrüstungs-Sets ----------
  function setLine() {
    const c = FR.setCounts(S.gear), ids = Object.keys(c).sort((a, b) => c[b] - c[a]);
    const chips = ids.filter((n) => c[n] >= 1).slice(0, 3).map((n) => { const st = FR.setStep(c[n]);
      return `<span class="setchip${st ? ' on' : ''}" style="--nc:${FR.NATIONS[n].color}">${FR.sealImg(n)}${c[n]}/${FR.SET_STEPS.find((x) => x > st) || 8}</span>`; }).join('');
    const b = FR.setBonus(S.gear);
    return `<button class="setline" data-act="sets"><b>Sets</b>${chips || '<span class="small muted">noch keine</span>'}<small>${b ? esc(bonusTxt(b)) : 'ab 2 Teilen eines Reichs'}</small></button>`;
  }
  function setSheet() {
    const c = FR.setCounts(S.gear);
    const rows = FR.NATION_IDS.map((n) => { const nat = FR.NATIONS[n], st = FR.setStep(c[n] || 0);
      return `<div class="setrow" style="--nc:${nat.color}"><div class="h-row">${FR.sealImg(n, 'md')}<b class="grow">${nat.name}</b><span class="small">${c[n] || 0} ${(c[n] || 0) === 1 ? 'Teil' : 'Teile'}</span></div>
        <div class="setsteps">${FR.SET_STEPS.map((k) => `<span class="${st >= k ? 'on' : ''}${st === k ? ' cur' : ''}"><b>${k}</b> ${esc(bonusTxt(FR.SET_BONUS[n][k]))}</span>`).join('')}</div></div>`; }).join('');
    const ev = FR.eventOf(S);
    sheet(`<h2>Ausrüstungs-Sets</h2>
      <p class="small" style="margin:6px 0 10px">Jedes geschmiedete Teil gehört zu einem der fünf Reiche (Siegel am Platz). Trägst du mehrere Teile desselben Reichs, bekommt dein Champion einen Bonus. Es gilt die höchste erreichte Stufe; zwei Sets gleichzeitig sind möglich, zum Beispiel 4 + 4.</p>
      ${rows}
      <p class="small muted" style="margin-top:10px">Das Reich eines Teils ist zufällig. ${FR.isUnlocked(S, 'ereignis') ? `Diese Woche gehören ${Math.round(FR.SET_EVENT_SHARE * 100)} % der geschmiedeten Teile zu ${FR.NATIONS[ev.realm].name} (Reich der Woche).` : 'Ab dem Wochen-Ereignis gibt es jede Woche ein Reich, das öfter vorkommt.'} Der Set-Bonus zählt beim Vergleich „Kampfkraft +/−“ schon mit.</p>`);
  }

  // ---------- Belohnungen anzeigen ----------
  function rewardShort(rw) {
    if (rw.hero) return `<b style="color:${tierColor(rw.hero)}">${tierName(rw.hero)}</b><small>Champion</small>`;
    if (rw.nest) return `<img src="art/ui/ei.webp" alt=""><small>${esc(FR.NESTS[rw.nest].name)}</small>`;
    const a = [];
    if (rw.kronen) a.push(kron(rw.kronen));
    if (rw.hammers) a.push(`<span class="price">${FR.icon('hammer')}${rw.hammers}</span>`);
    if (rw.chests) a.push(`<span class="price">${FR.icon('truhe')}${rw.chests}</span>`);
    if (rw.eggs) a.push(`<span class="price">${FR.icon('ei')}${rw.eggs}</span>`);
    return a.join(' ');
  }
  function showReward(r, src) {
    if (r.heroRes) { revealHero(r.heroRes, { name: src, color: tierColor(FR.HERO[r.heroRes.heroId].tier), art: 'gS' }); return; }
    toast(src + ': ' + FR.rewardText(r) + (r.egg ? ' (' + tierName(r.egg.tier) + '-Ei, ' + FR.PETS[r.egg.species].name + ')' : ''));
  }

  // ---------- Saison-Pass ----------
  function passTile() {
    const p = FR.pass(S), l = FR.passLevel(S), n = FR.passClaimable(S);
    const inL = l >= FR.PASS_LEVELS ? 1 : (p.xp % FR.PASS_XP) / FR.PASS_XP;
    return `<button class="tile" data-act="pass"><span class="ti">${FR.icon('stern')}</span><b>Saison-Pass</b><small>Stufe ${l} / ${FR.PASS_LEVELS}${p.premium ? ' · König' : ''}</small><span class="tbar"><i style="width:${inL * 100}%"></i></span>${n ? `<span class="badge">${n}</span>` : ''}</button>`;
  }
  function passSheet() {
    const p = FR.pass(S), l = FR.passLevel(S), max = l >= FR.PASS_LEVELS;
    const cell = (tr, lv) => {
      const got = p[tr][lv], can = FR.passCanClaim(S, tr, lv), rw = tr === 'free' ? FR.passFree(lv) : FR.passPrem(lv);
      const lockd = tr === 'prem' && !p.premium;
      return `<button class="pcell ${tr}${got ? ' got' : ''}${can ? ' can' : ''}${lv > l ? ' fut' : ''}" data-act="passclaim" data-t="${tr}" data-l="${lv}" ${can ? '' : 'disabled'}>${rewardShort(rw)}${got ? '<i class="ok">✓</i>' : lockd ? `<i class="lk">${FR.icon('schloss')}</i>` : ''}</button>`;
    };
    const rows = Array.from({ length: FR.PASS_LEVELS }, (_, i) => i + 1).map((lv) => `<div class="prow${lv === l ? ' now' : ''}${lv <= l ? ' done' : ''}"><span class="plv">${lv}</span>${cell('free', lv)}${cell('prem', lv)}</div>`).join('');
    const n = FR.passClaimable(S), cap = FR.passCap(S);
    sheet(`<div class="banner" style="background-image:url(art/bg/banner_pass.webp)"><h2>Saison-Pass</h2></div>
      <p class="small muted">Saison endet in <b data-until="${FR.seasonEnd(FR.now(S))}"></b></p>
      <div class="card" style="margin:10px 0"><div class="h-row"><b>Stufe ${l} von ${FR.PASS_LEVELS}</b><span class="small">${max ? 'Alles erreicht' : fmt(Math.floor(p.xp % FR.PASS_XP)) + ' / ' + FR.PASS_XP + ' Punkte'}</span></div>
        <div class="bar" style="margin:6px 0"><i style="width:${max ? 100 : ((p.xp % FR.PASS_XP) / FR.PASS_XP) * 100}%"></i></div>
        <p class="small muted">Heute ${fmt(Math.floor(p.dayXp))} von ${fmt(cap)} Punkten${FR.passMul(S) > 1 ? ' (Ruhmeswoche: +50 %)' : ''}. Punkte gibt es für Siege (15), Truhen (15), Arena (15), Ausbau (20), Bündnis-Boss (25), Boss des Tages (20), Champion verbessern (5) und je 2 geschmiedete Teile (1).</p></div>
      ${p.premium ? '' : `<div class="card passbuy"><div class="grow"><b>Königs-Pass</b><p class="small">Schaltet die rechte Spur frei, auch für schon erreichte Stufen: SS-Champion auf Stufe 15, SS+-Champion auf Stufe 30, zwei Legenden-Eier, Kronen, Truhen und Hämmer.</p></div><button class="btn main" data-act="buy" data-p="pass">${FR.PASS_PRICE} Reddit-Gold</button></div>`}
      <div class="phead"><span></span><b>Gratis</b><b class="gold">König</b></div>
      <div class="ptrack">${rows}</div>
      ${n ? `<button class="btn go big" style="margin-top:10px" data-act="passall">Alle abholen (${n})</button>` : ''}
      <p class="small muted" style="margin-top:8px">Nicht abgeholte Belohnungen verfallen am Ende der Saison. Danach beginnt ein neuer Pass bei Stufe 0.</p>`, { pass: true });
    updateTimers();
  }

  // ---------- Wochen-Ereignis ----------
  function eventTile() {
    const ev = FR.eventOf(S), nat = FR.NATIONS[ev.realm];
    return `<button class="tile evtile" data-act="event" style="--nc:${nat.color}"><span class="ti"><img src="art/ui/ev_${ev.mod.id}.webp" alt=""></span><b>${esc(ev.mod.name)}</b><small>Reich der Woche: ${nat.name}</small>${FR.eventClaimable(S) ? '<span class="badge">!</span>' : ''}</button>`;
  }
  function eventSheet() {
    const ev = FR.eventOf(S), nat = FR.NATIONS[ev.realm], e = FR.event(S), my = FR.HERO[S.champ].nation === ev.realm;
    const rows = FR.EVENT_TASKS.map((t) => { const pr = Math.min(t.goal, e.p[t.id] || 0), done = pr >= t.goal, got = e.c[t.id];
      return `<div class="qrow"><div><b>${esc(FR.eventTaskText(S, t))}</b><div class="bar" style="margin-top:6px"><i style="width:${(pr / t.goal) * 100}%"></i></div><span class="small muted">${fmt(pr)} / ${fmt(t.goal)} · ${esc(FR.rewardText(t.reward))}</span></div>
        <button class="btn ${done && !got ? 'main' : ''}" data-act="evclaim" data-t="${t.id}" ${done && !got ? '' : 'disabled'}>${got ? 'Erledigt' : 'Abholen'}</button></div>`; }).join('');
    sheet(`<div class="banner" style="background-image:url(art/bg/banner_${ev.realm}.webp)"><h2>Wochen-Ereignis</h2></div><p class="small muted">Neues Ereignis in <b data-until="${ev.end}"></b></p>
      <div class="evhead" style="--nc:${nat.color}">${FR.sealImg(ev.realm, 'lg')}<div><small>Reich der Woche</small><b>${nat.name}</b>
        <p class="small">Champions aus ${nat.name}: <b>${esc(bonusTxt(FR.EVENT_REALM_BONUS))}</b>. ${Math.round(FR.SET_EVENT_SHARE * 100)} % der geschmiedeten Teile gehören zum Set ${nat.name}.</p>
        <p class="small ${my ? 'hi' : 'muted'}">${my ? 'Dein Champion bekommt den Bonus.' : 'Dein Champion ist aus ' + FR.NATIONS[FR.HERO[S.champ].nation].name + ' und bekommt den Bonus nicht.'}</p></div></div>
      <div class="card evmod" style="margin:10px 0"><img src="art/ui/ev_${ev.mod.id}.webp" alt=""><div><b>${esc(ev.mod.name)}</b><p class="small">${esc(ev.mod.text)}</p></div></div>
      <div class="gap">${rows}</div>
      <div class="qrow" style="margin-top:12px;background:#ffd23f22"><div><b>Alle vier erledigt</b><p class="small muted">${esc(FR.rewardText(FR.EVENT_BONUS))}</p></div>
        <button class="btn main" data-act="evbonus" ${FR.eventBonusReady(S) ? '' : 'disabled'}>${e.bonus ? 'Erledigt' : 'Abholen'}</button></div>
      <p class="small muted" style="margin-top:10px">Jede Woche wechseln Reich und Besonderheit. In der Reddit-Version gilt das Ereignis für alle Spieler des Subreddits gleichzeitig.</p>`, { event: true });
    updateTimers();
  }

  // ---------- Boss des Tages ----------
  function dailyTile() {
    const d = FR.daily(S), day = FR.dailyOf(now()), nat = FR.NATIONS[day.boss.nation];
    const ready = d.prev && !d.prev.claimed;
    return `<button class="tile evtile" data-act="daily" style="--nc:${nat.color}"><span class="ti">${FR.icon('schwert')}</span><b>Boss des Tages</b><small>${esc(day.boss.name)} · ${d.tries} von ${FR.DAILY_TRIES} Versuchen</small>${d.tries || ready ? `<span class="badge">${ready ? '!' : d.tries}</span>` : ''}</button>`;
  }
  function dailySheet() {
    const d = FR.daily(S), day = FR.dailyOf(now()), nat = FR.NATIONS[day.boss.nation], wk = FR.NATIONS[day.weak];
    const board = FR.dailyBoard(S), me = board.find((x) => x.me);
    const my = FR.HERO[S.champ].nation === day.weak, pet = FR.activePet(S), petWeak = pet && pet.species === day.weak;
    const show = board.filter((x) => x.rank <= 10 || Math.abs(x.rank - me.rank) <= 2);
    const rows = show.map((x, i) => `${i && x.rank - show[i - 1].rank > 1 ? '<div class="lbgap">…</div>' : ''}<div class="lrow${x.me ? ' me' : ''}${x.rank <= 3 ? ' top' + x.rank : ''}"><b>${x.rank}</b><span class="n">${esc(x.name)}</span><span>${x.dmg ? fmt(x.dmg) : '–'}</span></div>`).join('');
    const p = d.prev;
    const rw = FR.dailyReward(me.rank, board.length);
    sheet(`<div class="banner" style="background-image:url(art/bg/${day.boss.nation}.webp)"><h2>Boss des Tages</h2></div>
      <p class="small muted">Neuer Boss in <b data-until="${day.end}"></b></p>
      ${p && !p.claimed ? `<div class="qrow" style="margin:10px 0;background:#ffd23f22"><div><b>Gestern: Platz ${p.rank} von ${p.of}</b><p class="small muted">${fmt(p.best)} Schaden · ${esc(FR.rewardText(p.reward))}</p></div><button class="btn main" data-act="dailyclaim">Abholen</button></div>` : ''}
      <div class="evhead" style="--nc:${nat.color}">${FR.sealImg(day.boss.nation, 'lg')}<div><small>Heute im Subreddit</small><b>${esc(day.boss.name)}</b>
        <p class="small">Schwäche des Tages: <b style="color:${wk.color}">${wk.name}</b>. Champion und Begleiter aus ${wk.name} machen +${Math.round(FR.DAILY_WEAK_BONUS * 100)} % Schaden.</p>
        <p class="small ${my || petWeak ? 'hi' : 'muted'}">${my ? 'Dein Champion nutzt die Schwäche.' : petWeak ? 'Dein Begleiter nutzt die Schwäche.' : 'Dein Team nutzt die Schwäche heute nicht.'}</p></div></div>
      <div class="card" style="margin:10px 0"><div class="h-row"><b>Dein bester Angriff</b><b>${fmt(d.best)}</b></div>
        <p class="small muted">${d.best ? `Platz ${me.rank} von ${board.length} · Belohnung morgen: ${esc(FR.rewardText(rw))}` : 'Noch kein Angriff heute.'} Es zählt dein bester von ${FR.DAILY_TRIES} Versuchen.</p>
        <button class="btn go big" style="margin-top:8px" data-act="dailyfight" ${d.tries > 0 ? '' : 'disabled'}>${d.tries > 0 ? `Angreifen (${d.tries} übrig)` : 'Morgen wieder'}</button>
        ${d.best ? '<button class="btn" style="margin-top:8px" data-act="share" data-k="daily">Ergebnis teilen</button>' : ''}</div>
      <h3 style="margin:12px 0 8px">Rangliste heute</h3><div class="list">${rows}</div>
      <p class="small muted" style="margin-top:8px">Gemeinsamer Schaden des Subreddits: <b>${fmt(board.reduce((a, x) => a + x.dmg, 0))}</b></p>
      <p class="small muted">Belohnung: Platz 1: ${FR.DAILY_REWARDS[0].kronen} Kronen und 2 Truhen, Top 3: ${FR.DAILY_REWARDS[1].kronen} Kronen und eine Truhe, Top 10: ${FR.DAILY_REWARDS[2].kronen} Kronen und eine Truhe, danach ${FR.DAILY_REWARDS[3].kronen} bis ${FR.DAILY_REWARDS[5].kronen} Kronen. Abholen am nächsten Tag.</p>`, { daily: true });
    updateTimers();
  }
  function fightDaily() {
    const d = FR.daily(S);
    if (d.tries <= 0 || battleOpen) return;
    runBattle(FR.dailyBattle(S), 'daily', (battle) => {
      const r = FR.attackDaily(S, battle);
      return { win: true, title: fmt(r.dmg) + ' Schaden', next: null, share: { k: 'daily' },
        body: `<p>${r.rec ? 'Neue Bestleistung! ' : ''}Platz ${r.rank} von ${r.of} im Subreddit.</p><p class="small muted">Noch ${d.tries} Versuch${d.tries === 1 ? '' : 'e'} heute.</p>` };
    });
  }

  // ---------- Erfolge ----------
  function achTile() {
    const n = FR.achClaimable(S), all = FR.achVisible(S), got = all.reduce((a, x) => a + FR.achLevel(S, x), 0), max = all.reduce((a, x) => a + x.goals.length, 0);
    return `<button class="tile" data-act="ach"><span class="ti">${FR.icon('krone')}</span><b>Erfolge</b><small>${got} von ${max} Stufen</small><span class="tbar"><i style="width:${(got / max) * 100}%"></i></span>${n ? `<span class="badge">${n}</span>` : ''}</button>`;
  }
  function achSheet() {
    const rows = FR.achVisible(S).map((a) => {
      const lv = FR.achLevel(S, a), reach = FR.achReached(S, a), v = a.val(S), done = lv >= a.goals.length;
      const goal = a.goals[Math.min(lv, a.goals.length - 1)], f = a.fmt || fmt;
      const can = reach > lv, kr = FR.ACH_KRONEN[Math.min(lv, FR.ACH_KRONEN.length - 1)];
      const stars = a.goals.map((_, i) => `<i class="${i < lv ? 'on' : i < reach ? 'can' : ''}"></i>`).join('');
      return `<div class="qrow ach"><div><b>${esc(a.name)}</b> <span class="astars">${stars}</span><div class="small">${done ? 'Alle Stufen geschafft' : f(goal) + ' ' + esc(a.unit)}</div>
        <div class="bar" style="margin-top:6px"><i style="width:${done ? 100 : Math.min(100, (v / goal) * 100)}%"></i></div><span class="small muted">${f(Math.min(v, done ? v : goal))}${done ? '' : ' / ' + f(goal)}</span></div>
        <div class="col">${can ? `<button class="btn main" data-act="achclaim" data-id="${a.id}">${kron(kr)}</button>` : `<button class="btn" disabled>${done ? 'Fertig' : kron(kr)}</button>`}
        ${lv ? `<button class="btn ghost small" data-act="share" data-k="ach" data-id="${a.id}">Teilen</button>` : ''}</div></div>`;
    }).join('');
    sheet(`<h2>Erfolge</h2><p class="small muted" style="margin:4px 0 10px">Dauerhafte Ziele in mehreren Stufen. Jede Stufe bringt einmal Kronen, die höheren mehr.</p><div class="gap">${rows}</div>`, { ach: true });
  }

  // ---------- Begleiter verschmelzen ----------
  function fuseBox(p) {
    const need = FR.fuseNeed(p.tier);
    if (!need) return '<p class="small muted" style="margin-top:12px">Elite ist die höchste Seltenheit und lässt sich nicht weiter verschmelzen.</p>';
    const have = FR.fuseMates(S, p.id).length + 1, next = FR.TIERS[FR.tierIdx(p.tier) + 1].id;
    return `<div class="card fusebox" style="margin-top:14px;--tc:${tierColor(next)}"><b>Verschmelzen</b>
      <p class="small">${need} gleiche Tiere (${esc(FR.PETS[p.species].name)}, ${tierName(p.tier)}) werden zu einem <b style="color:${tierColor(next)}">${tierName(next)}</b>. Du hast ${have} von ${need}.</p>
      <button class="btn ${FR.canFuse(S, p.id) ? 'main' : ''}" data-act="fuse" data-id="${p.id}" ${FR.canFuse(S, p.id) ? '' : 'disabled'}>${need} verschmelzen</button>
      <p class="small muted" style="margin-top:4px">Ist dein aktiver Begleiter dabei, wird das neue Tier dein Begleiter.</p></div>`;
  }
  function anvilSheet() {
    const L = S.anvil.lvl, o = FR.anvilOdds(L), max = L >= FR.BAL.anvilMax, on = max ? null : FR.anvilOdds(L + 1);
    const up = S.anvil.until > now();
    const pct = (x) => (x >= 10 ? x.toFixed(1) : x >= 1 ? x.toFixed(2) : x.toFixed(2)).replace('.', ',') + ' %';
    const rows = FR.TIERS.map((t) => `<tr style="--tc:${t.color}"><td><span class="dot"></span>${t.name}</td><td>${pct(o[t.id])}</td>${on ? `<td class="${on[t.id] > o[t.id] + 0.004 ? 'hi' : on[t.id] < o[t.id] - 0.004 ? 'lo' : ''}">${pct(on[t.id])}</td>` : ''}</tr>`).join('');
    sheet(`<div class="anvilsheet"><img src="art/ui/amboss.webp" alt="" class="anv">
      <h2>Amboss Stufe ${L}${up ? ' → ' + (L + 1) : ''}</h2>
      <table class="odds"><tr><th>Seltenheit</th><th>Jetzt</th>${on ? `<th>Stufe ${L + 1}</th>` : ''}</tr>${rows}</table>
      ${max ? '<p class="muted">Höchste Stufe erreicht.</p>' : up
        ? `<div class="bar" style="margin:10px 0 6px"><i data-prog="anvil" style="width:0"></i></div><p class="small">Fertig in <b data-until="${S.anvil.until}"></b></p><button class="btn main" data-act="anvilspeed"><span data-speed="anvil"></span></button>`
        : `<p class="small muted" style="margin:8px 0">${FR.icon('uhr')} ${fmtTime(FR.anvilTime(L))}</p><button class="btn go big" data-act="anvilup" ${FR.canUpgradeAnvil(S) ? '' : 'disabled'}>Verbessern ${gold(FR.anvilCost(L))}</button>`}
      <div class="autostop"><b>Auto-Schmieden hält an ab</b><div class="row wrap">${STOP_OPTS.map(([t, l]) => `<button class="chip${(S.autoStop || 'SS') === t ? ' on' : ''}" data-act="autostop" data-t="${t}" style="${t !== 'nie' ? '--tc:' + tierColor(t) : ''}">${l}</button>`).join('')}</div>
        <p class="small muted">Bessere Teile legt Auto-Schmieden selbst an, schwächere verkauft es. Ab dieser Seltenheit hält es an, damit du den Fund siehst.</p></div>
      <p class="note" style="margin-top:10px">Jeder Hammerschlag schmiedet einen zufälligen Gegenstand. Die Stufe des Ambosses bestimmt, wie selten er ist. Die Gegenstandsstufe hängt von deiner Kampagne ab.</p></div>`, { anvil: true });
  }

  function petSheet(id) {
    const p = S.pets.find((x) => x.id === id);
    if (!p) return;
    const def = FR.PETS[p.species], h = FR.HERO[S.champ], on = S.pet === id, ti = FR.tierIdx(p.tier);
    const rel = Math.round(FR.stageReward(S.stage).gold * 0.5 * (ti + 1));
    sheet(`<div class="center" style="--tc:${tierColor(p.tier)}">${FR.petImg(p.species, p.tier, 'huge')}
      <h2>${esc(def.name)}</h2><p style="color:${tierColor(p.tier)}"><b>${tierName(p.tier)}</b> · ${FR.NATIONS[p.species].name} · ${FR.ROLES[def.role].name}</p>
      <p style="margin-top:8px">Kämpft mit <b>${Math.round(FR.PET_SHARE[ti] * 100)} %</b> der Werte deines Champions.</p>
      <p>Bonus für den Champion: <b>${bonusTxt(FR.petBonus(p, h.nation))}</b>${p.species === h.nation ? ' (gleiches Reich: ×1,5)' : ''}</p>
      <p class="petab">Fähigkeit: <b>${esc(FR.ABILITIES['pet_' + p.species].name)}</b> – ${esc(FR.abilityText('pet_' + p.species, p.tier))}${ti < 6 ? `<br><small class="muted">Nächste Seltenheit: ${esc(FR.abilityText('pet_' + p.species, FR.TIERS[ti + 1].id))}</small>` : ''}</p>
      <div class="row" style="justify-content:center;margin-top:14px;gap:10px">${on ? '<b style="color:var(--gold)">Aktiver Begleiter</b>' : `<button class="btn go" data-act="setpet" data-id="${id}">Als Begleiter</button><button class="btn" data-act="releasepet" data-id="${id}">Freilassen ${gold(rel)}</button>`}</div>
      ${ti >= 4 ? `<button class="btn ghost" style="margin-top:10px" data-act="share" data-k="pet" data-s="${p.species}" data-t="${p.tier}">Teilen</button>` : ''}
      ${fuseBox(p)}</div>`);
  }
  // Kurzes Aufleuchten am Champion, wenn ein Teil angelegt wird
  function gearFlash(it) {
    setTimeout(() => {
      const c = $('.champ');
      if (!c) return;
      c.style.setProperty('--fc', tierColor(it.tier));
      c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash');
      const s = $(`.gslot[data-s="${it.slot}"]`);
      if (s) s.classList.add('pop');
      FR.sfx && FR.sfx.play(FR.tierIdx(it.tier) >= 3 ? 'reveal' : 'click', Math.max(0, FR.tierIdx(it.tier) - 2));
    }, 30);
  }

  // ---------- Held: Champion, Reich, Sammlung, Begleiter ----------
  const STAT_NAME = { hp: 'Leben', atk: 'Angriff', spd: 'Tempo', crit: 'Krit', dodge: 'Ausweichen', ls: 'Lebensraub', dr: 'Rüstung' };
  const bonusTxt = (b) => Object.entries(b).map(([k, v]) => '+' + (v * 100).toFixed(v < 0.1 ? 1 : 0).replace('.', ',') + ' % ' + STAT_NAME[k]).join(', ');
  function petSection() {
    if (!FR.isUnlocked(S, 'stall')) {
      const u = FR.UNLOCKS.find((x) => x.id === 'stall');
      return `<section class="card sec teaser"><div class="row"><img src="art/ui/ei.webp" alt="" style="width:54px"><div class="grow"><h3>Begleiter</h3><p class="small muted">Der Stall öffnet nach Stufe ${u.stage}. Dann brütest du Eier aus und wählst ein Tier, das an deiner Seite kämpft.</p></div></div></section>`;
    }
    const act = FR.activePet(S), h = FR.HERO[S.champ];
    const eggs = S.eggs.map((e, i) => `<button class="egg" data-act="eggsheet" data-i="${i}" style="--tc:${tierColor(e.tier)}"><img src="art/ui/ei.webp" alt=""><small>${tierName(e.tier)}</small><small class="sp">${esc(FR.PETS[e.species].name)}</small></button>`).join('');
    const pets = S.pets.slice().sort((a, b) => FR.tierIdx(b.tier) - FR.tierIdx(a.tier)).map((p) => `<button class="petbtn${p.id === S.pet ? ' on' : ''}" data-act="pet" data-id="${p.id}" style="--tc:${tierColor(p.tier)}">${FR.petImg(p.species, p.tier)}<b>${esc(FR.PETS[p.species].name)}</b><small>${tierName(p.tier)}</small>${FR.canFuse(S, p.id) ? '<span class="fusemark">Verschmelzen</span>' : ''}</button>`).join('');
    return `<section class="card sec">
      <div class="h-row"><h2>Begleiter</h2><span class="small muted">Stall Stufe ${S.buildings.stall.lvl}</span></div>
      ${act ? `<div class="petact" style="--tc:${tierColor(act.tier)}">${FR.petImg(act.species, act.tier, 'big')}<div><b>${esc(FR.PETS[act.species].name)}</b> <span class="small" style="color:${tierColor(act.tier)}">${tierName(act.tier)}</span>
        <p class="small">Kämpft mit ${Math.round(FR.PET_SHARE[FR.tierIdx(act.tier)] * 100)} % deiner Werte · Bonus ${bonusTxt(FR.petBonus(act, h.nation))}${act.species === h.nation ? ' (Reich passt: ×1,5)' : ''}</p></div></div>` : '<p class="small muted">Noch kein Begleiter. Brüte ein Ei aus.</p>'}
      ${S.hatch ? `<div class="hatch" style="--tc:${tierColor(S.hatch.tier)}"><img src="art/ui/ei.webp" alt="" class="wob"><div class="grow"><b>Brütet: ${tierName(S.hatch.tier)}-Ei</b><div class="bar" style="margin:6px 0"><i data-prog="hatch" style="width:0"></i></div><span class="small">Schlüpft in <b data-until="${S.hatch.until}"></b></span></div><button class="btn main" data-act="hatchspeed"><span data-speed="hatch"></span></button></div>` : ''}
      ${S.eggs.length ? `<p class="small muted" style="margin:10px 0 6px">Eier (${S.eggs.length}) – tippe zum Ausbrüten oder Verkaufen:</p><div class="eggs">${eggs}</div>
        ${S.eggs.some((e) => FR.tierIdx(e.tier) <= 1) ? `<button class="btn sm" style="margin-top:8px" data-act="sellweak">C- und B-Eier verkaufen</button>` : ''}` : '<p class="small muted" style="margin-top:8px">Eier gibt es aus Ei-Truhen im Truhen-Tab: Kampf-Eier bekommst du bei jedem Anführer und manchmal nach einem Sieg, wenn dir ein wildes Tier folgt.</p>'}
      ${FR.eggTokens(S) ? `<button class="btn go" style="margin-top:8px" data-act="tab" data-tab="truhen">${FR.eggTokens(S)} Kampf-Ei${FR.eggTokens(S) > 1 ? 'er' : ''} öffnen</button>` : ''}
      ${S.pets.length ? `<p class="small muted" style="margin:10px 0 6px">Deine Tiere – tippe, um den Begleiter zu wechseln oder gleiche Tiere zu verschmelzen:</p><div class="petlist">${pets}</div>` : ''}
    </section>${petBookSection()}`;
  }
  // Begleiter-Buch: jede Tierart in jeder Seltenheit
  function petBookSection() {
    const book = FR.petBook(S), n = Object.keys(book).length;
    const rows = FR.NATION_IDS.map((sp) => `<div class="pbrow"><span class="pbname">${esc(FR.PETS[sp].name)}</span>${FR.TIERS.map((t) => `<span class="pbcell${book[sp + ':' + t.id] ? ' on' : ''}" style="--tc:${t.color}" title="${esc(FR.PETS[sp].name)} ${t.name}">${TIER_SHORT(t.id) === 'Elite' ? 'E' : t.id}</span>`).join('')}</div>`).join('');
    return `<section class="card sec"><div class="h-row"><h3>Begleiter-Buch</h3><span class="small muted">${n} / ${FR.NATION_IDS.length * FR.TIERS.length}</span></div>
      <div class="pbook">${rows}</div>
      <p class="small" style="margin-top:8px">Jeder neue Eintrag stärkt deinen Champion dauerhaft: zurzeit <b>+${(FR.petBookBonus(S) * 100).toFixed(1).replace('.', ',')} %</b> Leben und Angriff (seltene zählen mehr). Der Eintrag bleibt, auch wenn du das Tier freilässt.</p></section>`;
  }
  function viewHeld() {
    const id = S.champ, h = FR.HERO[id], o = S.heroes[id], nat = FR.NATIONS[h.nation];
    const st = FR.heroStats(S, id), syn = FR.synergy(S, id), c = syn.counts[h.nation], actT = syn.active[h.nation];
    const pips = [2, 3, 4, 5].map((x) => `<span class="${actT && x <= actT ? 'on' : ''}">${x}</span>`).join('');
    const look = champLook();
    let list = FR.HEROES.map((x) => x.id);
    if (rosterFilter !== 'alle') list = list.filter((x) => FR.HERO[x].nation === rosterFilter);
    list.sort((a, b) => (!!S.heroes[b] - !!S.heroes[a]) || FR.tierIdx(FR.HERO[b].tier) - FR.tierIdx(FR.HERO[a].tier) || ((S.heroes[b] || {}).lvl || 0) - ((S.heroes[a] || {}).lvl || 0));
    const filters = [['alle', 'Alle']].concat(FR.NATION_IDS.map((n) => [n, FR.NATIONS[n].name])).map(([k, l]) => `<button data-act="filter" data-f="${k}" aria-pressed="${rosterFilter === k}">${k === 'alle' ? '' : FR.nationBadge(k, 'sm')}${l}</button>`).join('');
    return `
    <section class="card sec champcard" style="--tc:${tierColor(h.tier)};--nc:${nat.color}">
      <div class="cc-top"><div class="cc-art g${FR.lookFx(look)}"><span class="aura"></span><img src="art/heroes/${FR.lookId(id, look)}.webp" alt=""></div>
        <div class="cc-info"><small>Dein Champion</small><h2>${esc(h.name)}</h2><p class="muted">${esc(h.title)}</p>
          <p style="margin-top:4px">${FR.nationBadge(h.nation, 'sm')} <b style="color:${nat.color}">${nat.name}</b> · ${FR.ROLES[h.role].name}</p>
          <p class="small"><span class="tagpill" style="background:${tierColor(h.tier)}">${tierName(h.tier)}</span> Lv ${o.lvl} · ${FR.icon('stern').repeat(o.stars)}</p>
          <p class="pw" style="margin-top:6px">${fmt(FR.teamPower(S))}</p></div></div>
      <div class="stats">
        <div><span>Leben</span><b>${fmt(st.maxHp)}</b></div><div><span>Angriff</span><b>${fmt(st.atk)}</b></div>
        <div><span>Tempo</span><b>${st.spd.toFixed(2).replace('.', ',')}/s</b></div><div><span>Krit</span><b>${Math.round(st.crit * 100)} %</b></div>
        <div><span>Ausweichen</span><b>${Math.round(st.dodge * 100)} %</b></div><div><span>Rüstung</span><b>${Math.round(st.dr * 100)} %</b></div>
      </div>
      <div class="row wrap" style="margin-top:10px"><button class="btn main grow" data-act="lvl" data-id="${id}" ${FR.canLevel(S, id) ? '' : 'disabled'}>Verbessern ${gold(FR.levelCost(S, id))}</button><button class="btn" data-act="lvlmax" data-id="${id}" ${FR.canLevel(S, id) ? '' : 'disabled'}>Max</button><button class="btn" data-act="hero" data-id="${id}">Details</button></div>
      <p class="small muted" style="margin-top:6px">Heldenstufe bis ${FR.levelCap(S)}${FR.isUnlocked(S, 'festung') ? ' (Kaserne)' : ''}. Ausrüstung wirkt auf jeden Champion, du kannst jederzeit wechseln.</p>
    </section>
    <section class="card sec">
      <div class="synrow${actT ? '' : ' off'}" style="--nc:${nat.color}">${FR.nationBadge(h.nation, 'sm')}<b>${c}×</b><div><b>Reich-Bonus ${nat.name}</b> <span class="small muted">${actT ? esc(bonusTxt(nat.tiers[actT])) : 'ab 2 Helden aus ' + nat.name}</span><div class="pips">${pips}</div>
        <p class="small muted" style="margin-top:4px">Zählt alle gesammelten Helden aus dem Reich deines Champions.${actT === 5 ? ' ' + esc(nat.special) : ''}</p></div></div>
      <p class="small" style="margin-top:8px"><b>Sammlung:</b> +${(FR.collectionBonus(S) * 100).toFixed(1).replace('.', ',')} % Leben und Angriff aus ${Object.keys(S.heroes).length} Helden${FR.petBookBonus(S) ? ' und dem Begleiter-Buch' : ''} (seltene zählen mehr).</p>
    </section>
    ${petSection()}
    <section class="sec">
      <div class="h-row"><h2>Helden</h2><span class="muted">${Object.keys(S.heroes).length} / ${FR.HEROES.length}</span></div>
      <div class="filters">${filters}</div>
      <div class="hgrid">${list.map((x) => heroCard(x)).join('')}</div>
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
    const isC = S.champ === id;
    const st = FR.heroStats(S, id, S.gear), pw = FR.teamPower(S, id), cur = FR.teamPower(S);
    const cap = FR.levelCap(S), cost = FR.levelCost(S, id);
    const starNeed = FR.starCost(S, id);
    sheet(`
      <div class="hero-top">${heroCard(id, { noTeam: true, noUp: true, look: isC ? champLook() : 0 })}
        <div><h2>${esc(h.name)}</h2><p class="muted">${esc(h.title)}</p><p style="margin-top:6px"><b style="color:${nat.color}">${nat.name}</b> · ${role.name}</p><p class="small muted">Stufe ${tierName(h.tier)} · Kampfkraft als Champion ${fmt(pw)}${isC ? '' : ` <b class="${pw >= cur ? 'hi' : 'lo'}">(${pw >= cur ? '+' : '−'}${fmt(Math.abs(pw - cur))})</b>`}</p></div></div>
      <div class="stats">
        <div><span>Leben</span><b>${fmt(st.maxHp)}</b></div><div><span>Angriff</span><b>${fmt(st.atk)}</b></div>
        <div><span>Tempo</span><b>${st.spd.toFixed(2).replace('.', ',')}/s</b></div><div><span>Krit</span><b>${Math.round(st.crit * 100)} %</b></div>
        <div><span>Ausweichen</span><b>${Math.round(st.dodge * 100)} %</b></div><div><span>Rüstung</span><b>${Math.round(st.dr * 100)} %</b></div>
      </div>
      <p class="small muted">Werte mit deiner Ausrüstung${S.pet != null ? ' und deinem Begleiter' : ''}.</p>
      <p><b>${esc(ab.name)}:</b> ${esc(ab.text)}</p>
      <div style="margin-top:12px">${isC ? '<p class="center"><b style="color:var(--gold)">Das ist dein Champion</b></p>' : `<button class="btn go big" data-act="champ" data-id="${id}">Als Champion wählen</button>`}</div>
      <div class="card" style="margin-top:12px">
        <div class="h-row"><b>Heldenstufe ${o.lvl} / ${cap}</b><span class="small muted">${FR.isUnlocked(S, 'festung') ? 'Grenze: Kaserne' : 'Grenze steigt mit der Festung'}</span></div>
        <div class="row wrap">
          <button class="btn main grow" data-act="lvl" data-id="${id}" ${FR.canLevel(S, id) ? '' : 'disabled'}>Verbessern ${gold(cost)}</button>
          <button class="btn" data-act="lvlmax" data-id="${id}" ${FR.canLevel(S, id) ? '' : 'disabled'}>Max</button>
        </div>
      </div>
      <div class="card" style="margin-top:10px">
        <div class="h-row"><b>Sterne ${o.stars} / 5</b><span class="small muted">${FR.icon('splitter')} ${o.shards}${o.stars < 5 ? ' / ' + starNeed : ''} Splitter</span></div>
        <button class="btn blue" data-act="star" data-id="${id}" ${o.stars < 5 && o.shards >= starNeed ? '' : 'disabled'}>Stern aufwerten (+7 % Werte)</button>
        <p class="small muted" style="margin-top:6px">Splitter gibt es, wenn du einen Helden doppelt aus einer Truhe bekommst.</p>
      </div>
    `, { hero: id });
  }

  // ---------- Festung ----------
  function effectText(b, lvl) {
    const fake = { ...S, buildings: { ...S.buildings, [b]: { ...S.buildings[b], lvl } } };
    if (b === 'mine') return fmt(FR.mineRate(fake)) + ' Gold/Std';
    if (b === 'kaserne') return 'Heldenstufe bis ' + FR.levelCap(fake);
    if (b === 'stall') return 'Brutzeit −' + Math.round((1 - 1 / (1 + 0.08 * (lvl - 1))) * 100) + ' % · bessere Eier';
    if (b === 'schatz') return FR.mineCapHours(fake) + ' Std Speicher';
  }
  function viewFestung() {
    const free = S.builders - FR.busyBuilders(S);
    const cards = Object.keys(FR.BUILDINGS).filter((b) => S.buildings[b] && (!FR.BUILDINGS[b].needs || FR.isUnlocked(S, FR.BUILDINGS[b].needs))).map((b) => {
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

  function nestCard(id) {
    const n = FR.NESTS[id], odds = FR.nestOdds(S, id);
    const bars = FR.TIERS.filter((t) => odds[t.id] >= 0.05).map((t) => `<li style="--tc:${t.color}"><span>${TIER_SHORT(t.id)}</span><i><b style="width:${Math.max(1.5, odds[t.id])}%"></b></i><em>${(Math.round(odds[t.id] * 10) / 10).toString().replace('.', ',')} %</em></li>`).join('');
    const left = FR.nestPityLeft(S, id), can = FR.canOpenNest(S, id);
    const btn = n.cur === 'frei' ? `<button class="btn go" data-act="nest" data-n="${id}" ${can ? '' : 'disabled'}>Öffnen (${FR.eggTokens(S)})</button>`
      : n.cur === 'gold' ? `<button class="btn main" data-act="nest" data-n="${id}" ${can ? '' : 'disabled'}>${gold(FR.nestPrice(S, id))}</button>`
        : `<button class="btn main" data-act="nest" data-n="${id}" ${can ? '' : 'disabled'}>${kron(n.price)}</button>`;
    const e = odds.E || 0;
    return `<div class="chest nest" style="--tc:${n.color}"><span class="gt">Elite ${(Math.round(e * 10) / 10).toString().replace('.', ',')} %</span><img class="chest-art eggart" src="art/ui/ei.webp" alt="">
      <b>${esc(n.name)}</b><p class="tagline">${esc(n.text)}</p>${btn}<ul class="tierodds">${bars}</ul>
      <p class="pity">Garantie: spätestens beim ${n.pity.n}. Ei mindestens <b style="color:${tierColor(n.pity.min)}">${TIER_SHORT(n.pity.min)}</b> · noch <b>${left}</b></p>
      <details class="odds"><summary>Alle Begleiter</summary><ul>${FR.NATION_IDS.map((sp) => `<li><span>${esc(FR.PETS[sp].name)} <span class="muted">(${FR.NATIONS[sp].name}, ${esc(FR.PETS[sp].text)})</span></span><b>je 20 %</b></li>`).join('')}</ul></details></div>`;
  }
  function viewTruhen() {
    const freeReady = FR.freeChestReady(S);
    return `
    <section class="sec">
      <div class="h-row"><h2>Truhen</h2></div>
      <div class="card hint" style="margin-bottom:12px"><span class="grow">${freeReady ? '<b>Gratis-Kampftruhe bereit!</b>' : 'Nächste Gratis-Kampftruhe in <b data-until="' + S.freeChestAt + '"></b>'}</span>
        <button class="btn go" data-act="freechest" ${freeReady ? '' : 'disabled'}>Abholen</button></div>
      <div class="chests">${Object.keys(FR.CHESTS).map(chestCard).join('')}</div>
      ${FR.isUnlocked(S, 'stall') ? `<div class="h-row" style="margin:18px 0 8px"><h2>Ei-Truhen</h2><span class="small muted">für Begleiter</span></div>
      <div class="chests">${Object.keys(FR.NESTS).map(nestCard).join('')}</div>
      <p class="note" style="margin-top:12px">Ei-Truhen funktionieren wie die Helden-Truhen: Die Chancen stehen auf dem Ei, die Garantie zählt pro Ei-Truhe. Jede der 5 Tierarten ist gleich wahrscheinlich. Das Ei kommt in den Stall (Tab Held): dort ausbrüten oder für Gold verkaufen.</p>` : ''}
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
        ${FR.HAMMER_OFFERS.map((o) => `<div class="pack"><span class="amt">${FR.icon('hammer')}${fmt(o.hammers)}</span><span class="small muted">${esc(o.name)} · Hämmer für den Amboss</span>
        <button class="btn" data-act="buyhammer" data-o="${o.id}" ${S.kronen >= o.kronen ? '' : 'disabled'}>${kron(o.kronen)}</button></div>`).join('')}
        ${FR.isUnlocked(S, 'stall') ? `<div class="pack"><span class="amt"><img src="art/ui/ei.webp" alt="" style="width:30px"> Eier</span><span class="small muted">Ei-Truhen mit Chancen und Garantie</span>
        <button class="btn" data-act="tab" data-tab="truhen">Zu den Ei-Truhen</button></div>` : ''}
      </div>
      <p class="note" style="margin-top:12px">Prototyp: Käufe sind simuliert, es wird kein echtes Geld abgebucht. In der Reddit-Version läuft die Zahlung über Reddit-Gold. Du hast bisher simuliert ${S.spentReal} Reddit-Gold ausgegeben.</p>
    </section>`;
  }

  function buySheet(pid) {
    const p = pid === 'starter' ? FR.STARTER : pid === 'pass' ? { name: 'Königs-Pass', gold: FR.PASS_PRICE, text: 'Schaltet die Königs-Spur dieser Saison frei, auch rückwirkend.' } : FR.PACKS.find((x) => x.id === pid);
    sheet(`<h2 style="font-family:system-ui;font-size:20px">Kronen kaufen</h2>
      <div class="row" style="margin:16px 0;gap:14px"><div style="width:64px;height:64px;border-radius:14px;background:#ff4500;display:grid;place-items:center">${FR.icon('krone')}</div>
      <div class="grow"><b>${esc(p.name)}</b><p class="muted">${p.text ? esc(p.text) : fmt(p.kronen) + ' Kronen'}</p></div><b>${p.gold} Gold</b></div>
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
    const c = FR.CHESTS[cid];
    revealHero(res, { name: c.name, color: c.color, art: cid, again: FR.canOpenChest(S, cid) ? cid : null });
  }

  function eggSheet(i) {
    const e = S.eggs[i];
    if (!e) return;
    const p = FR.PETS[e.species], h = FR.HERO[S.champ], fake = { species: e.species, tier: e.tier };
    sheet(`<div style="text-align:center">${FR.petImg(e.species, e.tier, 'huge')}<h2 style="color:${tierColor(e.tier)}">${tierName(e.tier)}-Ei</h2><p><b>${esc(p.name)}</b> · ${FR.NATIONS[e.species].name} · ${esc(p.text)}</p>
      <p class="small muted" style="margin:6px 0">Als Begleiter: kämpft mit ${Math.round(FR.PET_SHARE[FR.tierIdx(e.tier)] * 100)} % deiner Werte, Bonus ${bonusTxt(FR.petBonus(fake, h.nation))}. Brutzeit ${fmtTime(FR.hatchTime(S, e.tier))}.</p>
      ${FR.petBook(S)[e.species + ':' + e.tier] ? '' : '<p class="small" style="color:var(--gold)">Neu für dein Begleiter-Buch!</p>'}
      <div class="row" style="justify-content:center;margin-top:12px"><button class="btn go" data-act="hatch" data-i="${i}" ${S.hatch ? 'disabled' : ''}>${S.hatch ? 'Nest belegt' : 'Ausbrüten'}</button><button class="btn" data-act="sellegg" data-i="${i}">Verkaufen ${gold(FR.eggValue(S, e.tier))}</button></div></div>`);
  }
  function openNestUi(id) {
    const r = FR.openNest(S, id);
    if (!r) { toast('Nicht genug ' + (FR.NESTS[id].cur === 'gold' ? 'Gold' : FR.NESTS[id].cur === 'kronen' ? 'Kronen' : 'Kampf-Eier') + '.'); return; }
    save(); closeSheet();
    const old = $('#summon'); if (old) old.remove();
    const e = r.egg, n = FR.NESTS[id], hc = tierColor(e.tier), lvl = Math.max(0, FR.tierIdx(e.tier) - 2);
    const ov = document.createElement('div');
    ov.id = 'summon'; ov.className = 'summon lv' + lvl; ov.style.setProperty('--c', hc);
    ov.innerHTML = `<div class="sm-stage"><div class="sm-pillar"></div><div class="sm-chest"><img class="chest-art eggart wob" src="art/ui/ei.webp" alt=""></div></div><div class="sm-flash"></div><p class="sm-hint">${esc(n.name)}</p>`;
    app.appendChild(ov);
    FR.sfx && FR.sfx.play('charge');
    let shown = false;
    const show = () => {
      if (shown || !ov.isConnected) return; shown = true;
      ov.classList.add('burst', 'shown'); FR.sfx && FR.sfx.play('reveal', lvl);
      ov.innerHTML = `${lvl ? '<div class="rays"></div>' : ''}<div class="sm-card"><p class="sm-kind">${esc(n.name)}</p><div class="sm-tier" style="color:${hc}">${esc(tierName(e.tier))}</div>
        <div style="display:grid;place-items:center;margin:8px 0">${FR.petImg(e.species, e.tier, 'huge')}</div>
        <h2>${esc(FR.PETS[e.species].name)}</h2><p class="muted">${FR.NATIONS[e.species].name} · ${esc(FR.PETS[e.species].text)}</p>
        ${r.isNew ? '<p class="sm-new">Neu fürs Begleiter-Buch!</p>' : ''}${r.pity ? '<p class="small" style="color:var(--gold)">Garantie eingelöst</p>' : ''}
        <p class="small muted">Das Ei liegt jetzt im Stall (Tab Held).</p>
        <div class="row" style="margin-top:14px;justify-content:center">${FR.canOpenNest(S, id) ? `<button class="btn main" data-act="nest" data-n="${id}">Noch eins</button>` : ''}<button class="btn go" data-act="tab" data-tab="held">Zum Stall</button><button class="btn" data-act="closesummon">Weiter</button></div></div>`;
    };
    const t1 = setTimeout(show, 1200);
    ov.addEventListener('click', () => { if (!shown) { clearTimeout(t1); show(); } });
  }

  // Beschwörungs-Animation für einen erhaltenen Helden (Truhe oder Login-Belohnung)
  function revealHero(res, o) {
    const old = $('#summon');
    if (old) old.remove();
    const c = { name: o.name }, color = o.color, cid = o.again;
    const h = FR.HERO[res.heroId];
    const hc = tierColor(h.tier);
    const lvl = Math.max(0, FR.tierIdx(h.tier) - 2); // ab S steigt die Pracht
    const again = !!cid;
    const ov = document.createElement('div');
    ov.id = 'summon';
    ov.className = 'summon lv' + lvl;
    ov.style.setProperty('--c', hc);
    const shards = Array.from({ length: 14 }, (_, i) => `<i style="--a:${(i * 360) / 14 + Math.random() * 12}deg;--r:${110 + Math.random() * 90}px;--d:${(Math.random() * 0.15).toFixed(2)}s"></i>`).join('');
    ov.innerHTML = `<div class="sm-stage"><div class="sm-pillar"></div><div class="sm-chest">${FR.chestImg(o.art, color)}</div><div class="sm-shards">${shards}</div></div><div class="sm-flash"></div><p class="sm-hint">${esc(c.name)}</p>`;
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
        ${res.stronger ? '<p class="small" style="color:var(--gold)">Stärker als dein Champion!</p>' : ''}
        <div class="row" style="margin-top:14px;justify-content:center">${res.stronger ? `<button class="btn go" data-act="champ" data-id="${res.heroId}">Als Champion</button>` : ''}${again ? `<button class="btn main" data-act="open" data-c="${cid}">Noch eine</button>` : ''}${FR.tierIdx(h.tier) >= 4 ? `<button class="btn" data-act="share" data-k="hero" data-hero-id="${res.heroId}">Teilen</button>` : ''}<button class="btn" data-act="closesummon">Weiter</button></div></div>`;
    }
    ov.addEventListener('click', () => { if (!ov.classList.contains('burst')) { clearTimeout(t1); burst(); } });
  }

  // ---------- Bündnis ----------
  // ---------- Gemeinschaft ----------
  let commSub = 'ziel';
  const COMM_TABS = [['ziel', 'Ziel'], ['freunde', 'Freunde'], ['neues', 'Neues'], ['buendnis', 'Bündnis']];
  const ago = (t) => { const m = Math.max(0, Math.round((now() - t) / 60000)); return m < 1 ? 'gerade' : m < 60 ? 'vor ' + m + ' Min' : 'vor ' + Math.round(m / 60) + ' Std'; };
  function viewGemeinschaft() {
    const c = FR.comm(S);
    const chips = `<div class="lbtabs sec">${COMM_TABS.map(([id, l]) => `<button class="chip${commSub === id ? ' on' : ''}" data-act="csub" data-s="${id}">${l}${id === 'freunde' && c.friends.some((f) => f.giftIn) ? ' •' : ''}</button>`).join('')}</div>`;
    let body = '';
    if (commSub === 'ziel') {
      const g = FR.commGoal(S), tot = FR.commTotal(S), pct = Math.min(100, (tot / FR.COMM_TARGET) * 100), okMin = c.pts >= FR.COMM_MIN;
      const miles = FR.COMM_MILES.map((m, i) => { const got = c.claimed.includes(i), ready = !got && okMin && pct >= m.pct;
        return `<button class="${got ? 'got' : ready ? 'ready' : ''}" data-act="cmile" data-i="${i}" ${ready ? '' : 'disabled'}>${FR.chestImg(ready ? 'gSS' : 'kampf')}${m.pct} %<span class="small">${esc(m.text)}</span></button>`; }).join('');
      body = `<section class="bosscard sec"><div class="h-row"><h2>${esc(g.name)}</h2><span class="small muted">Endet in <b data-until="${FR.weekEnd(now())}"></b></span></div>
        <p class="muted" style="margin:4px 0 10px">${esc(g.text)} Das ganze Subreddit kämpft gemeinsam. Jeder bekommt die Belohnungen, die die Gemeinschaft erreicht.</p>
        <div class="h-row" style="margin:8px 0 4px"><b>${fmt(tot)} / ${fmt(FR.COMM_TARGET)}</b><b>${pct.toFixed(1).replace('.', ',')} %</b></div>
        <div class="bar hp"><i style="width:${pct}%"></i></div>
        <p class="small" style="margin-top:8px">Dein Beitrag diese Woche: <b>${fmt(c.pts)}</b> Punkte ${okMin ? '' : `<span class="muted">(ab ${FR.COMM_MIN} kannst du Belohnungen abholen)</span>`}</p>
        <div class="miles">${miles}</div>
        <p class="small muted" style="margin-top:8px">Punkte: Sieg 10, Bündnis-Boss 10, Arena 10, Truhe 5, Bauen 5, Hammerschlag 1, Heldenstufe 1.</p></section>`;
    } else if (commSub === 'freunde') {
      const sug = FR.friendSuggestions(S), giftsIn = c.friends.filter((f) => f.giftIn).length, canInv = S.alliance && FR.allyCan(S, 'accept');
      const fr = c.friends.map((f) => `<div class="frow">${mini(f.champ, true)}<div class="grow"><b>${esc(f.name)}</b><span class="small muted">${esc(FR.HERO[f.champ].name)} · ${FR.tier(FR.HERO[f.champ].tier).name}</span></div>
        ${f.giftIn ? `<button class="btn go sm" data-act="gtake" data-n="${esc(f.name)}" ${c.giftsGot < FR.GIFT_GOT_MAX ? '' : 'disabled'}>${FR.icon('hammer')}+${FR.GIFT_HAMMERS}</button>` : ''}
        <button class="btn sm" data-act="gsend" data-n="${esc(f.name)}" ${f.sent ? 'disabled' : ''}>${f.sent ? 'Gesendet' : 'Schenken'}</button>
        <button class="btn blue sm" data-act="borrow" data-n="${esc(f.name)}" ${c.borrowDay === S.day ? 'disabled' : ''}>Leihen</button>
        ${canInv && !S.alliance.roster.some((m) => m.name === f.name) ? `<button class="btn sm" data-act="invite" data-n="${esc(f.name)}">Einladen</button>` : ''}</div>`).join('');
      body = `<section class="card sec"><div class="h-row"><h3>Freunde ${c.friends.length}/${FR.FRIEND_MAX}</h3><span class="small muted">Geschenke heute ${c.giftsGot}/${FR.GIFT_GOT_MAX}</span></div>
        <div class="row wrap" style="margin:8px 0"><button class="btn main" data-act="gsendall" ${c.friends.some((f) => !f.sent) ? '' : 'disabled'}>Allen schenken</button><button class="btn go" data-act="gtakeall" ${giftsIn && c.giftsGot < FR.GIFT_GOT_MAX ? '' : 'disabled'}>Alle abholen (${giftsIn})</button></div>
        ${c.borrow ? `<p class="small" style="color:var(--gold)">${esc(c.borrow.name)} leiht dir ${esc(FR.HERO[c.borrow.champ].name)}: kämpft im nächsten Kampagnenkampf mit.</p>` : ''}
        <div class="gap">${fr || '<p class="muted small">Noch keine Freunde. Füge unten jemanden hinzu.</p>'}</div>
        <p class="small muted" style="margin-top:8px">Schenken kostet nichts: Jeder Freund bekommt ${FR.GIFT_HAMMERS} Hämmer, und oft schenken sie zurück. Einmal am Tag kannst du dir einen Champion eines Freundes für einen Kampf leihen.</p></section>
        <section class="card sec"><h3 style="margin-bottom:8px">Vorschläge</h3><div class="gap">${sug.map((x) => `<div class="frow">${mini(x.champ, true)}<div class="grow"><b>${esc(x.name)}</b><span class="small muted">${esc(FR.HERO[x.champ].name)}</span></div><button class="btn go sm" data-act="addfriend" data-n="${esc(x.name)}" ${c.friends.length < FR.FRIEND_MAX ? '' : 'disabled'}>Hinzufügen</button></div>`).join('')}</div></section>`;
    } else if (commSub === 'neues') {
      body = `<section class="card sec"><div class="h-row"><h3>Aus dem Subreddit</h3><button class="btn main sm" data-act="share" data-k="progress">Fortschritt teilen</button></div>
        <div class="gap" style="margin-top:8px">${FR.feed(S).map((p) => `<div class="post${p.mine ? ' me' : ''}"><div class="h-row"><b>u/${esc(p.who === 'Du' ? 'du' : p.who)}</b><span class="small muted">${ago(p.at)}</span></div><p>${esc(p.text)}</p>
          <button class="like${c.liked.includes(p.id) ? ' on' : ''}" data-act="like" data-id="${esc(p.id)}">${FR.icon('herz')} ${FR.likesOf(S, p)}</button></div>`).join('')}</div>
        <p class="small muted" style="margin-top:8px">Geteilte Erfolge erscheinen in der Reddit-Version als Kommentar unter dem Spiel-Post.</p></section>`;
    } else {
      body = FR.isUnlocked(S, 'buendnis') ? viewBuendnis() : `<section class="card sec lockcard"><h3>${FR.icon('schloss')} Bündnisse ab Stufe ${FR.UNLOCKS.find((u) => u.id === 'buendnis').stage}</h3><p class="small muted">Tritt einem Bündnis bei oder gründe dein eigenes: Wochenboss, Bauhilfe, Chat, Ränge vom Rekruten bis zum Anführer.</p></section>`;
    }
    return chips + body;
  }
  function allianceExtras(members) {
    const a = S.alliance, myR = FR.rankIdx(a.rank), canP = FR.allyCan(S, 'promote'), canK = FR.allyCan(S, 'kick'), canH = FR.allyCan(S, 'handover');
    const apps = FR.allyCan(S, 'accept') ? FR.allianceApps(S) : [];
    const byRank = members.slice().sort((x, y) => FR.rankIdx(x.rank) - FR.rankIdx(y.rank) || y.dmg - x.dmg);
    const ctl = (m) => { if (m.me || FR.rankIdx(m.rank) <= myR) return ''; const r = FR.rankIdx(m.rank), n = esc(m.name);
      return `<span class="mctl">${canP && r - 1 > myR && r - 1 >= 1 ? `<button data-act="rank" data-n="${n}" data-d="1" aria-label="Befördern">▲</button>` : ''}${canP && r + 1 < FR.ALLY_RANKS.length ? `<button data-act="rank" data-n="${n}" data-d="-1" aria-label="Zurückstufen">▼</button>` : ''}${canK ? `<button data-act="kick" data-n="${n}" aria-label="Entfernen">✕</button>` : ''}${canH ? `<button data-act="handover" data-n="${n}" aria-label="Führung übergeben">Führung</button>` : ''}</span>`; };
    const help = FR.helpRequests(S), c = FR.comm(S);
    const chat = FR.chatVisible(S).slice(-12);
    return `
    ${apps.length ? `<section class="card sec"><h3 style="margin-bottom:8px">Bewerbungen</h3><div class="gap">${apps.map((x) => `<div class="frow">${mini(x.champ, true)}<div class="grow"><b>${esc(x.name)}</b></div><button class="btn go sm" data-act="app" data-n="${esc(x.name)}" data-y="1">Annehmen</button><button class="btn sm" data-act="app" data-n="${esc(x.name)}" data-y="0">Ablehnen</button></div>`).join('')}</div></section>` : ''}
    ${help.length ? `<section class="card sec"><div class="h-row"><h3>Hilfe für andere</h3><span class="small muted">${c.helped}/${FR.HELP_MAX} heute</span></div><div class="gap" style="margin-top:8px">${help.map((h) => `<div class="frow"><div class="grow"><b>${esc(h.who)}</b><span class="small muted">${esc(h.what)} Stufe ${h.lvl}</span></div><button class="btn blue sm" data-act="helpm" data-i="${h.id}" ${c.helped < FR.HELP_MAX ? '' : 'disabled'}>Helfen ${FR.icon('hammer')}+1</button></div>`).join('')}</div></section>` : ''}
    <section class="card sec"><h3 style="margin-bottom:8px">Mitglieder und Ränge</h3><div class="list">${byRank.map((m) => `<div class="lrow mrow${m.me ? ' me' : ''}"><span class="rk rk-${m.rank}">${FR.rankName(m.rank)}</span><span class="n">${m.champ ? mini(m.champ, true) : ''}${esc(m.name)}</span><span class="small">${fmt(m.dmg)}</span>${ctl(m)}</div>`).join('')}</div>
      <p class="small muted" style="margin-top:8px">Anführer: alles, auch Führung übergeben. Offiziere (max. 3): Bewerbungen annehmen, bis Veteran befördern, Rekruten entfernen. Rekruten werden nach einem Tag Mitglied. Zahl rechts: Bossschaden diese Woche.</p>
      ${FR.allyCan(S, 'edit') ? `<div class="form" style="margin-top:8px"><input id="amotto" maxlength="60" placeholder="Neues Motto"><button class="btn sm" data-act="motto">Motto ändern</button></div>` : ''}</section>
    <section class="card sec"><h3 style="margin-bottom:8px">Bündnis-Chat</h3><div class="chat">${chat.length ? chat.map((m) => `<p><b>${esc(m.who)}</b> <span class="rk rk-${m.rank}">${FR.rankName(m.rank)}</span> ${esc(m.text)}</p>`).join('') : '<p class="muted small">Noch keine Nachrichten. Sag Hallo!</p>'}</div>
      <div class="form row" style="margin-top:8px"><input id="chatin" maxlength="140" placeholder="Nachricht an dein Bündnis"><button class="btn main sm" data-act="chat">Senden</button></div></section>`;
  }
  function viewBuendnis() {
    if (!S.alliance) {
      return `<section class="sec"><h2>Bündnis</h2><p class="muted" style="margin:6px 0 12px">Tritt einem Bündnis bei: gemeinsamer Wochenboss, Bauhilfe und +10 % Gold aus der Mine.</p>
        <div class="gap">${FR.ALLIANCES.map((a) => `<div class="card alli"><span class="crest">${esc(a.tag)}</span><div><h3>${esc(a.name)}</h3><p class="small muted">${esc(a.motto)}</p><p class="small">${a.size}/30 Mitglieder · Aktivität ${a.activity >= 1 ? 'hoch' : a.activity >= 0.8 ? 'mittel' : 'gemütlich'}</p></div>
          <button class="btn go" data-act="join" data-a="${a.id}">Beitreten</button></div>`).join('')}</div>
        <div class="card" style="margin-top:12px"><h3>Eigenes Bündnis gründen</h3><p class="small muted" style="margin:4px 0 8px">Du wirst Anführer, vergibst Ränge und nimmst Bewerbungen an. Kosten: ${kron(FR.ALLY_FOUND_COST)}</p>
          <div class="form"><input id="afname" maxlength="24" placeholder="Name (3 bis 24 Zeichen)"><input id="aftag" maxlength="4" placeholder="Kürzel (2 bis 4)"><input id="afmotto" maxlength="60" placeholder="Motto (optional)"></div>
          <button class="btn main" style="margin-top:8px" data-act="found" ${S.kronen >= FR.ALLY_FOUND_COST ? '' : 'disabled'}>Gründen</button></div>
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
    <section class="card alli sec"><span class="crest">${esc(info.tag)}</span><div><h3>${esc(info.name)}</h3><p class="small muted">${esc(info.motto)}</p><p class="small">Dein Rang: <b class="rk rk-${a.rank}">${FR.rankName(a.rank)}</b> · ${info.size}/${FR.ALLY_MAX} Mitglieder</p></div><button class="btn" data-act="leave" style="min-height:36px;padding:4px 10px">Verlassen</button></section>
    <section class="bosscard sec">
      <div class="h-row"><h2>${esc(boss.name)}</h2><span class="small muted">Endet in <b data-until="${FR.weekEnd(now())}"></b></span></div>
      <div class="bossimg"><img src="art/bosses/${boss.nation}.webp" alt="${esc(boss.name)}" onerror="this.replaceWith(Object.assign(document.createElement('span'),{innerHTML:FR.bossSvg({nation:'${boss.nation}'})}))"></div>
      <div class="h-row" style="margin:8px 0 4px"><b>${fmt(total)} / ${fmt(a.bossHp)}</b><b>${pct.toFixed(1).replace('.', ',')} %</b></div>
      <div class="bar hp"><i style="width:${pct}%"></i></div>
      <p class="small muted" style="margin-top:6px">Dein Schaden diese Woche: <b>${fmt(a.myDmg)}</b> · Angriffe heute: <b>${a.attempts} / ${FR.BAL.bossAttempts}</b></p>
      <button class="btn red big" style="margin-top:10px" data-act="boss" ${a.attempts > 0 ? '' : 'disabled'}>Boss angreifen</button>
      <div class="miles">${miles}</div>
    </section>
    <section class="card sec"><div class="h-row"><h3>Spenden</h3><span class="small muted">${a.donated} / 3 heute</span></div>
      <p class="small muted">Spende Gold an das Bündnis und erhalte ${FR.icon('krone')} 3 Kronen.</p>
      <button class="btn" style="margin-top:8px" data-act="donate" ${a.donated < 3 && S.gold >= dcost ? '' : 'disabled'}>Spenden ${gold(dcost)}</button></section>
    ${allianceExtras(members)}`;
  }

  // ---------- Arena ----------
  let arenaOpps = null;
  let lbKind = 'arena';
  const LB_KINDS = [['arena', 'Arena', (v) => v], ['stage', 'Kampagne', (v) => 'Stufe ' + v], ['power', 'Kampfkraft', (v) => fmt(v)]];
  function viewArena() {
    arenaOpps = FR.arenaOpponents(S);
    const def = S.arena.defense || FR.ArenaServer.publish(S);
    const rank = FR.arenaRank(S.arena.rating);
    const kind = LB_KINDS.find((k) => k[0] === lbKind);
    const lb = FR.ArenaServer.leaderboard(S, lbKind);
    const row = (m) => `<div class="lrow${m.me ? ' me' : ''}${m.rank <= 3 ? ' top' + m.rank : ''}"><b>${m.rank}</b><span class="n">${mini(m.champ, true)}${esc(m.name)}</span><span>${kind[2](m.v)}</span></div>`;
    const rows = lb.top.map(row).join('') + (lb.me.rank > 10 ? '<div class="lgap">…</div>' + row(lb.me) : '');
    return `
    <section class="card sec rank"><span class="medal">${rank}</span><div><h2>${S.arena.rating}</h2><p class="muted">Arena-Wertung · ${S.arena.wins} Siege</p><p class="small">${S.arena.tickets} / ${FR.BAL.arenaTickets} Kämpfe heute</p></div></section>
    <section class="card sec"><div class="h-row"><h3>Deine Verteidigung</h3><span class="small muted">Kampfkraft ${fmt(def.power)}</span></div>
      <div class="minis" style="margin:8px 0">${def.side.units.map((u) => mini(u.heroId, true)).join('')}</div>
      <p class="small muted">Andere Spieler greifen diesen Stand an, auch wenn du nicht online bist. Er wird bei jedem Arena-Kampf aktualisiert.</p>
      <button class="btn" data-act="defense" style="margin-top:8px">Jetzt aktualisieren</button></section>
    <section class="sec"><h2 style="margin-bottom:10px">Gegner</h2><div class="gap">
      ${arenaOpps.map((o, i) => `<div class="card opp"><div><div class="row"><b>${esc(o.name)}</b><span class="small muted">${o.rating}</span></div>
        <div class="minis" style="margin:6px 0">${o.ids.map((id) => mini(id, true)).join('')}</div><span class="small">Kampfkraft <b class="pw ${o.power <= FR.teamPower(S) ? 'hi' : 'lo'}" style="font-size:15px">${fmt(o.power)}</b></span></div>
        <button class="btn red" data-act="arena" data-i="${i}" ${S.arena.tickets > 0 ? '' : 'disabled'}>Angreifen</button></div>`).join('')}
    </div></section>
    <section class="card sec"><h3 style="margin-bottom:8px">Bestenliste im Subreddit</h3>
      <div class="lbtabs">${LB_KINDS.map((k) => `<button class="chip${k[0] === lbKind ? ' on' : ''}" data-act="lb" data-k="${k[0]}">${k[1]}</button>`).join('')}</div>
      <div class="list">${rows}</div>
      <button class="btn sm" style="margin-top:8px" data-act="share" data-k="rank" data-rank="${lb.me.rank}" data-board="${kind[1]}">Platz teilen</button>
      <p class="small muted" style="margin-top:8px">Platz ${lb.me.rank} von ${lb.total}. Wöchentlich neu. Im Prototyp sind die anderen Spieler simuliert; in der Reddit-Version stehen hier echte Spieler des Subreddits, und du kämpfst gegen ihre gespeicherten Champions.</p></section>`;
  }

  const VIEWS = { kampf: viewKampf, held: viewHeld, festung: viewFestung, truhen: viewTruhen, gemeinschaft: viewGemeinschaft, arena: viewArena };

  // ---------- Aufgaben, Einstellungen ----------
  function questSheet() {
    const days = FR.LOGIN_REWARDS.map((k, i) => { const d = i + 1, ht = FR.LOGIN_HEROES[d];
      return `<div class="${d === S.login.streak ? 'on' : d < S.login.streak ? 'past' : ''}${ht ? ' hero' : ''}"${ht ? ` style="--c:${tierColor(ht)}"` : ''}>Tag ${d}<br>${ht ? '<b>' + esc(tierName(ht)) + '</b>' : FR.LOGIN_CHESTS.includes(d) ? FR.icon('truhe') : k}</div>`; }).join('');
    const rows = FR.activeQuests(S).map((q) => {
      const p = Math.min(q.goal, S.quests[q.id] || 0), done = p >= q.goal, got = S.questClaimed[q.id];
      return `<div class="qrow"><div><b>${esc(q.text)}</b><div class="bar" style="margin-top:6px"><i style="width:${(p / q.goal) * 100}%"></i></div><span class="small muted">${p} / ${q.goal}</span></div>
        <button class="btn ${done && !got ? 'main' : ''}" data-act="claimq" data-q="${q.id}" ${done && !got ? '' : 'disabled'}>${got ? 'Erledigt' : kron(q.kronen)}</button></div>`;
    }).join('');
    const allGot = FR.activeQuests(S).every((q) => S.questClaimed[q.id]);
    sheet(`<h2>Täglich</h2>
      <div class="card" style="margin:12px 0"><div class="h-row"><b>Login-Serie</b><span class="small muted">Tag ${S.login.streak} von ${FR.LOGIN_REWARDS.length}</span></div><div class="days">${days}</div>
      <p class="small muted" style="margin:0 0 8px">Jeden Tag Kronen. Tag 7: garantierter SS-Champion, Tag 14: garantierter SS+-Champion. Wer einen Tag auslässt, beginnt wieder bei Tag 1.</p>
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
        <div class="row wrap"><button class="btn" data-act="skip" data-h="1">Zeit +1 Std</button><button class="btn" data-act="skip" data-h="8">+8 Std</button><button class="btn" data-act="skip" data-h="24">+1 Tag</button><button class="btn" data-act="testkronen">+99.999 Kronen</button><button class="btn" data-act="testgold">+9.999 Mrd Gold</button></div></div>
      <div class="card" style="margin-top:12px"><div class="row"><span class="grow"><h3>Sprache</h3><p class="small muted">Language</p></span><div class="speed" data-notr>${[['de', 'Deutsch'], ['en', 'English']].map(([l, n]) => `<button data-act="lang" data-l="${l}" aria-pressed="${FR.lang === l}">${n}</button>`).join('')}</div></div></div>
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
    else if (sheetCtx.anvil) anvilSheet();
    else if (sheetCtx.pass) passSheet();
    else if (sheetCtx.event) eventSheet();
    else if (sheetCtx.daily) dailySheet();
    else if (sheetCtx.ach) achSheet();
  }

  // ---------- Kampfansicht ----------
  const BG_OF_CHAPTER = (n) => FR.NATION_IDS[Math.floor((n - 1) / 10) % 5];
  function runBattle(battle, kind, onEnd) {
    battleOpen = true;
    closeSheet();
    const el = document.createElement('div');
    el.id = 'battle';
    const boss = kind === 'boss' ? FR.bossOf(S) : kind === 'daily' ? FR.dailyOf(now()).boss : null;
    const bgN = boss ? boss.nation : kind === 'arena' ? FR.NATION_IDS[S.arena.wins % 5] : BG_OF_CHAPTER(S.stage);
    const sub = kind === 'stage' ? `Kapitel ${Math.floor((S.stage - 1) / 10) + 1} · ${FR.chapterName(S.stage)}` : kind === 'boss' ? 'Bündnis-Boss' : kind === 'daily' ? 'Boss des Tages' : 'Arena';
    const title = kind === 'stage' ? `Stufe ${S.stage}${FR.isBossStage(S.stage) ? ' · Anführer' : ''}` : boss ? boss.name : 'Arena-Kampf';
    const mine = battle.sides[0];
    el.innerHTML = `
      <div class="bhead">
        <div class="btitle"><small>${esc(sub)}</small><b>${esc(title)}</b></div>
        <button class="snd" id="bsnd" aria-label="Ton an oder aus">${FR.icon(FR.sfx && FR.sfx.muted ? 'stumm' : 'ton')}</button>
        <span class="timer" id="btime">${battle.bossMode ? battle.maxTime + ' s' : '0:00'}</span>
      </div>
      <div class="arena">
        <div class="world" style="background-image:url(art/bg/${bgN}.webp)"></div>
        <div class="units"></div><div class="fx"></div>
        ${kind === 'boss' || kind === 'daily' ? '<div class="bossdmg"><small>Schaden</small><b id="bdmg">0</b></div>' : ''}
      </div>
      <div class="bfoot">
        <div class="pts">${mine.map((u) => `<div class="pt" data-k="${u.key}" style="--tc:${tierColor(u.tier)}"><span class="face">${faceOf(u)}</span><i class="hp"><b></b></i><i class="en"><b></b></i></div>`).join('')}</div>
        <div class="bctl"><div class="speed">${[1, 2, 4].map((x) => `<button data-sp="${x}" aria-pressed="${x === battleSpeed}">${x}×</button>`).join('')}</div>
        ${kind === 'stage' ? `<button class="btn ghost bauto${autoFight ? ' on' : ''}" id="bauto" aria-pressed="${autoFight}">Auto ${autoFight ? 'an' : 'aus'}</button>` : ''}
        <button class="btn ghost" id="bskip">Überspringen</button></div>
      </div>`;
    app.appendChild(el);
    const view = FR.battleStage($('.arena', el), battle);
    const pts = {};
    mine.forEach((u) => (pts[u.key] = el.querySelector(`.pt[data-k="${u.key}"]`)));
    let speed = battleSpeed, last = 0, acc = 0, finished = false, raf = 0, started = false;
    if (speed !== 1) view.setSpeed(speed);
    const ab = $('#bauto', el);
    if (ab) ab.addEventListener('click', () => { autoFight = !autoFight; ab.classList.toggle('on', autoFight); ab.setAttribute('aria-pressed', autoFight); ab.textContent = 'Auto ' + (autoFight ? 'an' : 'aus'); });
    el.querySelectorAll('[data-sp]').forEach((b) => b.addEventListener('click', () => {
      speed = +b.dataset.sp;
      battleSpeed = speed;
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
      const tm = $('#btime', el);
      if (battle.bossMode) {
        const left = Math.max(0, Math.ceil(battle.maxTime - battle.time - 0.001));
        tm.textContent = left + ' s';
        tm.classList.toggle('low', left <= 10);
      } else {
        const s = Math.floor(battle.time), r = battle.rage();
        tm.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + (r > 1 ? ' · Raserei ×' + r.toFixed(1).replace('.', ',') : '');
        tm.classList.toggle('low', r > 1);
      }
      const bd = $('#bdmg', el);
      if (bd) bd.textContent = fmt(battle.damageDealt[0]);
    }
    function frame(t) {
      const dt = Math.min(0.25, (t - (last || t)) / 1000);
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
      const mh = mvp.isPet ? { name: mvp.name, tier: mvp.tier } : FR.HERO[mvp.heroId];
      const mimg = mvp.isPet ? `art/sprites/${mvp.heroId}.webp` : `art/heroes/${FR.lookId(mvp.heroId, mvp.look)}.webp`;
      box.innerHTML = `${win ? '<div class="rays"></div>' : ''}<div class="rbox">
        <div class="rtitle">${res.title}</div>
        <div class="mvp" style="--tc:${tierColor(mh.tier)}"><img src="${mimg}" alt=""><div><small>Bester Kämpfer</small><b>${esc(mh.name)}</b><span>${fmt(mst.dmg)} Schaden${mst.heal ? ' · ' + fmt(mst.heal) + ' Heilung' : ''}</span></div></div>
        <div class="dbars">${mine.map((u, i) => `<div class="db${u.alive ? '' : ' down'}" style="--d:${0.25 + i * 0.08}s"><span class="face" style="border-color:${tierColor(u.tier)}">${faceOf(u)}</span><i><b style="--w:${((score(u) / top) * 100).toFixed(1)}%"></b></i><em>${fmt(score(u))}</em></div>`).join('')}</div>
        <div class="rbody">${res.body}</div>
        <div class="row" style="justify-content:center;margin-top:16px">${res.next ? `<button class="btn main" id="bnext">${res.next}</button>` : ''}${res.share ? '<button class="btn" id="bshare">Teilen</button>' : ''}<button class="btn" id="bclose">Zurück</button></div></div>`;
      el.appendChild(box);
      box.querySelectorAll('.loot > *').forEach((n, i) => (n.style.animationDelay = 0.7 + i * 0.18 + 's'));
      FR.sfx && FR.sfx.play(win ? 'win' : 'lose');
      const close = () => { el.remove(); battleOpen = false; render(); };
      $('#bclose', box).addEventListener('click', close);
      const bs = $('#bshare', box);
      if (bs) bs.addEventListener('click', () => { doShare(res.share.k, res.share); bs.disabled = true; bs.textContent = 'Geteilt'; });
      const nx = $('#bnext', box);
      if (nx) nx.addEventListener('click', () => { clearTimeout(autoT); el.remove(); battleOpen = false; res.onNext(); });
      // Auto-Kampf: nach einem Sieg kurz das Ergebnis zeigen, dann die nächste Stufe
      let autoT = 0;
      if (kind === 'stage' && autoFight) {
        if (win && res.auto) {
          const p = document.createElement('p');
          p.className = 'autonext';
          p.innerHTML = 'Auto-Kampf: nächste Stufe gleich … <button class="btn ghost" id="bstop">Stopp</button>';
          $('.rbox', box).appendChild(p);
          $('#bstop', p).addEventListener('click', () => { autoFight = false; clearTimeout(autoT); p.textContent = 'Auto-Kampf gestoppt.'; });
          autoT = setTimeout(() => { if (!autoFight || !el.isConnected) return; el.remove(); battleOpen = false; render(); fightStage(); }, 1700);
        } else {
          autoFight = false;
          const p = document.createElement('p');
          p.className = 'autonext';
          p.textContent = win ? 'Auto-Kampf angehalten: Neues freigeschaltet.' : 'Auto-Kampf angehalten.';
          $('.rbox', box).appendChild(p);
        }
      }
      $('#bclose', box).addEventListener('click', () => clearTimeout(autoT));
    }
    draw();
    view.intro(() => { if (!finished) { started = true; raf = requestAnimationFrame(frame); } });
  }

  // Neu freigeschaltete Bereiche nach einem Sieg
  function unlockBox(before) {
    const fresh = FR.UNLOCKS.filter((u) => !before.includes(u.id) && FR.isUnlocked(S, u.id));
    return fresh.map((u) => `<div class="unlock"><span class="ui">${FR.icon(u.icon || (TABS.find((t) => t[0] === u.id) || [0, 0, 'stern'])[2])}</span><div><small>Neu freigeschaltet</small><b>${esc(u.name)}</b><p>${esc(u.text)}</p></div></div>`).join('');
  }
  const unlockedIds = () => FR.UNLOCKS.filter((u) => FR.isUnlocked(S, u.id)).map((u) => u.id);

  function fightStage() {
    if (battleOpen) return;
    const b = FR.fightStage(S);
    const before = unlockedIds();
    runBattle(b, 'stage', (battle) => {
      const r = FR.resolveStage(S, battle);
      const ub = r.win ? unlockBox(before) : '';
      lastLoss = !r.win;
      if (r.win) {
        const rw = r.reward;
        const nu = FR.UNLOCKS.find((u) => !before.includes(u.id) && FR.isUnlocked(S, u.id));
        return { win: true, auto: !nu, share: r.stage % 10 === 0 ? { k: 'stage', stage: r.stage } : null, title: 'Sieg', next: nu ? 'Zu: ' + nu.name : 'Nächste Stufe', onNext: nu ? () => goUnlock(nu.id) : fightStage,
          body: `<p class="muted">Stufe ${r.stage} geschafft</p><div class="loot">${gold(rw.gold)}<span class="price">${FR.icon('hammer')}+${rw.hammers}</span>${rw.kronen ? kron(rw.kronen) : ''}${rw.eggs ? '<span class="price">' + FR.icon('ei') + '+' + rw.eggs + '</span>' : ''}${rw.chests ? '<span class="price">' + FR.icon('truhe') + '+' + rw.chests + '</span>' : ''}${r.wildEgg ? '<span class="price">' + FR.icon('ei') + '+1</span>' : ''}</div>${r.wildEgg ? '<p class="small" style="color:var(--gold);margin-top:6px">Ein wildes Tier folgt dir: +1 Kampf-Ei</p>' : ''}${ub}` };
      }
      const tips = FR.advice(S).slice(0, 3).map((t) => `<li>${esc(t)}</li>`).join('');
      return { win: false, title: 'Niederlage', body: `<p class="muted">Die Gegner waren zu stark. Das kannst du jetzt tun:</p><ul class="tips">${tips}</ul>`,
        next: 'Zum Helden', onNext: () => { tab = 'held'; render(); } };
    });
  }
  // Nach einer Freischaltung zum neuen Bereich: eigener Reiter oder das passende Fenster
  function goUnlock(id) {
    const open = { pass: passSheet, ereignis: eventSheet, tagesboss: dailySheet }[id];
    tab = VIEWS[id] ? id : id === 'stall' ? 'held' : 'kampf';
    render();
    if (open) open();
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
    FR.ArenaServer.publish(S);
    const b = new FR.Battle(FR.buildSide(S), FR.snapshotSide(opp.snap), { seed: now() });
    runBattle(b, 'arena', (battle) => {
      const win = battle.winner === 0;
      const r = FR.arenaResult(S, opp, win);
      return { win, title: win ? 'Sieg' : 'Niederlage', body: `<p>Wertung ${r.gain > 0 ? '+' : ''}${r.gain} → ${S.arena.rating}</p>${win ? '<p class="muted small">+4 Kronen und Gold</p>' : ''}` };
    });
  }

  function doShare(kind, d) {
    const text = FR.share(S, kind, d);
    try { navigator.clipboard && navigator.clipboard.writeText(FR.tr ? FR.tr(text) : text).catch(() => {}); } catch (e) { /* ohne Zwischenablage geht es auch */ }
    save();
    toast('Geteilt: „<span>' + esc(text) + '</span>“');
  }

  // ---------- Aktionen ----------
  const ACTIONS = {
    tab: (d) => { tab = d.tab; closeSheet(); const so = $('#summon'); if (so) so.remove(); main.scrollTop = 0; render(); },
    fight: fightStage,
    collect: () => { const g = FR.collectMine(S); if (g > 0) toast('+' + fmt(g) + ' Gold'); },
    hero: (d) => heroSheet(d.id),
    lvl: (d) => { if (FR.levelUp(S, d.id)) refreshSheet(); },
    lvlmax: (d) => { let n = 0; while (FR.levelUp(S, d.id)) n++; if (n) toast(FR.HERO[d.id].name + ' +' + n + ' Stufen'); refreshSheet(); },
    star: (d) => { if (FR.starUp(S, d.id)) { toast('Neuer Stern für ' + FR.HERO[d.id].name + '!'); refreshSheet(); } },
    champ: (d) => { if (FR.setChamp(S, d.id)) { toast(FR.HERO[d.id].name + ' ist jetzt dein Champion!'); const o = $('#summon'); if (o) o.remove(); closeSheet(); } },
    forge: () => { stopAutoForge(); doForge(); },
    forgeauto: () => { if (autoForge) stopAutoForge(); else startAutoForge(); },
    autostop: (d) => { S.autoStop = d.t; refreshSheet(); },
    autofight: () => { autoFight = !autoFight; toast(autoFight ? 'Auto-Kampf an: Nach jedem Sieg geht es weiter, bis du verlierst.' : 'Auto-Kampf aus'); if (autoFight) setTimeout(fightStage, 250); },
    equip: () => { const it = S.pending; const r = FR.equipPending(S); if (r) { closeSheet(); toast(esc(FR.itemName(it)) + ' angelegt' + (r.gold ? ' · +' + fmt(r.gold) + ' Gold' : '')); gearFlash(it); } },
    sell: () => { const g = FR.sellPending(S); closeSheet(); if (g) toast('+' + fmt(g) + ' Gold'); },
    slot: (d) => slotSheet(d.s),
    reroll: (d) => { rrLock = null; rerollSheet(d.s); },
    rrlock: (d) => { rrLock = rrLock === +d.i ? null : +d.i; rerollSheet(S.reroll ? S.reroll.slot : sheetCtx && sheetCtx.reroll); },
    rrgo: (d) => { const r = FR.reroll(S, d.s, rrLock); if (r !== true) toast(r); rerollSheet(d.s); },
    rrok: () => { const sid = S.reroll && S.reroll.slot; if (FR.rerollAccept(S)) { toast('Neue Werte übernommen'); gearFlash(S.gear[sid]); rerollSheet(sid); } },
    rrno: (d) => { FR.rerollDiscard(S); rerollSheet(d.s); },
    anvil: () => anvilSheet(),
    anvilup: () => { if (FR.upgradeAnvil(S)) { toast('Amboss wird verbessert'); refreshSheet(); } },
    anvilspeed: () => { const c = FR.speedupCost(FR.anvilRemaining(S)); if (FR.speedupAnvil(S)) { toast(c ? 'Beschleunigt für ' + c + ' Kronen' : 'Gratis fertiggestellt'); refreshSheet(); } else toast('Nicht genug Kronen.'); },
    hatch: (d) => { if (FR.startHatch(S, +d.i)) { toast('Das Ei wird ausgebrütet'); closeSheet(); } },
    eggsheet: (d) => eggSheet(+d.i),
    sellegg: (d) => { const g = FR.sellEgg(S, +d.i); if (g) { toast('Ei verkauft: +' + fmt(g) + ' Gold'); closeSheet(); } },
    sellweak: () => { const r = FR.sellEggsUpTo(S, 'B'); if (r.n) toast(r.n + ' Eier verkauft: +' + fmt(r.gold) + ' Gold'); },
    nest: (d) => openNestUi(d.n),
    hatchspeed: () => { const c = FR.speedupCost(FR.hatchRemaining(S)); if (FR.speedupHatch(S)) toast(c ? 'Beschleunigt für ' + c + ' Kronen' : 'Gratis geschlüpft'); else toast('Nicht genug Kronen.'); },
    pet: (d) => petSheet(+d.id),
    fuse: (d) => { const r = FR.fusePet(S, +d.id); if (!r) return; closeSheet(); toast(`${r.used} Tiere verschmolzen: ${FR.PETS[r.pet.species].name} (${tierName(r.pet.tier)})${r.isNew ? ' · neu im Begleiter-Buch' : ''}`); FR.sfx && FR.sfx.play('reveal', Math.max(0, FR.tierIdx(r.pet.tier) - 2)); },
    sets: () => setSheet(),
    pass: () => passSheet(),
    passclaim: (d) => { const r = FR.passClaim(S, d.t, +d.l); if (r) { showReward(r, 'Saison-Pass'); passSheet(); } },
    passall: () => { const rs = FR.passClaimAll(S); if (!rs.length) return; toast(rs.length + ' Belohnungen abgeholt'); passSheet(); const h = rs.find((r) => r.heroRes); if (h) showReward(h, 'Saison-Pass'); },
    event: () => eventSheet(),
    lang: (d) => { if (d.l !== FR.lang) { save(); FR.setLang(d.l); } },
    daily: () => dailySheet(),
    dailyfight: fightDaily,
    dailyclaim: () => { const p = FR.claimDaily(S); if (p) { toast('Boss des Tages, Platz ' + p.rank + ': ' + FR.rewardText(p.reward)); dailySheet(); } },
    ach: () => achSheet(),
    achclaim: (d) => { const r = FR.claimAch(S, d.id); if (r) { toast('Erfolg „' + FR.ACHIEVEMENTS.find((a) => a.id === d.id).name + '“ Stufe ' + r.level + ': +' + r.kronen + ' Kronen'); achSheet(); } },
    evclaim: (d) => { const r = FR.eventClaim(S, d.t); if (r) { showReward(r, 'Wochen-Ereignis'); eventSheet(); } },
    evbonus: () => { const r = FR.eventClaimBonus(S); if (r) { showReward(r, 'Wochen-Ereignis'); eventSheet(); } },
    setpet: (d) => { S.pet = +d.id; closeSheet(); toast('Neuer Begleiter: ' + FR.PETS[FR.activePet(S).species].name); },
    releasepet: (d) => { const g = FR.releasePet(S, +d.id); if (g) { closeSheet(); toast('Freigelassen · +' + fmt(g) + ' Gold'); } },
    buyhammer: (d) => { const n = FR.buyHammers(S, d.o); if (n) toast('+' + n + ' Hämmer'); else toast('Nicht genug Kronen.'); },
    buyegg: () => { const e = FR.buyEgg(S); if (e) toast(tierName(e.tier) + '-Ei erhalten'); else toast('Nicht genug Kronen.'); },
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
      if (r && d.p === 'pass') { toast('Königs-Pass freigeschaltet!'); save(); passSheet(); return; }
      if (r) toast('Kronen gutgeschrieben (simuliert).');
    },
    goldsack: (d) => { const g = FR.buyGoldsack(S, d.o); if (g) toast('+' + fmt(g) + ' Gold'); },
    join: (d) => { FR.joinAlliance(S, d.a); toast('Willkommen im Bündnis! Du startest als Rekrut.'); },
    leave: () => { const r = FR.leaveAlliance(S); if (r !== true) toast(r); },
    csub: (d) => { commSub = d.s; },
    cmile: (d) => { if (FR.commClaim(S, +d.i)) toast('Gemeinschafts-Belohnung erhalten!'); },
    addfriend: (d) => { if (FR.addFriend(S, d.n)) toast(d.n + ' ist jetzt dein Freund.'); },
    gsend: (d) => { if (FR.sendGift(S, d.n)) toast('Geschenk an ' + d.n + ' gesendet.'); },
    gsendall: () => { const n = FR.sendAllGifts(S); if (n) toast(n + ' Geschenke gesendet.'); },
    gtake: (d) => { if (FR.takeGift(S, d.n)) toast('+' + FR.GIFT_HAMMERS + ' Hämmer von ' + d.n); },
    gtakeall: () => { const n = FR.takeAllGifts(S); if (n) toast('+' + n * FR.GIFT_HAMMERS + ' Hämmer'); },
    borrow: (d) => { if (FR.borrowChamp(S, d.n)) toast(d.n + ' kämpft im nächsten Kampagnenkampf mit dir.'); },
    invite: (d) => { if (FR.inviteFriend(S, d.n)) toast(d.n + ' ist deinem Bündnis beigetreten.'); },
    share: (d) => doShare(d.k, d),
    like: (d) => FR.likePost(S, d.id),
    found: () => { const r = FR.foundAlliance(S, $('#afname').value, $('#aftag').value, $('#afmotto').value); toast(r === true ? 'Bündnis gegründet! Du bist Anführer.' : r); },
    app: (d) => { const r = FR.answerApp(S, d.n, d.y === '1'); if (r) toast(r === 'yes' ? d.n + ' ist beigetreten.' : 'Bewerbung abgelehnt.'); },
    rank: (d) => { const r = FR.setRank(S, d.n, +d.d); if (r === 'voll') toast('Für diesen Rang ist kein Platz mehr frei.'); else if (r) toast(d.n + ' ist jetzt ' + FR.rankName(S.alliance.roster.find((m) => m.name === d.n).rank) + '.'); },
    kick: (d) => { if (FR.kickMember(S, d.n)) toast(d.n + ' wurde entfernt.'); },
    handover: (d) => { if (FR.handover(S, d.n)) toast(d.n + ' führt jetzt das Bündnis.'); },
    motto: () => { if (FR.editAlliance(S, $('#amotto').value)) toast('Motto geändert.'); },
    chat: () => { if (FR.chatSend(S, $('#chatin').value)) setTimeout(() => { if (tab === 'gemeinschaft' && commSub === 'buendnis' && !battleOpen) { main.innerHTML = VIEWS[tab](); updateTimers(); } }, 25000); },
    helpm: (d) => { if (FR.helpMember(S, +d.i)) toast('Danke für die Hilfe! +1 Hammer'); },
    boss: fightBoss,
    mile: (d) => { if (FR.claimMilestone(S, +d.i)) toast('Bündnis-Belohnung erhalten!'); },
    donate: () => { if (FR.donate(S)) toast('Danke für die Spende! +3 Kronen'); },
    arena: (d) => fightArena(+d.i),
    lb: (d) => { lbKind = d.k; },
    defense: () => { FR.ArenaServer.publish(S); toast('Verteidigung aktualisiert'); },
    quests: questSheet,
    claimq: (d) => { if (FR.claimQuest(S, d.q)) refreshSheet(); },
    qbonus: () => { if (FR.claimQuestBonus(S)) { toast('Bonus: Kronen und Kampftruhe!'); refreshSheet(); } },
    login: () => { const r = FR.claimLogin(S); if (!r) return; toast('+' + r.kronen + ' Kronen' + (r.chest ? ' und eine Kampftruhe' : '')); save();
      if (r.hero) { closeSheet(); revealHero(r.hero, { name: 'Treue-Belohnung · Tag ' + (S.login.streak), color: tierColor(FR.HERO[r.hero.heroId].tier), art: 'gS' }); } else refreshSheet(); },
    settings: () => settingsSheet(false),
    skip: (d) => { S.timeOffset = (S.timeOffset || 0) + d.h * 3600e3; tickNow(); toast('Zeit vorgespult: +' + d.h + ' Std'); },
    testgold: () => { S.gold += 9999e9; toast('+9.999 Mrd Gold (Test)'); },
    testkronen: () => { S.kronen += 99999; toast("+99.999 Kronen (Test)"); },
    reset: () => settingsSheet(true),
    reset2: () => { stopAutoForge(); autoFight = false; S = FR.newState(); FR.tick(S); lastLoss = false; tab = 'kampf'; closeSheet(); toast('Neues Spiel gestartet'); },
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
    if (!battleOpen) { renderTop(); renderNav(); if (!['quests', 'settings', 'hero', 'buy', 'close', 'reset', 'open', 'forge', 'forgeauto', 'slot', 'reroll', 'rrlock', 'rrgo', 'rrok', 'rrno', 'anvil', 'anvilup', 'anvilspeed', 'autostop', 'pet', 'autofight', 'sets', 'pass', 'passclaim', 'passall', 'event', 'evclaim', 'evbonus', 'daily', 'dailyclaim', 'ach', 'achclaim'].includes(b.dataset.act) || !$('#sheet')) main.innerHTML = VIEWS[tab](); updateTimers(); }
  });

  // ---------- Uhr ----------
  function updateTimers() {
    document.querySelectorAll('[data-until]').forEach((n) => (n.textContent = fmtTime((+n.dataset.until - now()) / 1000)));
    document.querySelectorAll('[data-prog]').forEach((n) => {
      const k = n.dataset.prog, x = k === 'anvil' ? S.anvil : k === 'hatch' ? S.hatch : S.buildings[k];
      if (x && x.until) n.style.width = Math.min(100, ((now() - x.start) / (x.until - x.start)) * 100) + '%';
    });
    document.querySelectorAll('[data-speed]').forEach((n) => {
      const k = n.dataset.speed, c = FR.speedupCost(k === 'anvil' ? FR.anvilRemaining(S) : k === 'hatch' ? FR.hatchRemaining(S) : FR.remaining(S, k));
      n.innerHTML = c ? 'Beschleunigen ' + kron(c) : 'Gratis fertigstellen';
    });
  }
  let lastDay = null;
  function tickNow() {
    const ev = FR.tick(S);
    for (const e of ev) {
      if (e.type === 'built') toast(FR.BUILDINGS[e.b].name + ' ist jetzt Stufe ' + e.lvl + '!');
      if (e.type === 'anvil') toast('Amboss ist jetzt Stufe ' + S.anvil.lvl + '!');
      if (e.type === 'hatched') toast('Geschlüpft: ' + FR.PETS[e.pet.species].name + ' (' + tierName(e.pet.tier) + ')');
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
    S = data && data.v === 1 ? FR.migrate(data) : data && data.v === 2 ? data : null;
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
