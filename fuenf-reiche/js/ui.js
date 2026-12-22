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
  let heldSub = 'champion';        // Held: Champion, Helden, Begleiter
  let shopSub = 'helden';          // Truhen: Helden, Eier, Shop
  const pick = { helden: 'kampf', eier: 'ei' }; // zuletzt gezeigte Truhe je Karussell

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
  const NOSAVE = 'Achtung: Dein Browser speichert den Fortschritt nicht.';
  let saves = null; // speichert der Browser überhaupt?
  // S.rev zählt jede Aktion. So erkennt ein Fenster, wenn das andere mit einem älteren Stand darüber gespeichert hat, und stellt den neueren wieder her
  const save = (tick) => { if (!tick) S.rev = (S.rev || 0) + 1; const good = FR.save(S); if (saves && !good) toast(NOSAVE); saves = good; };
  // Hat inzwischen ein anderes Fenster gespeichert, gilt dessen Stand
  const older = (s) => !!s && (s.rev || 0) < (S.rev || 0);
  const adopt = () => { const s = FR.foreign() && FR.load(); if (!s || older(s)) return false; S = s; return true; };

  function toast(text) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = text;
    const box = $('#toasts');
    while (box.children.length >= 2) box.removeChild(box.firstChild); // höchstens zwei Meldungen gleichzeitig
    box.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 220); }, 2400);
  }

  // ---------- Bausteine ----------
  function heroCard(id, opts = {}) {
    const h = FR.HERO[id], o = S.heroes[id];
    const owned = !!o;
    const inTeam = S.champ === id;
    const canLv = owned && FR.canLevel(S, id);
    const stars = owned ? o.stars : 0;
    return `<button class="hcard${owned ? '' : ' locked'}${inTeam && !opts.noTeam ? ' in' : ''}${FR.tierIdx(h.tier) >= 3 ? ' glow' : ''}" style="--tc:${tierColor(h.tier)}" data-act="hero" data-id="${id}" aria-label="${esc(h.name)}">
      ${FR.heroSvg(id, { look: opts.look || (S.champ === id ? FR.gearLook(S.gear) : 0), big: opts.big })}
      ${inTeam && !opts.noTeam ? '<span class="ctag">Champion</span>' : ''}
      <span class="tag">${h.tier === 'E' ? 'Elite' : tierName(h.tier)}</span>
      ${owned ? `<span class="lv">Lv ${o.lvl}</span>` : ''}
      ${canLv && !opts.noUp ? '<span class="up">+</span>' : ''}
      <span class="nm">${esc(h.name)}</span>
      ${FR.nationBadge(h.nation)}
      ${freshHeroes.has(id) && !opts.noTeam ? '<span class="newtag">Neu</span>' : ''}
      <span class="st">${owned ? FR.icon('stern').repeat(stars) : FR.icon('schloss')}</span>
    </button>`;
  }
  const mini = (id, enemy) => `<span class="mini" style="border-color:${FR.HERO[id] ? tierColor(FR.HERO[id].tier) : '#888'}">${FR.heroSvg(id, { enemy })}</span>`;
  // Rundes Profilbild; Platz 1 bis 3 der Rangliste tragen einen Rahmen
  const FRAME = ['', 'Goldener Rahmen', 'Silberner Rahmen', 'Bronzener Rahmen'];
  const avatar = (pic, rank, cls = '') => {
    const pet = pic.k === 'pet', n = pet ? pic.species : FR.HERO[pic.id].nation, top = rank >= 1 && rank <= 3 ? rank : 0;
    return `<span class="av${top ? ' r' + top : ''}${pet ? ' pet' : ''}${cls ? ' ' + cls : ''}" style="--tc:${tierColor(pet ? pic.tier : FR.HERO[pic.id].tier)};--nc:${FR.NATIONS[n].color}"><i><img src="${pet ? FR.petSrc(pic.species, pic.tier) : FR.heroImg(pic.id)}" alt="" loading="lazy" draggable="false"${pet ? ` onerror="${FR.petFallback(pic.species)}"` : ''}></i>${top ? `<img class="fr" src="art/ui/rahmen_${top}.svg" alt="${FRAME[top]}" draggable="false">` : ''}</span>`;
  };
  // Profilbild eines Spielers nach Namen; champ dient als Ersatz für Spieler außerhalb der Rangliste
  const avatarOf = (name, champ, cls) => { const c = FR.playerCard(S, name) || { pic: { k: 'hero', id: champ || 'konrad' }, rank: 0 }; return avatar(c.pic, c.rank, cls); };
  const faceOf = (u) => (u.isPet ? FR.petImg(u.nation, u.tier, 'face') : FR.heroSvg(u.heroId, { look: u.look }));
  const sidePower = (side) => side.units.reduce((a, u) => a + FR.unitPower(u), 0);

  // ---------- Kopfzeile & Navigation ----------
  function questBadge() {
    let n = FR.activeQuests(S).filter((q) => FR.questDone(S, q) && !S.questClaimed[q.id]).length;
    if (!S.login.claimed) n++;
    if (!S.questBonus && FR.activeQuests(S).every((q) => S.questClaimed[q.id])) n++;
    return n;
  }
  // Die Kopfzeile wird einmal gebaut; danach ändern sich nur die Zahlen (und zählen dabei hoch)
  function renderTop() {
    const t = $('#top');
    if (!t.dataset.ready) {
      t.dataset.ready = '1';
      t.innerHTML = `
      <button id="power" data-act="ranks" aria-label="Profil und Rangliste"><span id="myav"></span><span class="pwt"><b data-n="pw"></b><small>Kampfkraft</small></span></button>
      <span class="pill" id="pgold" data-bump>${FR.icon('gold')}<b data-n="gold"></b></span>
      <button class="pill plus" id="pkron" data-bump data-act="tab" data-tab="truhen" data-sub="shop" aria-label="Kronen kaufen">${FR.icon('krone')}<b data-n="kronen"></b><span class="add">${FR.icon('plus')}</span></button>
      <button class="iconbtn" data-act="settings" aria-label="Einstellungen">${FR.icon('zahnrad')}</button>`;
    }
    const v = { pw: FR.teamPower(S), gold: S.gold, kronen: S.kronen };
    for (const k in v) FR.countTo($(`[data-n=${k}]`, t), v[k], fmt);
    const me = FR.ranks(S).me, k = FR.picKey(me.pic) + me.rank, av = $('#myav');
    if (av.dataset.k !== k) { av.dataset.k = k; av.innerHTML = avatar(me.pic, me.rank) + `<em>${me.rank}</em>`; }
    rankNews(me.rank);
  }
  // Aufstieg in die ersten drei: sofort melden, der Rahmen ist dann schon am Profilbild
  function rankNews(rank) {
    const p = FR.prof(S);
    if (rank > 3 || (p.top && p.top <= rank) || battleOpen || $('#title')) return;
    p.top = rank;
    toast(`Platz ${rank} der Rangliste! ${FRAME[rank]} für dein Profilbild.`);
    FR.sfx && FR.sfx.play('level');
    const r = $('#myav').getBoundingClientRect();
    FR.sparkle(r.left + r.width / 2, r.top + r.height / 2, ['', '#ffd95a', '#d9e4ee', '#e29a57'][rank], 18, 40);
  }
  const TABS = [['kampf', 'Kampf', 'kampf'], ['held', 'Held', 'held'], ['festung', 'Festung', 'festung'], ['truhen', 'Truhen', 'truhe'], ['gemeinschaft', 'Sozial', 'team'], ['arena', 'Arena', 'arena']];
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
  const eggWaiting = () => FR.isUnlocked(S, 'stall') && !S.hatch && S.eggs.length > 0;
  function navBadge(t) {
    const sn = S.seen;
    if (!sn.tabs.includes(t)) return '!';
    if (t === 'held') return Object.keys(S.heroes).some((id) => !sn.heroes.includes(id)) || starReady().some((id) => !sn.stars.includes(id)) || (eggWaiting() && sn.day.held !== S.day) ? '!' : '';
    if (t === 'festung') return buildSum() > sn.built ? '!' : '';
    if (t === 'truhen') return S.chests.kampf + (FR.freeChestReady(S) ? 1 : 0) + (FR.isUnlocked(S, 'stall') ? FR.eggTokens(S) : 0) || '';
    if (t === 'kampf') return tab === 'kampf' ? '' : questBadge() || '';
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
    // Nur Bereiche mit eigenem Reiter kündigen sich hier an; der Rest steht auf der Kampfseite
    if (nu && VIEWS[nu.id]) html += `<button class="locked" data-act="lockinfo" data-u="${nu.id}" aria-label="${esc(nu.name)}: nach Stufe ${nu.stage}"><span class="ni">${FR.icon('schloss')}</span><span class="nl">Stufe ${nu.stage}</span></button>`;
    $('#nav').style.setProperty('--n', list.length + (nu && VIEWS[nu.id] ? 1 : 0));
    FR.morph($('#nav'), html);
  }

  function render() {
    if (!battleOpen) FR.music.set('menu');
    if (tab === 'buendnis') { tab = 'gemeinschaft'; commSub = 'buendnis'; }
    if (!FR.isUnlocked(S, tab) || !VIEWS[tab]) tab = 'kampf';
    renderTop();
    renderNav();
    paint();
    warm();
  }
  // Figuren des nächsten Kampfs in Ruhe vorladen, damit er sofort losgehen kann
  let warmed = '';
  function warm() {
    const k = [S.stage, S.champ, champLook(), S.pet].join();
    if (k === warmed || !FR.puppenVor) return;
    warmed = k;
    (window.requestIdleCallback || setTimeout)(() => FR.puppenVor(FR.fightStage(S).all()), window.requestIdleCallback ? { timeout: 1500 } : 400);
  }
  // Ansicht zeichnen. Im selben Reiter wird nur Geändertes ersetzt, beim Wechsel gleitet die neue Seite herein.
  let shown = '';
  function paint() {
    const id = tab + (tab === 'held' ? ':' + heldSub : tab === 'truhen' ? ':' + shopSub : tab === 'gemeinschaft' ? ':' + commSub : '');
    const html = VIEWS[tab]();
    if (id === shown) FR.morph(main, html);
    else {
      const old = shown.split(':')[0], at = (t) => TABS.findIndex((x) => x[0] === t);
      const dir = !old || old === tab ? 0 : Math.sign(at(tab) - at(old));
      shown = id;
      app.dataset.tab = tab;
      main.innerHTML = html; // neue Seite
      main.scrollTop = 0;
      if (!FR.calm()) main.animate([{ opacity: 0, transform: dir ? `translateX(${dir * 28}px)` : 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 230, easing: 'cubic-bezier(.2,.8,.3,1)' });
      alignCarousel(false);
    }
    updateTimers();
  }

  // ---------- Kampf (Kampagne) mit Ausrüstung und Amboss ----------
  // Nächster sinnvoller Schritt: Text und das Ziel beim Antippen
  function nextHint() {
    if (lastLoss) return [FR.advice(S)[0], 'data-act="tab" data-tab="held"'];
    const empty = FR.SLOTS.filter((sl) => !S.gear[sl.id]).length;
    if (empty && S.hammers > 0) return [`Noch ${empty} Ausrüstungsplätze frei. Tippe auf den Amboss und schmiede Ausrüstung.`, 'data-act="forge"'];
    if (S.chests.kampf > 0) return [`Du hast ${S.chests.kampf} Kampftruhe${S.chests.kampf > 1 ? 'n' : ''}. Neue Helden stärken deine Sammlung und können Champion werden.`, 'data-act="tab" data-tab="truhen" data-sub="helden"'];
    if (FR.canUpgradeAnvil(S)) return ['Verbessere den Amboss: Er schmiedet dann seltenere Gegenstände.', 'data-act="anvil"'];
    if (FR.canLevel(S, S.champ)) return ['Du hast genug Gold, um deinen Champion zu verbessern.', 'data-act="tab" data-tab="held" data-sub="champion"'];
    if (!FR.isUnlocked(S, 'buendnis') && FR.isUnlocked(S, 'arena')) return ['Nächstes Ziel: Bündnisse öffnen nach Stufe ' + FR.UNLOCKS.find((u) => u.id === 'buendnis').stage + '.', ''];
    return ['Weiter so! Jede 10. Stufe wartet ein Anführer mit Extra-Belohnung.', ''];
  }
  const champLook = () => FR.gearLook(S.gear);
  const fig = (id, foe, i, len, look, tier) => { const pet = String(id).startsWith('pet_');
    return `<img src="${pet ? FR.petSrc(id.slice(4), tier) : `art/sprites/${FR.lookId(id, look)}.webp`}" alt="" style="--i:${i};--n:${len}" class="${foe ? 'foe' : ''}${pet ? ' petfig' : ''}${FR.isLeader(id) ? ' chief' : ''}" onerror="${pet ? `if(this.dataset.f)this.remove();else{this.dataset.f=1;this.src='art/sprites/${id}.webp'}` : 'this.remove()'}">`; };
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
    if (!battleOpen) { renderTop(); if (tab === 'kampf' && !$('#sheet')) paint(); updateTimers(); }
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
    adopt();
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
      paint();
      updateTimers();
      const b = $('.forgebtn');
      if (b) { b.style.setProperty('--tc', tierColor(it.tier)); b.classList.add('strike'); }
    }
    FR.sfx && FR.sfx.play('anvil');
  }

  function forgePanel() {
    const left = FR.SLOTS.slice(0, 4).map(slotBtn).join(''), right = FR.SLOTS.slice(4).map(slotBtn).join('');
    const up = S.anvil.until > now();
    const nextH = S.hammers < FR.BAL.hammerCap ? S.hammerAt + FR.BAL.hammerRegenMin * 60000 : 0;
    return `<section class="forge">
      <div class="fbar">
        <button class="anvilinfo" data-act="anvil"><b>Amboss</b><small>Lv ${S.anvil.lvl}</small>${up ? '<small class="up" data-until="' + S.anvil.until + '"></small>' : FR.canUpgradeAnvil(S) ? '<i class="upmark">▲</i>' : ''}</button>
        ${setLine()}
        <button class="autobtn${autoForge ? ' on' : ''}" data-act="forgeauto" ${S.hammers > 0 || autoForge ? '' : 'disabled'}><b>${autoForge ? 'Stopp' : 'Auto'}</b><small>${autoForge ? af.n + '× geschmiedet' : 'Halt ab ' + stopLabel()}</small></button>
      </div>
      <div class="fgrid">
        <div class="gcol">${left}</div>
        <button class="forgebtn" data-act="forge" ${S.hammers > 0 ? '' : 'disabled'}><img src="art/ui/amboss.webp" alt=""><span class="hc">${FR.icon('hammer')}${fmt(S.hammers)}</span><b>Schmieden</b>${nextH ? '<small>+1 in <span data-until="' + nextH + '"></span></small>' : ''}</button>
        <div class="gcol">${right}</div>
      </div>
    </section>`;
  }

  // Runde Knöpfe am Rand der Kampfseite, mit Fortschrittsring und Hinweis
  const orb = (act, img, label, o = {}) => `<button class="orb${o.cls ? ' ' + o.cls : ''}" data-key="${act}" data-act="${act}" style="--p:${Math.round(Math.min(1, o.p || 0) * 100)}%${o.nc ? ';--nc:' + o.nc : ''}" aria-label="${esc(o.aria || label)}" ${o.off ? 'disabled' : ''}><span class="oi">${img}</span><b>${esc(label)}</b>${o.badge ? `<span class="badge">${o.badge}</span>` : ''}</button>`;
  // Freischaltungen ohne eigenen Reiter kündigen sich als gesperrte Kugel an
  const LOCK_ORB = { pass: ['Pass', FR.icon('stern')], ereignis: ['Ereignis', FR.icon('uhr')], tagesboss: ['Boss', FR.icon('krone')], stall: ['Stall', '<img src="art/ui/ei.webp" alt="">'] };
  function unlockSheet(id) {
    const u = FR.UNLOCKS.find((x) => x.id === id);
    sheet(`<h2>${FR.icon('schloss')} ${esc(u.name)}</h2><p style="margin:10px 0">${esc(u.text)}</p><p class="muted">Öffnet, sobald du Stufe ${u.stage} schaffst.</p>
      <span class="tbar" style="height:10px;border-radius:5px;margin:12px 0"><i style="width:${Math.min(100, ((S.stage - 1) / u.stage) * 100)}%"></i></span><p class="small muted center">${S.stage - 1} / ${u.stage}</p>`);
  }
  function hubOrbs() {
    const left = [], right = [];
    if (FR.isUnlocked(S, 'pass')) {
      const p = FR.pass(S), l = FR.passLevel(S);
      left.push(orb('pass', FR.icon('stern'), 'Pass', { aria: 'Saison-Pass', p: l >= FR.PASS_LEVELS ? 1 : (p.xp % FR.PASS_XP) / FR.PASS_XP, badge: FR.passClaimable(S) }));
    }
    if (FR.isUnlocked(S, 'ereignis')) {
      const ev = FR.eventOf(S), e = FR.event(S);
      left.push(orb('event', `<img src="art/ui/ev_${ev.mod.id}.webp" alt="">`, 'Ereignis', { aria: 'Wochen-Ereignis', nc: FR.NATIONS[ev.realm].color, p: Object.keys(e.c).filter((k) => e.c[k]).length / FR.EVENT_TASKS.length, badge: FR.eventClaimable(S) ? '!' : '' }));
    }
    if (FR.isUnlocked(S, 'tagesboss')) {
      const d = FR.daily(S), day = FR.dailyOf(now());
      left.push(orb('daily', `<img src="art/bosses/${day.boss.nation}.webp" alt="" class="fill">`, 'Boss', { aria: 'Boss des Tages', nc: FR.NATIONS[day.boss.nation].color, p: 1 - d.tries / FR.DAILY_TRIES, badge: d.prev && !d.prev.claimed ? '!' : d.tries }));
    }
    const nu = FR.UNLOCKS.find((u) => !FR.isUnlocked(S, u.id));
    if (nu && LOCK_ORB[nu.id]) left.push(`<button class="orb locked" data-act="unlockinfo" data-id="${nu.id}" aria-label="${esc(nu.name)}"><span class="oi">${LOCK_ORB[nu.id][1]}<em>${FR.icon('schloss')}</em></span><b>${LOCK_ORB[nu.id][0]}</b><small>Stufe ${nu.stage}</small></button>`);
    const qs = FR.activeQuests(S);
    right.push(orb('quests', FR.icon('aufgaben'), 'Aufgaben', { p: qs.filter((q) => S.questClaimed[q.id]).length / qs.length, badge: questBadge() }));
    const all = FR.achVisible(S), got = all.reduce((a, x) => a + FR.achLevel(S, x), 0), max = all.reduce((a, x) => a + x.goals.length, 0);
    right.push(orb('ach', FR.icon('krone'), 'Erfolge', { p: got / max, badge: FR.achClaimable(S) }));
    if (FR.isUnlocked(S, 'festung')) {
      const g = Math.floor(S.mineStored), cap = FR.mineCap(S);
      if (g >= cap * 0.05) right.push(orb('collect', '<img src="art/buildings/mine.webp" alt="">', fmt(g), { aria: 'Goldmine', p: g / cap, badge: g >= cap ? '!' : '' }));
    }
    const n = FR.claimCount(S);
    if (n >= 2) right.push(orb('claimall', FR.icon('truhe'), 'Alles', { aria: 'Alles abholen', badge: n, cls: 'all' }));
    return `<div class="rail l">${left.join('')}</div><div class="rail r">${right.join('')}</div>`;
  }

  function viewKampf() {
    const n = S.stage, ch = Math.floor((n - 1) / 10);
    const enemy = FR.stageEnemies(n);
    const myP = FR.teamPower(S), enP = sidePower(enemy);
    const dots = Array.from({ length: 10 }, (_, i) => {
      const st = ch * 10 + i + 1;
      return `<i class="${st < n ? 'done' : st === n ? 'now' : ''}${st % 10 === 0 ? ' boss' : ''}">${st % 10 === 0 ? FR.icon('krone') : ''}</i>`;
    }).join('');
    const r = FR.stageReward(n), boss = FR.isBossStage(n);
    const me = FR.buildSide(S).units, look = champLook(), h = FR.HERO[S.champ];
    const [hint, go] = nextHint();
    return `<div class="hub">
    <section class="scene${boss ? ' bossday' : ''}">
      <div class="sbg" style="background-image:url(art/bg/${BG_OF_CHAPTER(n)}.webp)"></div>
      <div class="scene-top">
        <span class="chap">Kapitel ${ch + 1} · ${FR.chapterName(n)}</span>
        <h2>Stufe ${n}</h2>
        ${boss ? `<span class="bosstag">Anführer: ${esc(FR.leaderOf(n).name)}</span>` : `<div class="path">${dots}</div>`}
      </div>
      ${hubOrbs()}
      <div class="lineup">
        <div class="side me"><button class="champ g${FR.lookFx(look)}" data-act="hero" data-id="${S.champ}" aria-label="Champion ${esc(h.name)}"><span class="aura"></span><img src="art/sprites/${FR.lookId(S.champ, look)}.webp" alt=""></button>${me.slice(1).map((u, i) => fig(u.heroId, false, i, me.length - 1, u.look, u.tier)).join('')}</div>
        <div class="side foe n${enemy.units.length}${boss ? ' led' : ''}">${enemy.units.map((u, i) => fig(u.heroId, true, i, enemy.units.length)).join('')}</div>
      </div>
      <div class="vsbar"><div><small>${esc(h.name)} · Lv ${S.heroes[S.champ].lvl}</small><b class="${myP >= enP ? 'hi' : 'lo'}">${fmt(myP)}</b></div><span class="vs">VS</span><div class="r"><small>Gegner</small><b>${fmt(enP)}</b></div></div>
    </section>
    <div class="dock">
      ${enemy.trait ? `<button class="trait" data-act="trait"><b>${esc(enemy.trait.name)}</b><span><i>Konter:</i> ${esc(enemy.trait.counter)}</span></button>` : `<button class="hint" ${go || 'disabled'}>${FR.icon('stern')}<span>${esc(hint)}</span></button>`}
      ${forgePanel()}
      <div class="fightrow"><button class="btn main big fight" data-act="fight"><span class="fl">${FR.icon('schwert')}Kämpfen</span><span class="reward">${gold(r.gold)}<span class="price">${FR.icon('hammer')}+${r.hammers}</span>${r.kronen ? kron(r.kronen) : ''}${r.chests ? `<span class="price">${FR.icon('truhe')}+${r.chests}</span>` : ''}${r.eggs ? `<span class="price">${FR.icon('ei')}+${r.eggs}</span>` : ''}</span></button>
        <button class="autofight${autoFight ? ' on' : ''}" data-act="autofight" aria-pressed="${autoFight}"><span class="ai">${FR.icon('schwert')}</span><b>Auto</b><small>${autoFight ? 'an' : 'aus'}</small></button></div>
    </div></div>`;
  }
  function traitSheet() {
    const t = FR.stageEnemies(S.stage).trait;
    if (!t) return;
    sheet(`<h2>Anführer: ${esc(t.name)}</h2><p style="margin:10px 0">${esc(t.text)}</p><p><b>Konter:</b> ${esc(t.counter)}</p>
      <button class="btn main big" style="margin-top:14px" data-act="tab" data-tab="held" data-sub="helden">Helden ansehen</button>`);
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
      <div class="cmpbtns">
        <button class="btn big ${d >= 0 ? 'go' : ''}" data-act="equip">Anlegen</button>
        <button class="btn big ${d < 0 ? 'main' : ''}" data-act="sell">Verkaufen ${gold(FR.sellValue(it))}</button></div>
      ${cur ? `<p class="small muted center" style="margin-top:6px">Beim Anlegen wird das alte Teil für ${fmt(FR.sellValue(cur))} Gold verkauft.</p>` : ''}
      ${S.hammers > 0 ? '<p class="small muted center" style="margin-top:8px">Nach der Entscheidung kannst du weiterschmieden.</p>' : ''}</div>`, { forge: true });
  }
  function doForge() {
    if (S.pending) { forgeSheet(false); return; }
    const it = FR.forge(S);
    if (!it) { toast('Keine Hämmer mehr. Gewinne Kämpfe oder warte kurz.'); return; }
    save();
    const ti = FR.tierIdx(it.tier);
    FR.sfx && FR.sfx.play('anvil');
    FR.buzz(ti >= 4 ? [25, 60, 40] : 25);
    const b = $('.forgebtn');
    if (b) { b.classList.remove('strike'); void b.offsetWidth; b.classList.add('strike'); b.style.setProperty('--tc', tierColor(it.tier)); }
    setTimeout(() => { if (ti >= 3 && FR.sfx) FR.sfx.play('reveal', ti - 2); forgeSheet(true); renderTop(); }, ti >= 4 ? 520 : 260);
  }
  function slotSheet(sid) {
    const it = S.gear[sid], sl = FR.SLOT[sid];
    sheet(`<h2>${esc(sl.name)}</h2>${it ? `<div class="cmp one">${itemCard(it)}</div>` : '<p class="muted" style="margin:10px 0">Noch nichts angelegt. Schmiede am Amboss.</p>'}
      ${FR.canReroll(it) ? `<button class="btn main big" style="margin-top:12px" data-act="reroll" data-s="${sid}">${FR.icon('hammer')} Umschmieden</button>` : ''}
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
  function dailySheet() {
    const d = FR.daily(S), day = FR.dailyOf(now()), nat = FR.NATIONS[day.boss.nation], wk = FR.NATIONS[day.weak];
    const board = FR.dailyBoard(S), me = board.find((x) => x.me);
    const my = FR.HERO[S.champ].nation === day.weak, pet = FR.activePet(S), petWeak = pet && pet.species === day.weak;
    const show = board.filter((x) => x.rank <= 10 || Math.abs(x.rank - me.rank) <= 2);
    const rows = show.map((x, i) => `${i && x.rank - show[i - 1].rank > 1 ? '<div class="lbgap">…</div>' : ''}<div class="lrow${x.me ? ' me' : ''}${x.rank <= 3 ? ' top' + x.rank : ''}"><b>${x.rank}</b><span class="n">${avatarOf(x.name)}<span>${esc(x.name)}</span></span><span>${x.dmg ? fmt(x.dmg) : '–'}</span></div>`).join('');
    const p = d.prev;
    const rw = FR.dailyReward(me.rank, board.length);
    sheet(`<div class="banner bossban" style="background-image:url(art/bg/${day.boss.nation}.webp)"><img src="art/bosses/${day.boss.nation}.webp" alt=""><h2>Boss des Tages</h2></div>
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
  // Ein Knopf für alles, was bereitliegt (auch in den Fenstern für Aufgaben und Erfolge)
  const claimAllBtn = () => { const n = FR.claimCount(S); return n >= 2 ? `<button class="btn go big claimall" data-act="claimall">Alles abholen (${n})</button>` : ''; };
  let claimed = [], revealQ = []; // neue Champions der letzten Sammel-Abholung, noch nicht aufgedeckt
  const LOOT = [['kronen', 'krone', 'Kronen'], ['hammers', 'hammer', 'Hämmer'], ['chests', 'truhe', 'Kampftruhen'], ['eggs', 'ei', 'Eier']];
  function claimSheet(r) {
    const chips = (b) => LOOT.filter(([k]) => b[k] > 0).map(([k, ic, l]) => `<span class="price" title="${l}">${FR.icon(ic)}+${fmt(b[k])}</span>`).join('');
    claimed = r.heroes;
    sheet(`<div class="gather"><div class="rays"></div><h2>Alles abgeholt!</h2><div class="loot">${chips(r.sum)}</div></div>
      <div class="list">${r.rows.map((x) => `<div class="lrow crow"><b>${x.n}×</b><span class="n">${esc(x.name)}</span><span class="lootrow">${chips(x.got)}${x.heroes.map((h) => `<b style="color:${tierColor(FR.HERO[h.heroId].tier)}">${esc(tierName(FR.HERO[h.heroId].tier))}</b>`).join('')}</span></div>`).join('')}</div>
      <button class="btn main big" style="margin-top:14px" data-act="${claimed.length ? 'showheroes' : 'close'}">${claimed.length ? 'Champion ansehen' : 'Weiter'}</button>`);
  }
  function nextReveal() {
    const h = revealQ.shift();
    if (h) revealHero(h, { name: 'Belohnung', color: tierColor(FR.HERO[h.heroId].tier), art: 'gS' });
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
    sheet(`<h2>Erfolge</h2><p class="small muted" style="margin:4px 0 10px">Dauerhafte Ziele in mehreren Stufen. Jede Stufe bringt einmal Kronen, die höheren mehr.</p>${claimAllBtn()}<div class="gap">${rows}</div>`, { ach: true });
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
      <p class="note" style="margin-top:10px">Jeder Hammerschlag schmiedet einen zufälligen Gegenstand. Die Stufe des Ambosses bestimmt, wie selten er ist. Die Gegenstandsstufe hängt von deiner Kampagne ab. Hämmer gibt es für jeden Sieg (Anführer: ${FR.BAL.hammerBoss}).</p></div>`, { anvil: true });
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
      ${FR.eggTokens(S) ? `<button class="btn go" style="margin-top:8px" data-act="tab" data-tab="truhen" data-sub="eier">${FR.eggTokens(S)} Kampf-Ei${FR.eggTokens(S) > 1 ? 'er' : ''} öffnen</button>` : ''}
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
  // Umschalter für Unterseiten: [Kennung, Name, Hinweis]
  const seg = (act, list, cur) => `<div class="seg" role="tablist">${list.map(([id, l, b]) => `<button data-act="${act}" data-s="${id}" role="tab" aria-selected="${cur === id}">${l}${b ? `<span class="badge">${b}</span>` : ''}</button>`).join('')}</div>`;
  const statCells = (st) => `<div><span>Leben</span><b>${fmt(st.maxHp)}</b></div><div><span>Angriff</span><b>${fmt(st.atk)}</b></div>
        <div><span>Tempo</span><b>${st.spd.toFixed(2).replace('.', ',')}/s</b></div><div><span>Krit</span><b>${Math.round(st.crit * 100)} %</b></div>
        <div><span>Ausweichen</span><b>${Math.round(st.dodge * 100)} %</b></div><div><span>Rüstung</span><b>${Math.round(st.dr * 100)} %</b></div>`;
  function viewHeld() {
    const newH = Object.keys(S.heroes).filter((id) => freshHeroes.has(id)).length;
    const tabs = [['champion', 'Champion'], ['helden', 'Helden', heldSub === 'helden' ? '' : newH || '']];
    tabs.push(['begleiter', 'Begleiter', heldSub !== 'begleiter' && eggWaiting() ? '!' : '']);
    return seg('hsub', tabs, heldSub) + { champion: heldChampion, helden: heldHeroes, begleiter: petSection }[heldSub]();
  }
  function heldChampion() {
    const id = S.champ, h = FR.HERO[id], o = S.heroes[id], nat = FR.NATIONS[h.nation];
    const st = FR.heroStats(S, id), syn = FR.synergy(S, id), c = syn.counts[h.nation], actT = syn.active[h.nation];
    const pips = [2, 3, 4, 5].map((x) => `<span class="${actT && x <= actT ? 'on' : ''}">${x}</span>`).join('');
    const look = champLook(), cap = FR.levelCap(S), can = FR.canLevel(S, id);
    return `<div class="champpage" style="--tc:${tierColor(h.tier)};--nc:${nat.color}">
      <section class="herostage">
        <div class="sbg" style="background-image:url(art/bg/${h.nation}.webp)"></div>
        <button class="champ g${FR.lookFx(look)}" data-act="hero" data-id="${id}" aria-label="Champion ${esc(h.name)}"><span class="aura"></span><img src="art/sprites/${FR.lookId(id, look)}.webp" alt=""></button>
        <div class="hs-tags"><span class="tagpill" style="background:${tierColor(h.tier)}">${tierName(h.tier)}</span><span class="hs-nat">${FR.nationBadge(h.nation, 'sm')}${nat.name}</span><span class="hs-nat">${FR.ROLES[h.role].name}</span></div>
        <button class="hs-info" data-act="hero" data-id="${id}">Details</button>
        <div class="hs-name"><h2>${esc(h.name)}</h2><p>${esc(h.title)}</p><span class="hs-stars">${Array.from({ length: 5 }, (_, i) => `<i class="${i < o.stars ? 'on' : ''}">${FR.icon('stern')}</i>`).join('')}</span></div>
      </section>
      <div class="stats three">${statCells(st)}</div>
      <div class="synrow${actT ? '' : ' off'}" style="--nc:${nat.color}">${FR.nationBadge(h.nation, 'sm')}<b>${c}×</b><div><b>Reich-Bonus ${nat.name}</b> <span class="small muted">${actT ? esc(bonusTxt(nat.tiers[actT])) : 'ab 2 Helden aus ' + nat.name}</span><div class="pips">${pips}</div></div></div>
      <p class="small collect"><b>Sammlung:</b> +${(FR.collectionBonus(S) * 100).toFixed(1).replace('.', ',')} % Leben und Angriff aus ${Object.keys(S.heroes).length} Helden${FR.petBookBonus(S) ? ' und dem Begleiter-Buch' : ''} (seltene zählen mehr).</p>
      <div class="lvldock">
        <div class="lvlbar"><b>Lv ${o.lvl}</b><span class="bar"><i style="width:${Math.min(100, (o.lvl / cap) * 100)}%"></i></span><small>${cap}</small></div>
        <div class="row"><button class="btn main grow lvlbtn" data-act="lvl" data-id="${id}" ${can ? '' : 'disabled'}><span>Verbessern</span>${o.lvl >= cap ? '<small>Grenze erreicht</small>' : gold(FR.levelCost(S, id))}</button><button class="btn" data-act="lvlmax" data-id="${id}" ${can ? '' : 'disabled'}>Max</button></div>
        <p class="small muted center">Heldenstufe bis ${cap}${FR.isUnlocked(S, 'festung') ? ' (Kaserne)' : ''}. Ausrüstung wirkt auf jeden Champion, du kannst jederzeit wechseln.</p>
      </div>
    </div>`;
  }
  function heldHeroes() {
    let list = FR.HEROES.map((x) => x.id);
    if (rosterFilter !== 'alle') list = list.filter((x) => FR.HERO[x].nation === rosterFilter);
    list.sort((a, b) => (!!S.heroes[b] - !!S.heroes[a]) || FR.tierIdx(FR.HERO[b].tier) - FR.tierIdx(FR.HERO[a].tier) || ((S.heroes[b] || {}).lvl || 0) - ((S.heroes[a] || {}).lvl || 0));
    const filters = [['alle', 'Alle']].concat(FR.NATION_IDS.map((n) => [n, FR.NATIONS[n].name])).map(([k, l]) => `<button data-act="filter" data-f="${k}" aria-pressed="${rosterFilter === k}">${k === 'alle' ? '' : FR.nationBadge(k, 'sm')}${l}</button>`).join('');
    return `<section class="sec">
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
      <div class="hero-top">${heroCard(id, { noTeam: true, noUp: true, big: true, look: isC ? champLook() : 0 })}
        <div><h2>${esc(h.name)}</h2><p class="muted">${esc(h.title)}</p><p style="margin-top:6px"><b style="color:${nat.color}">${nat.name}</b> · ${role.name}</p><p class="small muted">Stufe ${tierName(h.tier)} · Kampfkraft als Champion ${fmt(pw)}${isC ? '' : ` <b class="${pw >= cur ? 'hi' : 'lo'}">(${pw >= cur ? '+' : '−'}${fmt(Math.abs(pw - cur))})</b>`}</p></div></div>
      <div class="stats three">${statCells(st)}</div>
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
        act = `<div class="b-busy"><div class="bar"><i data-prog="${b}" style="width:0"></i></div>
          <p class="small">Fertig in <b data-until="${x.until}"></b></p>
          <div class="row"><button class="btn main grow" data-act="speed" data-b="${b}"><span data-speed="${b}"></span></button>
          ${S.alliance && !x.helped ? `<button class="btn blue" data-act="help" data-b="${b}">Bündnis-Hilfe</button>` : S.alliance ? '<span class="small muted">Hilfe angefordert</span>' : ''}</div></div>`;
      } else if (max) act = '<p class="small muted b-busy">Höchste Stufe erreicht.</p>';
      else act = `<button class="btn go b-up" data-act="build" data-b="${b}" ${FR.canUpgrade(S, b) ? '' : 'disabled'}><span>Ausbauen</span><span class="b-cost">${gold(cost)}<small>${FR.icon('uhr')}${fmtTime(time)}</small></span></button>
          ${!free ? '<p class="small muted center">Kein Baumeister frei.</p>' : ''}`;
      const full = b === 'mine' ? S.mineStored / FR.mineCap(S) : 0;
      return `<div class="card bcard${busy ? ' busy' : ''}"><div class="b-art">${FR.buildingImg(b)}<b>Lv ${x.lvl}</b></div><div>
        <h3>${def.name}</h3>
        <p class="small muted">${def.text}</p>
        <p class="eff">Jetzt <b>${effectText(b, x.lvl)}</b>${max ? '' : ` → <b class="hi">${effectText(b, x.lvl + 1)}</b>`}</p></div>
        ${b === 'mine' ? `<div class="minebar${full >= 1 ? ' full' : ''}"><div class="bar"><i style="width:${Math.min(100, full * 100)}%"></i></div><span>${fmt(S.mineStored)} / ${fmt(FR.mineCap(S))}</span><button class="btn main sm" data-act="collect" ${S.mineStored >= 1 ? '' : 'disabled'}>Einsammeln</button></div>` : ''}
        <div class="b-act">${act}</div></div>`;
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
  const pc = (x) => (Math.round(x * 100) / 100).toString().replace('.', ',') + ' %';
  const oddsCells = (odds, min = 0) => `<ul class="tierodds">${FR.TIERS.filter((t) => odds[t.id] > min).map((t) => `<li style="--tc:${t.color};--w:${Math.max(4, odds[t.id])}%"><span>${TIER_SHORT(t.id)}</span><em>${pc(odds[t.id])}</em><i></i></li>`).join('')}</ul>`;
  const pityBar = (text, p, left) => `<div class="pity"><p>${text} <b style="color:${tierColor(p.min)}">${TIER_SHORT(p.min)}</b></p><div><span class="tbar"><i style="width:${((p.n - left) / p.n) * 100}%"></i></span><small>noch ${left}</small></div></div>`;
  const chestCost = (id) => { const c = FR.CHESTS[id]; return c.cur === 'frei' ? `<small>noch ${S.chests.kampf}</small>` : c.cur === 'gold' ? gold(FR.chestPrice(S, id)) : kron(c.price); };
  const nestCost = (id) => { const n = FR.NESTS[id]; return n.cur === 'frei' ? `<small>noch ${FR.eggTokens(S)}</small>` : n.cur === 'gold' ? gold(FR.nestPrice(S, id)) : kron(n.price); };
  function chestCard(cid) {
    const c = FR.CHESTS[cid], can = FR.canOpenChest(S, cid);
    const btn = c.cur === 'frei'
      ? `<button class="btn go big" data-act="open" data-c="${cid}" ${can ? '' : 'disabled'}>Öffnen (${S.chests.kampf})</button>`
      : `<button class="btn main big" data-act="open" data-c="${cid}" ${can ? '' : 'disabled'}><span>Öffnen</span>${c.cur === 'gold' ? gold(FR.chestPrice(S, cid)) : kron(c.price)}</button>`;
    return `<article class="chest" data-key="${cid}" style="--tc:${c.color}"><div class="ch-art${can ? ' ready' : ''}"><span class="halo"></span>${FR.chestImg(cid, c.color)}<span class="gt">Elite ${pc(c.odds.E)}</span></div>
      <h3>${esc(c.name)}</h3><p class="tagline">${esc(c.text)}</p>${oddsCells(c.odds)}
      ${c.pity ? pityBar(`Garantie: spätestens bei der ${c.pity.n}. Öffnung mindestens`, c.pity, FR.pityLeft(S, cid)) : ''}
      ${btn}<button class="lnk" data-act="odds" data-c="${cid}">Alle Helden einzeln</button></article>`;
  }

  function nestCard(id) {
    const n = FR.NESTS[id], odds = FR.nestOdds(S, id), can = FR.canOpenNest(S, id);
    const btn = n.cur === 'frei' ? `<button class="btn go big" data-act="nest" data-n="${id}" ${can ? '' : 'disabled'}>Öffnen (${FR.eggTokens(S)})</button>`
      : `<button class="btn main big" data-act="nest" data-n="${id}" ${can ? '' : 'disabled'}><span>Öffnen</span>${n.cur === 'gold' ? gold(FR.nestPrice(S, id)) : kron(n.price)}</button>`;
    return `<article class="chest nest" data-key="${id}" style="--tc:${n.color}"><div class="ch-art${can ? ' ready' : ''}"><span class="halo"></span><img class="chest-art eggart" src="art/ui/ei.webp" alt=""><span class="gt">Elite ${(Math.round((odds.E || 0) * 10) / 10).toString().replace('.', ',')} %</span></div>
      <h3>${esc(n.name)}</h3><p class="tagline">${esc(n.text)}</p>${oddsCells(Object.fromEntries(Object.entries(odds).map(([k, v]) => [k, Math.round(v * 10) / 10])), 0.04)}
      ${pityBar(`Garantie: spätestens beim ${n.pity.n}. Ei mindestens`, n.pity, FR.nestPityLeft(S, id))}
      ${btn}<button class="lnk" data-act="nestinfo">Alle Begleiter</button></article>`;
  }
  // Alle Helden einer Truhe mit ihrer genauen Chance, nach Seltenheit sortiert
  function oddsSheet(cid) {
    const c = FR.CHESTS[cid], pool = FR.chestPool(cid);
    const rows = FR.TIERS.slice().reverse().filter((t) => c.odds[t.id]).map((t) => {
      const l = pool.filter((e) => e.tier === t.id);
      return `<div class="oddrow" style="--tc:${t.color}"><div class="h-row"><b>${t.name}</b><span>${pc(c.odds[t.id])}</span></div><div class="oddheroes">${l.map((e) => `<div>${mini(e.id)}<small>${esc(FR.HERO[e.id].name)}</small><em>${e.p.toFixed(2).replace('.', ',')} %</em></div>`).join('')}</div></div>`;
    }).join('');
    sheet(`<h2>${esc(c.name)}</h2><p class="small muted" style="margin:6px 0 10px">Innerhalb einer Stufe ist jeder Held gleich wahrscheinlich. Der Garantie-Zähler zählt pro Truhe und beginnt nach jedem Treffer neu. Doppelte Helden werden zu ${FR.DUPE_SHARDS} Splittern für Sterne. Die Goldtruhe wird mit der Kampagne teurer.</p>${rows}`);
  }
  function nestInfoSheet() {
    sheet(`<h2>Ei-Truhen</h2><p class="small muted" style="margin:6px 0 10px">Ei-Truhen funktionieren wie die Helden-Truhen: Die Chancen stehen auf dem Ei, die Garantie zählt pro Ei-Truhe. Jede der 5 Tierarten ist gleich wahrscheinlich. Das Ei kommt in den Stall (Tab Held): dort ausbrüten oder für Gold verkaufen.</p>
      <div class="gap">${FR.NATION_IDS.map((sp) => `<div class="petact" style="--tc:${FR.NATIONS[sp].color}">${FR.petImg(sp, 'E', 'big')}<div><b>${esc(FR.PETS[sp].name)}</b><p class="small muted">${FR.NATIONS[sp].name} · ${esc(FR.PETS[sp].text)}</p><b class="small">je 20 %</b></div></div>`).join('')}</div>`);
  }
  // Karussell: eine große Truhe pro Seite, zum Wischen; oben die Auswahl
  const carousel = (kind, ids, card, thumb) => `<div class="cpick" role="tablist">${ids.map((id) => `<button data-act="pickchest" data-c="${id}" role="tab" aria-selected="${pick[kind] === id}" style="--tc:${thumb(id)[1]}" aria-label="${esc(thumb(id)[2])}">${thumb(id)[0]}${thumb(id)[3] ? `<span class="badge">${thumb(id)[3]}</span>` : ''}</button>`).join('')}</div>
      <div class="carousel" data-kind="${kind}">${ids.map(card).join('')}</div>`;
  function alignCarousel(smooth) {
    const c = $('.carousel', main);
    if (!c) return;
    const i = [...c.children].findIndex((x) => x.dataset.key === pick[c.dataset.kind]);
    c.scrollTo({ left: Math.max(0, i) * c.clientWidth, behavior: smooth && !FR.calm() ? 'smooth' : 'instant' });
  }
  main.addEventListener('scroll', (e) => {
    const c = e.target;
    if (!c.classList || !c.classList.contains('carousel') || !c.clientWidth) return;
    const x = c.children[Math.round(c.scrollLeft / c.clientWidth)], kind = c.dataset.kind;
    if (!x || pick[kind] === x.dataset.key) return;
    pick[kind] = x.dataset.key;
    FR.buzz(6);
    main.querySelectorAll('.cpick button').forEach((b) => b.setAttribute('aria-selected', b.dataset.c === pick[kind]));
  }, true);

  function viewTruhen() {
    const eggs = FR.isUnlocked(S, 'stall');
    if (shopSub === 'eier' && !eggs) shopSub = 'helden';
    const tabs = [['helden', 'Helden', shopSub === 'helden' ? '' : S.chests.kampf + (FR.freeChestReady(S) ? 1 : 0) || '']];
    if (eggs) tabs.push(['eier', 'Eier', shopSub === 'eier' ? '' : FR.eggTokens(S) || '']);
    tabs.push(['shop', 'Shop', '']);
    return seg('ssub', tabs, shopSub) + { helden: shopHeroes, eier: shopEggs, shop: shopStore }[shopSub]();
  }
  function shopHeroes() {
    const ready = FR.freeChestReady(S);
    return `<div class="gacha"><button class="freebar${ready ? ' ready' : ''}" data-act="freechest" ${ready ? '' : 'disabled'}>${FR.chestImg('kampf')}<span class="grow">${ready ? '<b>Gratis-Kampftruhe bereit!</b>' : 'Nächste Gratis-Kampftruhe in <b data-until="' + S.freeChestAt + '"></b>'}</span>${ready ? '<span class="btn go sm">Abholen</span>' : ''}</button>
      ${carousel('helden', Object.keys(FR.CHESTS), chestCard, (id) => [FR.chestImg(id, FR.CHESTS[id].color), FR.CHESTS[id].color, FR.CHESTS[id].name, id === 'kampf' ? S.chests.kampf : ''])}</div>`;
  }
  function shopEggs() {
    return `<div class="gacha">${carousel('eier', Object.keys(FR.NESTS), nestCard, (id) => ['<img class="chest-art eggart" src="art/ui/ei.webp" alt="">', FR.NESTS[id].color, FR.NESTS[id].name, id === 'ei' ? FR.eggTokens(S) || '' : ''])}</div>`;
  }
  function shopStore() {
    return `<section class="sec">
      ${!S.bought.starter ? `<div class="card starter sec">${FR.chestImg('gS')}<div><h3>${FR.STARTER.name}</h3><p class="small">${esc(FR.STARTER.text)}</p></div>
        <button class="btn main" data-act="buy" data-p="starter">${FR.STARTER.gold} Reddit-Gold</button></div>` : ''}
      <h3 class="shead">Kronen</h3>
      <div class="packs">${FR.PACKS.map((p, i) => `<div class="pack k${i}"><span class="pile">${FR.icon('krone').repeat(Math.min(5, i + 1))}</span><span class="amt">${fmt(p.kronen)}</span><span class="small muted">${esc(p.name)}</span>
        <button class="btn main" data-act="buy" data-p="${p.id}"><b>${fmt(p.gold)}</b><small>Reddit-Gold</small></button></div>`).join('')}</div>
      <h3 class="shead">Gold und Hämmer</h3>
      <div class="packs two">${FR.GOLD_OFFERS.map((o) => `<div class="pack"><span class="amt">${FR.icon('gold')}${fmt(FR.goldOfferAmount(S, o.id))}</span><span class="small muted">${esc(o.name)} · reicht für ${o.chests} Goldtruhe${o.chests > 1 ? 'n' : ''}</span>
        <button class="btn" data-act="goldsack" data-o="${o.id}" ${S.kronen >= o.kronen ? '' : 'disabled'}>${kron(o.kronen)}</button></div>`).join('')}
        ${FR.HAMMER_OFFERS.map((o) => `<div class="pack"><span class="amt">${FR.icon('hammer')}${fmt(o.hammers)}</span><span class="small muted">${esc(o.name)} · Hämmer für den Amboss</span>
        <button class="btn" data-act="buyhammer" data-o="${o.id}" ${S.kronen >= o.kronen ? '' : 'disabled'}>${kron(o.kronen)}</button></div>`).join('')}</div>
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
    const e = r.egg, n = FR.NESTS[id], hc = tierColor(e.tier);
    summon({ name: n.name, color: hc, lvl: Math.max(0, FR.tierIdx(e.tier) - 2), art: '<img class="chest-art eggart" src="art/ui/ei.webp" alt="">' }, () => `<p class="sm-kind">${esc(n.name)}</p><div class="sm-tier" style="color:${hc}">${esc(tierName(e.tier))}</div>
        <div class="sm-pet">${FR.petImg(e.species, e.tier, 'huge')}</div>
        <h2>${esc(FR.PETS[e.species].name)}</h2><p class="muted">${FR.NATIONS[e.species].name} · ${esc(FR.PETS[e.species].text)}</p>
        ${r.isNew ? '<p class="sm-new">Neu fürs Begleiter-Buch!</p>' : ''}${r.pity ? '<p class="small" style="color:var(--gold)">Garantie eingelöst</p>' : ''}
        <p class="small muted">Das Ei liegt jetzt im Stall (Tab Held).</p>
        <div class="sm-btns">${FR.canOpenNest(S, id) ? `<button class="btn main big" data-act="nest" data-n="${id}"><span>Noch eins</span>${nestCost(id)}</button>` : ''}<div class="row"><button class="btn go" data-act="tab" data-tab="held" data-sub="begleiter">Zum Stall</button><button class="btn" data-act="closesummon">Weiter</button></div></div>`);
  }

  // Beschwörungs-Animation für einen erhaltenen Helden (Truhe oder Login-Belohnung)
  function revealHero(res, o) {
    const cid = o.again, h = FR.HERO[res.heroId], hc = tierColor(h.tier);
    const side = [res.stronger ? `<button class="btn go" data-act="champ" data-id="${res.heroId}">Als Champion</button>` : '', FR.tierIdx(h.tier) >= 4 ? `<button class="btn" data-act="share" data-k="hero" data-hero-id="${res.heroId}">Teilen</button>` : '', '<button class="btn" data-act="closesummon">Weiter</button>'].join('');
    summon({ name: o.name, color: hc, lvl: Math.max(0, FR.tierIdx(h.tier) - 2), art: FR.chestImg(o.art, o.color) }, () => `<p class="sm-kind">${esc(o.name)}</p>
        <div class="sm-tier" style="color:${hc}">${esc(tierName(h.tier))}</div>
        ${heroCard(res.heroId, { noTeam: true, noUp: true, big: true })}
        <h2>${esc(h.name)}</h2><p class="muted">${esc(h.title)} · ${FR.NATIONS[h.nation].name} · ${FR.ROLES[h.role].name}</p>
        <p class="sm-new">${res.isNew ? 'Neuer Held!' : 'Doppelt: +' + res.shards + ' Splitter'}</p>
        ${res.pity ? '<p class="small" style="color:var(--gold)">Garantie eingelöst</p>' : ''}
        ${res.stronger ? '<p class="small" style="color:var(--gold)">Stärker als dein Champion!</p>' : ''}
        <div class="sm-btns">${cid && FR.canOpenChest(S, cid) ? `<button class="btn main big" data-act="open" data-c="${cid}"><span>Noch eine</span>${chestCost(cid)}</button>` : ''}<div class="row">${side}</div></div>`);
  }
  // Gemeinsamer Ablauf: Truhe fällt herein, lädt sich auf (Licht wechselt zur Farbe der Seltenheit), bricht auf, Fund erscheint.
  // Je seltener der Fund (o.lvl 0 bis 4), desto länger und prächtiger. Antippen überspringt das Aufladen.
  function summon(o, card) {
    const old = $('#summon');
    if (old) old.remove();
    const ov = document.createElement('div'), wait = 1050 + o.lvl * 170;
    ov.id = 'summon';
    ov.className = 'summon lv' + o.lvl;
    ov.style.setProperty('--c', o.color);
    ov.style.setProperty('--w', wait + 'ms');
    const n = (c, f) => Array.from({ length: c }, (_, i) => f(i)).join('');
    const shards = n(14 + o.lvl * 4, (i) => `<i style="--a:${(i * 360) / (14 + o.lvl * 4) + Math.random() * 12}deg;--r:${110 + Math.random() * 90}px;--d:${(Math.random() * 0.15).toFixed(2)}s"></i>`);
    const pull = n(18, () => `<i style="--a:${(Math.random() * 360).toFixed(0)}deg;--r:${130 + Math.random() * 110}px;--d:${(0.15 + Math.random() * 0.7).toFixed(2)}s"></i>`);
    ov.innerHTML = `<div class="sm-stage"><div class="sm-glow"></div><div class="sm-pull">${pull}</div><div class="sm-pillar"></div><div class="sm-chest">${o.art}</div><div class="sm-shards">${shards}</div></div><div class="sm-flash"></div><p class="sm-hint">${esc(o.name)}</p>`;
    app.appendChild(ov);
    FR.sfx && FR.sfx.play('charge');
    FR.buzz([15, 200, 15, 160, 20, 120, 25]);
    let shown = false;
    const t1 = setTimeout(burst, wait);
    function burst() {
      if (ov.classList.contains('burst')) return;
      ov.classList.add('burst');
      FR.sfx && FR.sfx.play('reveal', o.lvl);
      FR.buzz(o.lvl >= 2 ? [40, 50, 40, 50, 90] : 40);
      setTimeout(show, 420);
    }
    function show() {
      if (shown || !ov.isConnected) return;
      shown = true;
      ov.classList.add('shown');
      ov.innerHTML = `${o.lvl ? '<div class="rays"></div>' : ''}<div class="sm-card">${card()}</div>`;
      const nw = $('.sm-new', ov); // neue Kampfkraft als Zeile unter dem Fund
      if (nw && +ov.dataset.pw > 0) nw.insertAdjacentHTML('afterend', `<p class="sm-pw">Kampfkraft +${fmt(+ov.dataset.pw)}</p>`);
      if (o.lvl >= 1) { const r = ov.getBoundingClientRect(); FR.sparkle(r.left + r.width / 2, r.top + r.height * 0.42, o.color, 12 + o.lvl * 8, r.width * 0.42, ov); }
    }
    ov.addEventListener('click', () => { clearTimeout(t1); burst(); });
  }

  // ---------- Bündnis ----------
  // ---------- Gemeinschaft ----------
  let commSub = 'ziel';
  const COMM_TABS = [['ziel', 'Ziel'], ['freunde', 'Freunde'], ['neues', 'Neues'], ['buendnis', 'Bündnis']];
  const ago = (t) => { const m = Math.max(0, Math.round((now() - t) / 60000)); return m < 1 ? 'gerade' : m < 60 ? 'vor ' + m + ' Min' : 'vor ' + Math.round(m / 60) + ' Std'; };
  function viewGemeinschaft() {
    const c = FR.comm(S);
    const chips = seg('csub', COMM_TABS.map(([id, l]) => [id, l, id !== commSub && id === 'freunde' && c.friends.some((f) => f.giftIn) ? '!' : '']), commSub);
    let body = '';
    if (commSub === 'ziel') {
      const g = FR.commGoal(S), tot = FR.commTotal(S), pct = Math.min(100, (tot / FR.COMM_TARGET) * 100), okMin = c.pts >= FR.COMM_MIN;
      const miles = FR.COMM_MILES.map((m, i) => { const got = c.claimed.includes(i), ready = !got && okMin && pct >= m.pct;
        return `<button class="${got ? 'got' : ready ? 'ready' : ''}${pct >= m.pct ? ' hit' : ''}" data-act="cmile" data-i="${i}" ${ready ? '' : 'disabled'}><i></i>${FR.chestImg(['kampf', 'gold', 'gS', 'gSS'][i] || 'kampf')}<b>${m.pct} %</b><span class="small">${got ? 'Abgeholt' : esc(m.text)}</span></button>`; }).join('');
      body = `<section class="bosscard goal sec"><div class="gbanner" style="background-image:url(art/bg/${g.nation || 'frost'}.webp)"><h2>${esc(g.name)}</h2><span class="small">Endet in <b data-until="${FR.weekEnd(now())}"></b></span></div>
        <p class="muted" style="margin:4px 0 10px">${esc(g.text)} Das ganze Subreddit kämpft gemeinsam. Jeder bekommt die Belohnungen, die die Gemeinschaft erreicht.</p>
        <div class="h-row" style="margin:8px 0 4px"><b>${fmt(tot)} / ${fmt(FR.COMM_TARGET)}</b><b>${pct.toFixed(1).replace('.', ',')} %</b></div>
        <div class="bar hp"><i style="width:${pct}%"></i></div>
        <p class="small" style="margin-top:8px">Dein Beitrag diese Woche: <b>${fmt(c.pts)}</b> Punkte ${okMin ? '' : `<span class="muted">(ab ${FR.COMM_MIN} kannst du Belohnungen abholen)</span>`}</p>
        <div class="miles">${miles}</div>
        <p class="small muted" style="margin-top:8px">Punkte: Sieg 10, Bündnis-Boss 10, Arena 10, Truhe 5, Bauen 5, Hammerschlag 1, Heldenstufe 1.</p></section>`;
    } else if (commSub === 'freunde') {
      const sug = FR.friendSuggestions(S), giftsIn = c.friends.filter((f) => f.giftIn).length, canInv = S.alliance && FR.allyCan(S, 'accept');
      const fr = c.friends.map((f) => `<div class="frow">${avatarOf(f.name, f.champ)}<div class="grow"><b>${esc(f.name)}</b><span class="small muted">${esc(FR.HERO[f.champ].name)} · ${FR.tier(FR.HERO[f.champ].tier).name}</span></div>
        ${f.giftIn ? `<button class="btn go sm" data-act="gtake" data-n="${esc(f.name)}" ${c.giftsGot < FR.GIFT_GOT_MAX ? '' : 'disabled'}>${FR.icon('hammer')}+${FR.GIFT_HAMMERS}</button>` : ''}
        <button class="btn sm" data-act="gsend" data-n="${esc(f.name)}" ${f.sent ? 'disabled' : ''}>${f.sent ? 'Gesendet' : 'Schenken'}</button>
        <button class="btn blue sm" data-act="borrow" data-n="${esc(f.name)}" ${c.borrowDay === S.day ? 'disabled' : ''}>Leihen</button>
        ${canInv && !S.alliance.roster.some((m) => m.name === f.name) ? `<button class="btn sm" data-act="invite" data-n="${esc(f.name)}">Einladen</button>` : ''}</div>`).join('');
      body = `<section class="card sec"><div class="h-row"><h3>Freunde ${c.friends.length}/${FR.FRIEND_MAX}</h3><span class="small muted">Geschenke heute ${c.giftsGot}/${FR.GIFT_GOT_MAX}</span></div>
        <div class="row wrap" style="margin:8px 0"><button class="btn main" data-act="gsendall" ${c.friends.some((f) => !f.sent) ? '' : 'disabled'}>Allen schenken</button><button class="btn go" data-act="gtakeall" ${giftsIn && c.giftsGot < FR.GIFT_GOT_MAX ? '' : 'disabled'}>Alle abholen (${giftsIn})</button></div>
        ${c.borrow ? `<p class="small" style="color:var(--gold)">${esc(c.borrow.name)} leiht dir ${esc(FR.HERO[c.borrow.champ].name)}: kämpft im nächsten Kampagnenkampf mit.</p>` : ''}
        <div class="gap">${fr || '<p class="muted small">Noch keine Freunde. Füge unten jemanden hinzu.</p>'}</div>
        <p class="small muted" style="margin-top:8px">Schenken kostet nichts: Jeder Freund bekommt ${FR.GIFT_HAMMERS} Hämmer, und oft schenken sie zurück. Einmal am Tag kannst du dir einen Champion eines Freundes für einen Kampf leihen.</p></section>
        <section class="card sec"><h3 style="margin-bottom:8px">Vorschläge</h3><div class="gap">${sug.map((x) => `<div class="frow">${avatarOf(x.name, x.champ)}<div class="grow"><b>${esc(x.name)}</b><span class="small muted">${esc(FR.HERO[x.champ].name)}</span></div><button class="btn go sm" data-act="addfriend" data-n="${esc(x.name)}" ${c.friends.length < FR.FRIEND_MAX ? '' : 'disabled'}>Hinzufügen</button></div>`).join('')}</div></section>`;
    } else if (commSub === 'neues') {
      body = `<section class="card sec"><div class="h-row"><h3>Aus dem Subreddit</h3><button class="btn main sm" data-act="share" data-k="progress">Fortschritt teilen</button></div>
        <div class="gap" style="margin-top:8px">${FR.feed(S).map((p) => `<div class="post${p.mine ? ' me' : ''}"><div class="h-row"><span class="who">${avatarOf(p.who)}<b>u/${esc(p.who === 'Du' ? 'du' : p.who)}</b></span><span class="small muted">${ago(p.at)}</span></div><p>${esc(p.text)}</p>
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
    ${apps.length ? `<section class="card sec"><h3 style="margin-bottom:8px">Bewerbungen</h3><div class="gap">${apps.map((x) => `<div class="frow">${avatarOf(x.name, x.champ)}<div class="grow"><b>${esc(x.name)}</b></div><button class="btn go sm" data-act="app" data-n="${esc(x.name)}" data-y="1">Annehmen</button><button class="btn sm" data-act="app" data-n="${esc(x.name)}" data-y="0">Ablehnen</button></div>`).join('')}</div></section>` : ''}
    ${help.length ? `<section class="card sec"><div class="h-row"><h3>Hilfe für andere</h3><span class="small muted">${c.helped}/${FR.HELP_MAX} heute</span></div><div class="gap" style="margin-top:8px">${help.map((h) => `<div class="frow"><div class="grow"><b>${esc(h.who)}</b><span class="small muted">${esc(h.what)} Stufe ${h.lvl}</span></div><button class="btn blue sm" data-act="helpm" data-i="${h.id}" ${c.helped < FR.HELP_MAX ? '' : 'disabled'}>Helfen ${FR.icon('hammer')}+1</button></div>`).join('')}</div></section>` : ''}
    <section class="card sec"><h3 style="margin-bottom:8px">Mitglieder und Ränge</h3><div class="list">${byRank.map((m) => `<div class="lrow mrow${m.me ? ' me' : ''}"><span class="rk rk-${m.rank}">${FR.rankName(m.rank)}</span><span class="n">${avatarOf(m.name, m.champ)}<span>${esc(m.name)}</span></span><span class="small">${fmt(m.dmg)}</span>${ctl(m)}</div>`).join('')}</div>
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
  const lbRow = (m) => `<div class="lrow${m.me ? ' me' : ''}${m.rank <= 3 ? ' top' + m.rank : ''}"><b>${m.rank}</b><span class="n">${avatar(m.pic, FR.ranks(S).of[m.name].rank)}<span>${esc(m.name)}</span></span><span>${fmt(m.v)}</span></div>`;
  // Fenster „Rangliste“: eigenes Profil, Siegertreppe, danach alle Spieler nach Kampfkraft
  function rankSheet() {
    const b = FR.ranks(S), me = b.me, up = b.rows[me.rank - 2];
    const pod = [1, 0, 2].map((i) => b.rows[i]).map((m) => `<div class="pod p${m.rank}${m.me ? ' me' : ''}">${avatar(m.pic, m.rank)}<b>${esc(m.name)}</b><span>${fmt(m.v)}</span><i>${m.rank}</i></div>`).join('');
    sheet(`<h2>Rangliste</h2><p class="small muted">Alle Spieler, geordnet nach Kampfkraft</p>
      <div class="card mycard">${avatar(me.pic, me.rank, 'xl')}<div class="grow"><b class="big">Platz ${me.rank} <small>von ${b.total}</small></b>
        <p class="small muted">${up ? `Bis Platz ${up.rank}: ${fmt(up.v - me.v + 1)} Kampfkraft` : 'Niemand ist vor dir.'}</p>
        <div class="row wrap"><button class="btn sm main" data-act="picsheet">Profilbild ändern</button><button class="btn sm" data-act="share" data-k="rank" data-rank="${me.rank}">Teilen</button></div></div></div>
      <div class="podium">${pod}</div>
      <div class="list ranks">${b.rows.slice(3).map(lbRow).join('')}</div>
      <p class="small muted" style="margin-top:10px">Die ersten drei tragen überall im Spiel einen goldenen, silbernen oder bronzenen Rahmen.</p>
      <p class="small muted" style="margin-top:6px">Im Prototyp sind die anderen ${b.total - 1} Spieler simuliert. In der Reddit-Version stehen hier alle echten Spieler.</p>`, { ranks: true });
  }
  // Profilbild wählen: Helden aus der Sammlung oder Begleiter aus dem Begleiter-Buch
  function picSheet() {
    const cur = FR.prof(S).pic ? FR.picKey(FR.profPic(S)) : 'auto', me = FR.ranks(S).me, c = FR.picChoices(S);
    const cell = (p, key, label) => `<button class="pic${key === cur ? ' on' : ''}" data-act="setpic" data-p="${key}" aria-pressed="${key === cur}">${avatar(p)}<small>${esc(label)}</small></button>`;
    const petLabel = (p) => FR.PETS[p.species].name;
    sheet(`<h2>Profilbild</h2>
      <div class="mypic">${avatar(me.pic, me.rank, 'xxl')}<p class="small muted">So sehen dich die anderen Spieler.</p></div>
      <div class="card"><h3>Rahmen</h3><div class="frames">${[1, 2, 3].map((n) => `<div class="${me.rank === n ? 'on' : ''}">${avatar(me.pic, n, 'lg')}<b>Platz ${n}</b></div>`).join('')}</div>
        <p class="small muted center">${me.rank <= 3 ? `Du trägst gerade: ${FRAME[me.rank]}` : `Du bist auf Platz ${me.rank}. Ab Platz 3 bekommst du einen Rahmen.`}</p></div>
      <h3 style="margin:16px 0 8px">Champions</h3><div class="pics">${cell({ k: 'hero', id: S.champ }, 'auto', 'Auto')}${c.heroes.map((p) => cell(p, FR.picKey(p), FR.HERO[p.id].name)).join('')}</div>
      <p class="small muted" style="margin-top:6px">Auto zeigt immer deinen aktuellen Champion.</p>
      <h3 style="margin:16px 0 8px">Begleiter</h3>${c.pets.length ? `<div class="pics">${c.pets.map((p) => cell(p, FR.picKey(p), petLabel(p))).join('')}</div>` : '<p class="small muted">Noch keine Begleiter. Brüte im Stall ein Ei aus, dann kannst du das Tier hier wählen.</p>'}
      <button class="btn big" style="margin-top:16px" data-act="ranks">Zur Rangliste</button>`, { pic: true });
  }
  function viewArena() {
    arenaOpps = FR.arenaOpponents(S);
    const def = S.arena.defense || FR.ArenaServer.publish(S);
    const rank = FR.arenaRank(S.arena.rating);
    const lb = FR.RankServer.board(S, 'arena');
    const rows = lb.rows.slice(0, 10).map(lbRow).join('') + (lb.me.rank > 10 ? '<div class="lgap">…</div>' + lbRow(lb.me) : '');
    return `
    <section class="rankhead sec"><div class="medal r-${rank.toLowerCase()}">${FR.icon('arena')}</div><div class="grow"><small>${rank}</small><h2>${S.arena.rating}</h2><p class="small muted">${S.arena.wins} Siege</p></div>
      <div class="tix" aria-label="${S.arena.tickets} / ${FR.BAL.arenaTickets} Kämpfe heute"><span>${Array.from({ length: FR.BAL.arenaTickets }, (_, i) => `<i class="${i < S.arena.tickets ? 'on' : ''}">${FR.icon('kampf')}</i>`).join('')}</span><small>Kämpfe heute</small></div></section>
    <section class="sec"><div class="gap">
      ${arenaOpps.map((o, i) => { const d = o.power / FR.teamPower(S), lead = o.ids[0];
        return `<div class="opp" style="--nc:${(FR.NATIONS[(FR.HERO[lead] || {}).nation] || {}).color || 'var(--gold)'}"><span class="oppart" style="background-image:url(art/bg/${(FR.HERO[lead] || { nation: 'eisen' }).nation}.webp)"><img src="art/sprites/${lead}.webp" alt=""></span>
        <div class="oppinfo"><b class="oppn">${(FR.playerCard(S, o.name) || {}).rank <= 3 ? avatarOf(o.name, lead) : ''}${esc(o.name)}</b><span class="small muted">Wertung ${o.rating}</span><span class="opw"><b class="pw ${d <= 1 ? 'hi' : 'lo'}">${fmt(o.power)}</b><em class="${d <= 0.85 ? 'hi' : d <= 1.1 ? '' : 'lo'}">${d <= 0.85 ? 'Leicht' : d <= 1.1 ? 'Ebenbürtig' : 'Schwer'}</em></span></div>
        <button class="btn red" data-act="arena" data-i="${i}" ${S.arena.tickets > 0 ? '' : 'disabled'}>Angreifen</button></div>`; }).join('')}
    </div></section>
    <section class="card sec defbox">${mini(def.side.units[0].heroId, true)}<div class="grow"><h3>Deine Verteidigung</h3><p class="small muted">Kampfkraft ${fmt(def.power)} · kämpft für dich, auch wenn du offline bist.</p></div><button class="btn sm" data-act="defense">Aktualisieren</button></section>
    <section class="card sec"><div class="h-row"><h3>Arena-Wertung</h3><button class="btn sm" data-act="ranks">Zur Rangliste</button></div>
      <div class="list">${rows}</div>
      <p class="small muted" style="margin-top:8px">Im Prototyp sind die anderen Spieler simuliert. In der Reddit-Version sind es echte Spieler, und du kämpfst gegen ihre gespeicherten Champions.</p></section>`;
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
    sheet(`<h2>Täglich</h2>${claimAllBtn()}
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
      <div class="card" style="margin-top:12px"><div class="row"><span class="grow"><h3>Ton</h3><p class="small muted">Schaltet Klänge und Musik zusammen</p></span><button class="btn" data-act="sound">${FR.icon(FR.sfx.muted ? 'stumm' : 'ton')} ${FR.sfx.muted ? 'Aus' : 'An'}</button></div></div>
      <div class="card" style="margin-top:12px"><div class="row"><span class="grow"><h3>Musik</h3><p class="small muted">Ruhig im Menü, treibend im Kampf</p></span><button class="btn" data-act="musik" ${FR.sfx.muted ? 'disabled' : ''}>${FR.music.on && !FR.sfx.muted ? 'An' : 'Aus'}</button></div></div>
      ${FR.haptic.can ? `<div class="card" style="margin-top:12px"><div class="row"><span class="grow"><h3>Vibration</h3><p class="small muted">Kurzes Feedback beim Tippen und bei Treffern</p></span><button class="btn" data-act="haptik">${FR.haptic.on ? 'An' : 'Aus'}</button></div></div>` : ''}
      <div class="card" style="margin-top:12px"><h3>Spielstand</h3>
        ${confirmReset ? '<p style="margin:8px 0">Wirklich alles löschen und neu beginnen?</p><div class="row"><button class="btn red" data-act="reset2">Ja, löschen</button><button class="btn" data-act="settings">Abbrechen</button></div>'
          : '<button class="btn red" style="margin-top:8px" data-act="reset">Neu beginnen</button>'}</div>`, { settings: confirmReset ? 2 : 1 });
  }

  // ---------- Dialog-Rahmen ----------
  let sheetCtx = null;
  function sheet(html, ctx) {
    ctx = ctx || {};
    const key = JSON.stringify(ctx), old = $('#sheet');
    // Dasselbe Fenster mit neuem Inhalt: nur ersetzen, Scrollstand bleibt, keine neue Animation
    if (old && key !== '{}' && old.dataset.k === key) { FR.morph($('.sheet-in', old), html); sheetCtx = ctx; return; }
    const again = !!old;
    closeSheet(true);
    sheetCtx = ctx;
    const bg = document.createElement('div');
    bg.className = 'sheet-bg' + (again ? ' again' : '');
    bg.id = 'sheet';
    bg.dataset.k = key;
    bg.innerHTML = `<div class="sheet${ctx.light ? ' light' : ''}" role="dialog" aria-modal="true"><span class="grip"></span><button class="x" data-act="close" aria-label="Schließen">${FR.icon('schliessen')}</button><div class="sheet-in">${html}</div></div>`;
    bg.addEventListener('click', (e) => { if (e.target === bg) closeSheet(); });
    app.appendChild(bg);
    const box = bg.firstChild;
    FR.swipeClose(box, $('.sheet-in', box), () => closeSheet());
    if (!again && FR.sfx) FR.sfx.play('open');
  }
  // Schließen: das Fenster gleitet nach unten weg (instant = sofort, z. B. weil ein anderes folgt)
  function closeSheet(instant) {
    const s = $('#sheet'), wasAway = sheetCtx && sheetCtx.away;
    sheetCtx = null;
    if (!s) return;
    s.removeAttribute('id');
    if (instant === true || FR.calm()) s.remove();
    else { s.classList.add('closing'); setTimeout(() => s.remove(), 200); }
    if (instant !== true && !battleOpen) { renderNav(); paint(); setTimeout(showAway, 260); }
    if (instant !== true && wasAway && !S.login.claimed) setTimeout(() => { if (!$('#sheet') && !$('#summon') && !battleOpen) questSheet(); }, 900);
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !battleOpen) { const o = $('#summon.shown'); if (o) o.remove(); else closeSheet(); }
  });
  function refreshSheet() {
    if (!sheetCtx) return;
    if (sheetCtx.hero) heroSheet(sheetCtx.hero);
    else if (sheetCtx.quests) questSheet();
    else if (sheetCtx.anvil) anvilSheet();
    else if (sheetCtx.pass) passSheet();
    else if (sheetCtx.event) eventSheet();
    else if (sheetCtx.daily) dailySheet();
    else if (sheetCtx.ach) achSheet();
    else if (sheetCtx.ranks) rankSheet();
  }

  // ---------- Kampfansicht ----------
  const BG_OF_CHAPTER = (n) => FR.NATION_IDS[Math.floor((n - 1) / 10) % 5];
  function runBattle(battle, kind, onEnd) {
    battleOpen = true;
    closeSheet(true);
    $('#toasts').textContent = '';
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
        <div class="tug${boss ? ' solo' : ''}"><i class="a"><b></b></i>${boss ? '' : '<i class="b"><b></b></i>'}</div>
      </div>
      <div class="arena">
        <div class="world" style="background-image:url(art/bg/${bgN}.webp)"></div>
        <div class="units"></div><div class="fx"></div>
        ${kind === 'boss' || kind === 'daily' ? '<div class="bossdmg"><small>Schaden</small><b id="bdmg">0</b></div>' : ''}
      </div>
      <div class="bfoot">
        <div class="pts n${mine.length}">${mine.map((u, i) => `<div class="pt${i ? ' side' : ' lead'}" data-k="${u.key}" style="--tc:${tierColor(u.tier)}"><span class="face">${faceOf(u)}</span><div class="ptb"><b class="ptn">${esc(u.isPet ? u.name : (FR.HERO[u.heroId] || u).name)}</b><i class="hp"><b></b><em></em></i><i class="en"><b></b></i></div></div>`).join('')}</div>
        <div class="bctl"><div class="speed">${[1, 2, 4].map((x) => `<button data-sp="${x}" aria-pressed="${x === battleSpeed}">${x}×</button>`).join('')}</div>
        ${kind === 'stage' ? `<button class="btn ghost bauto${autoFight ? ' on' : ''}" id="bauto" aria-pressed="${autoFight}">Auto ${autoFight ? 'an' : 'aus'}</button>` : ''}
        <button class="btn ghost" id="bskip">Überspringen</button></div>
      </div>`;
    app.appendChild(el);
    const lead = kind === 'stage' && FR.isBossStage(S.stage) ? FR.stageEnemies(S.stage) : null;
    FR.music.set(boss || lead ? 'boss' : 'kampf', bgN);
    const view = FR.battleStage($('.arena', el), battle);
    const lazy = (ms) => { if (view.puppen) view.puppen.lazy = ms; }; // verdeckte Kämpfer seltener zeichnen: Mindestabstand zweier Bilder
    const pts = {};
    mine.forEach((u) => (pts[u.key] = el.querySelector(`.pt[data-k="${u.key}"]`)));
    let speed = battleSpeed, last = 0, acc = 0, finished = false, raf = 0;
    if (speed !== 1) view.setSpeed(speed);
    const ab = $('#bauto', el);
    if (ab) ab.addEventListener('click', () => { autoFight = !autoFight; ab.classList.toggle('on', autoFight); ab.setAttribute('aria-pressed', autoFight); ab.textContent = 'Auto ' + (autoFight ? 'an' : 'aus'); });
    el.querySelectorAll('[data-sp]').forEach((b) => b.addEventListener('click', () => {
      speed = +b.dataset.sp;
      battleSpeed = speed;
      view.setSpeed(speed);
      el.querySelectorAll('[data-sp]').forEach((x) => x.setAttribute('aria-pressed', x === b));
      FR.buzz(8);
    }));
    $('#bskip', el).addEventListener('click', () => { if (finished) return; battle.runToEnd(); view.tally(battle.events); battle.events = []; view.settle(); draw(); end(); const li = $('.leadin', el); if (li) li.click(); });
    $('#bsnd', el).addEventListener('click', (e) => { const m = FR.sfx.toggle(); e.currentTarget.innerHTML = FR.icon(m ? 'stumm' : 'ton'); });

    // Gesamtleben beider Seiten oben, wie bei einem Tauziehen
    const tug = [...el.querySelectorAll('.tug b')];
    const share = (side) => { const l = battle.sides[side]; return Math.max(0, (l.reduce((a, u) => a + view.life(u), 0) / l.reduce((a, u) => a + u.maxHp, 0)) * 100); };
    function draw() {
      view.draw();
      tug.forEach((b, i) => (b.style.width = share(i) + '%'));
      for (const u of mine) {
        const p = pts[u.key];
        const hp = view.life(u);
        p.querySelector('.hp b').style.width = (hp / u.maxHp) * 100 + '%';
        p.querySelector('.hp em').textContent = fmt(hp);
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
      if (battle.done) {
        const won = kind === 'boss' || kind === 'daily' || battle.winner === 0;
        // Erst den letzten Schlag und den Sturz zeigen, dann jubeln, dann das Ergebnis
        const rest = view.rest(), t0 = performance.now();
        setTimeout(() => { if (!finished) view.cheer(won); }, rest + 480 / Math.min(speed, 2));
        setTimeout(end, rest + 1500 / Math.min(speed, 2.5));
        const tail = () => { if (finished || !el.isConnected) return; draw(); if (performance.now() - t0 < rest + 400) requestAnimationFrame(tail); };
        tail();
        return;
      }
      raf = requestAnimationFrame(frame);
    }
    function end() {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf);
      adopt();
      const res = onEnd(battle);
      save();
      warm();
      setTimeout(() => showResult(res), 350);
    }
    function showResult(res) {
      const win = res.win;
      lazy(48);
      const box = document.createElement('div');
      box.className = 'result ' + (win ? 'win' : 'lose');
      const score = (u) => { const st = view.stats[u.key] || { dmg: 0, heal: 0 }; return st.dmg + st.heal; };
      const top = Math.max(1, ...mine.map(score));
      const mvp = mine.slice().sort((a, b) => score(b) - score(a))[0];
      const mst = view.stats[mvp.key] || { dmg: 0, heal: 0 };
      const mh = mvp.isPet ? { name: mvp.name, tier: mvp.tier } : FR.HERO[mvp.heroId];
      const mimg = mvp.isPet ? `art/sprites/${mvp.heroId}.webp` : FR.heroImg(mvp.heroId, mvp.look);
      box.innerHTML = `${win ? '<div class="rays"></div>' : ''}<div class="rbox">
        <div class="rtitle">${res.title}</div>
        <div class="mvp" style="--tc:${tierColor(mh.tier)}"><img src="${mimg}" alt=""><div><small>Bester Kämpfer</small><b>${esc(mh.name)}</b><span>${fmt(mst.dmg)} Schaden${mst.heal ? ' · ' + fmt(mst.heal) + ' Heilung' : ''}</span></div></div>
        ${mine.length > 1 ? `<div class="dbars">${mine.map((u, i) => `<div class="db${u.alive ? '' : ' down'}" style="--d:${0.25 + i * 0.08}s"><span class="face" style="border-color:${tierColor(u.tier)}">${faceOf(u)}</span><i><b style="--w:${((score(u) / top) * 100).toFixed(1)}%"></b></i><em>${fmt(score(u))}</em></div>`).join('')}</div>` : ''}
        <div class="rbody">${res.body}</div>
        <div class="rbtns">${res.next ? `<button class="btn main big" id="bnext">${res.next}</button>` : ''}<div class="row">${res.share ? '<button class="btn" id="bshare">Teilen</button>' : ''}<button class="btn" id="bclose">Zurück</button></div></div></div>`;
      el.appendChild(box);
      box.querySelectorAll('.loot > *').forEach((n, i) => (n.style.animationDelay = 0.7 + i * 0.18 + 's'));
      FR.music.duck(true);
      FR.sfx && FR.sfx.play(win ? 'win' : 'lose');
      FR.buzz(win ? [20, 60, 20, 60, 50] : 80);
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
          p.innerHTML = '<span>Auto-Kampf: nächste Stufe gleich …</span><button class="btn ghost" id="bstop">Stopp</button><i class="abar"></i>';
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
    const go = () => { if (!finished) view.intro(() => { if (!finished) raf = requestAnimationFrame(frame); }); };
    if (lead) { lazy(300); leaderIntro($('.arena', el), lead, speed, () => { lazy(0); go(); }); } else go();
  }
  // Auftritt eines Anführers: großes Bild, Name, Eigenschaft und Konter. Antippen überspringt ihn.
  function leaderIntro(arena, side, speed, done) {
    const u = FR.leaderOf(S.stage), t = side.trait, n = FR.NATIONS[u.nation], e = document.createElement('div'), calm = FR.calm();
    const ms = autoFight || speed >= 4 ? 1000 : speed >= 2 ? 1500 : 2300;
    e.className = 'leadin' + (calm ? ' calm' : '');
    e.style.setProperty('--nc', n.color);
    e.style.setProperty('--ms', ms + 'ms');
    e.innerHTML = `<div class="li-bg"></div><div class="li-fig"><img src="art/sprites/${u.id}.webp" alt="" draggable="false"></div>
      <div class="li-txt"><small>Anführer · Kapitel ${Math.floor((S.stage - 1) / 10) + 1}</small><h2>${esc(u.name)}</h2><b class="li-title">${esc(u.title)}</b><span class="li-nat">${FR.nationBadge(u.nation, 'sm')}${esc(n.name)}</span>
      ${t ? `<div class="li-trait"><b>${esc(t.name)}</b><p>${esc(t.text)}</p><p><b>Konter:</b> ${esc(t.counter)}</p></div>` : ''}</div>`;
    arena.appendChild(e);
    FR.sfx && FR.sfx.play('boss');
    FR.buzz([30, 220, 50]);
    let over = false;
    const end = () => { if (over) return; over = true; clearTimeout(tm); e.classList.add('out'); setTimeout(() => e.remove(), calm ? 0 : 220); done(); };
    const tm = setTimeout(end, ms);
    e.addEventListener('click', end);
  }

  // Neu freigeschaltete Bereiche nach einem Sieg
  function unlockBox(before) {
    const fresh = FR.UNLOCKS.filter((u) => !before.includes(u.id) && FR.isUnlocked(S, u.id));
    return fresh.map((u) => `<div class="unlock"><span class="ui">${FR.icon(u.icon || (TABS.find((t) => t[0] === u.id) || [0, 0, 'stern'])[2])}</span><div><small>Neu freigeschaltet</small><b>${esc(u.name)}</b><p>${esc(u.text)}</p></div></div>`).join('');
  }
  const unlockedIds = () => FR.UNLOCKS.filter((u) => FR.isUnlocked(S, u.id)).map((u) => u.id);

  // Derselbe Kampf wurde inzwischen in einem anderen Fenster gewertet: nicht noch einmal zählen
  const counted = () => ({ win: false, title: 'Schon gewertet', next: null, body: '<p>Diesen Kampf hast du schon in einem anderen Fenster gemacht.</p>' });

  function fightStage() {
    if (battleOpen) return;
    const b = FR.fightStage(S), stage = S.stage;
    const before = unlockedIds();
    runBattle(b, 'stage', (battle) => {
      if (S.stage !== stage) return counted();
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
        next: 'Zum Helden', onNext: () => { tab = 'held'; heldSub = 'champion'; render(); } };
    });
  }
  // Nach einer Freischaltung zum neuen Bereich: eigener Reiter oder das passende Fenster
  function goUnlock(id) {
    const open = { pass: passSheet, ereignis: eventSheet, tagesboss: dailySheet }[id];
    tab = VIEWS[id] ? id : id === 'stall' ? 'held' : 'kampf';
    if (id === 'stall') heldSub = 'begleiter';
    render();
    if (open) open();
  }
  function fightBoss() {
    if (!S.alliance || S.alliance.attempts <= 0 || battleOpen) return;
    const b = FR.bossBattle(S);
    runBattle(b, 'boss', (battle) => {
      if (!S.alliance || S.alliance.attempts <= 0) return counted();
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
      if (S.arena.tickets <= 0) return counted();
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
    tab: (d) => {
      if (tab === d.tab && !d.sub) main.scrollTo({ top: 0, behavior: 'smooth' }); // noch einmal auf den Reiter: nach oben
      tab = d.tab;
      if (d.sub && tab === 'held') heldSub = d.sub;
      if (d.sub && tab === 'truhen') shopSub = d.sub;
      revealQ = []; closeSheet(); const so = $('#summon'); if (so) so.remove(); render();
    },
    hsub: (d) => { heldSub = d.s; },
    ssub: (d) => { shopSub = d.s; },
    pickchest: (d) => { pick[shopSub] = d.c; alignCarousel(true); },
    odds: (d) => oddsSheet(d.c),
    nestinfo: () => nestInfoSheet(),
    trait: () => traitSheet(),
    unlockinfo: (d) => unlockSheet(d.id),
    musik: () => { FR.music.toggle(); settingsSheet(false); },
    ranks: () => rankSheet(),
    picsheet: () => picSheet(),
    setpic: (d) => { if (d.p === 'auto') FR.prof(S).pic = null; else FR.setPic(S, d.p); picSheet(); },
    claimall: () => { const r = FR.claimAll(S); if (r.n) claimSheet(r); },
    showheroes: () => { revealQ = claimed.slice(); claimed = []; closeSheet(true); nextReveal(); },
    awaytake: () => { const r = FR.awayCollect(S); if (r.chest) toast('Gratis-Kampftruhe erhalten!'); closeSheet(); },
    haptik: () => { FR.haptic.toggle(); settingsSheet(false); },
    fight: fightStage,
    collect: () => { FR.collectMine(S); },
    hero: (d) => heroSheet(d.id),
    lvl: (d) => { if (FR.levelUp(S, d.id)) { levelFx(); refreshSheet(); } },
    lvlmax: (d) => { let n = 0; while (FR.levelUp(S, d.id)) n++; if (n) { toast(FR.HERO[d.id].name + ' +' + n + ' Stufen'); levelFx(); } refreshSheet(); },
    star: (d) => { if (FR.starUp(S, d.id)) { levelFx(); toast('Neuer Stern für ' + FR.HERO[d.id].name + '!'); refreshSheet(); } },
    champ: (d) => { if (FR.setChamp(S, d.id)) { toast(FR.HERO[d.id].name + ' ist jetzt dein Champion!'); const o = $('#summon'); if (o) o.remove(); closeSheet(); nextReveal(); } },
    forge: () => { stopAutoForge(); doForge(); },
    forgeauto: () => { if (autoForge) stopAutoForge(); else startAutoForge(); },
    autostop: (d) => { S.autoStop = d.t; refreshSheet(); },
    autofight: () => { autoFight = !autoFight; toast(autoFight ? 'Auto-Kampf an: Nach jedem Sieg geht es weiter, bis du verlierst.' : 'Auto-Kampf aus'); if (autoFight) setTimeout(fightStage, 250); },
    equip: () => { const it = S.pending; const r = FR.equipPending(S); if (r) { closeSheet(); gearFlash(it); } },
    sell: () => { FR.sellPending(S); closeSheet(); },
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
    closesummon: () => { const o = $('#summon'); if (o) o.remove(); nextReveal(); },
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
    chat: () => { if (FR.chatSend(S, $('#chatin').value)) setTimeout(() => { if (tab === 'gemeinschaft' && commSub === 'buendnis' && !battleOpen) { paint(); updateTimers(); } }, 25000); },
    helpm: (d) => { if (FR.helpMember(S, +d.i)) toast('Danke für die Hilfe! +1 Hammer'); },
    boss: fightBoss,
    mile: (d) => { if (FR.claimMilestone(S, +d.i)) toast('Bündnis-Belohnung erhalten!'); },
    donate: () => { if (FR.donate(S)) toast('Danke für die Spende! +3 Kronen'); },
    arena: (d) => fightArena(+d.i),
    defense: () => { FR.ArenaServer.publish(S); toast('Verteidigung aktualisiert'); },
    quests: questSheet,
    claimq: (d) => { if (FR.claimQuest(S, d.q)) refreshSheet(); },
    qbonus: () => { if (FR.claimQuestBonus(S)) { toast('Bonus: Kronen und Kampftruhe!'); refreshSheet(); } },
    login: () => { const r = FR.claimLogin(S); if (!r) return; if (r.chest) toast('Dazu eine Kampftruhe'); save();
      if (r.hero) { closeSheet(); revealHero(r.hero, { name: 'Treue-Belohnung · Tag ' + (S.login.streak), color: tierColor(FR.HERO[r.hero.heroId].tier), art: 'gS' }); } else refreshSheet(); },
    settings: () => settingsSheet(false),
    skip: (d) => { S.timeOffset = (S.timeOffset || 0) + d.h * 3600e3; tickNow(); toast('Zeit vorgespult: +' + d.h + ' Std'); },
    testgold: () => { S.gold += 9999e9; toast('+9.999 Mrd Gold (Test)'); },
    testkronen: () => { S.kronen += 99999; toast("+99.999 Kronen (Test)"); },
    reset: () => settingsSheet(true),
    reset2: () => { stopAutoForge(); autoFight = false; const rev = S.rev; S = FR.newState(); S.rev = rev; FR.tick(S); lastLoss = false; tab = 'kampf'; closeSheet(); toast('Neues Spiel gestartet'); },
    close: closeSheet,
    lockinfo: (d) => unlockSheet(d.u),
  };

  // Rückmeldung nach jeder Aktion: gewonnene Dinge fliegen zur Anzeige, neue Kampfkraft leuchtet auf
  const SOUND = { tab: 'tab', hsub: 'tab', ssub: 'tab', csub: 'tab', pickchest: 'tab', filter: 'tab', claimall: 'level', close: 'close', forge: '', open: '', nest: '', sound: '', lvl: '', lvlmax: '', star: '' };
  const mark = () => ({ gold: S.gold, kronen: S.kronen, hammers: S.hammers, pw: FR.teamPower(S) });
  function gains(a, from) {
    const b = mark(), up = (k) => b[k] > a[k];
    if (up('gold')) FR.fly(FR.icon('gold'), from, '#pgold .ic', 9);
    if (up('kronen')) FR.fly(FR.icon('krone'), from, '#pkron .ic', 7);
    if (up('hammers')) FR.fly(FR.icon('hammer'), from, tab === 'kampf' && !$('#sheet') ? '.forgebtn .hc' : '#nav [data-tab=kampf]', 6);
    if (up('gold') || up('kronen') || up('hammers')) { FR.sfx && FR.sfx.play('coin'); FR.buzz([10, 40, 10]); }
    const d = b.pw - a.pw;
    if (Math.abs(d) >= 1) { const so = $('#summon'); if (so && !so.classList.contains('shown')) so.dataset.pw = d; else powerPop(d); }
  }
  function powerPop(d) {
    const old = $('#ppop');
    if (old) old.remove();
    const e = document.createElement('div');
    e.id = 'ppop';
    e.className = d > 0 ? 'hi' : 'lo';
    e.innerHTML = `<small>Kampfkraft</small><b>${d > 0 ? '+' : '−'}${fmt(Math.abs(d))}</b>`;
    app.appendChild(e);
    setTimeout(() => e.remove(), 1500);
  }
  function levelFx() {
    FR.sfx && FR.sfx.play('level');
    FR.buzz(18);
    const c = $('#sheet .hcard') || $('.champ');
    if (!c || FR.calm()) return;
    c.animate([{ filter: 'none' }, { filter: 'brightness(1.8) drop-shadow(0 0 16px #ffe9a0)', offset: 0.25 }, { filter: 'none' }], { duration: 620, easing: 'ease-out' });
    const r = c.getBoundingClientRect();
    FR.sparkle(r.left + r.width / 2, r.top + r.height * 0.6, '#ffe08a', 16, r.width * 0.45);
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled || battleOpen) return;
    const act = b.dataset.act, fn = ACTIONS[act];
    if (!fn) return;
    adopt();
    const r = b.getBoundingClientRect(), from = { x: r.left + r.width / 2, y: r.top + r.height / 2 }, a = mark();
    const snd = act in SOUND ? SOUND[act] : 'click';
    if (FR.sfx && snd) FR.sfx.play(snd);
    FR.buzz(8);
    fn(b.dataset);
    save();
    if (battleOpen) return;
    if (act !== 'reset2') gains(a, from);
    renderTop(); renderNav();
    if (!SHEET_ONLY.has(act) || !$('#sheet')) paint();
    updateTimers();
  });
  // Diese Aktionen ändern nur das offene Fenster; die Seite dahinter wird beim Schließen aktualisiert
  const SHEET_ONLY = new Set(['quests', 'settings', 'hero', 'buy', 'close', 'reset', 'open', 'forge', 'forgeauto', 'slot', 'reroll', 'rrlock', 'rrgo', 'rrok', 'rrno', 'anvil', 'anvilup', 'anvilspeed', 'autostop', 'pet', 'autofight', 'sets', 'pass', 'passclaim', 'passall', 'event', 'evclaim', 'evbonus', 'daily', 'dailyclaim', 'ach', 'achclaim', 'odds', 'nestinfo', 'trait', 'unlockinfo', 'lockinfo', 'haptik', 'musik', 'ranks', 'picsheet', 'claimall']);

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
  // Willkommen zurück: wartet, bis kein anderes Fenster und kein Kampf offen ist
  let awayInfo = null;
  const showAway = () => { if (awayInfo && !battleOpen && !$('#sheet') && !$('#summon') && !$('#title')) { const a = awayInfo; awayInfo = null; awaySheet(a); return true; } return false; };
  function awaySheet(a) {
    const g = a.gold ? Math.floor(S.mineStored) : 0, row = (img, title, text, val) => `<div class="qrow away"><span class="ai">${img}</span><div><b>${title}</b>${text ? `<p class="small muted">${text}</p>` : ''}</div><span class="price">${val}</span></div>`;
    const done = a.done.map((e) => e.type === 'built' ? row(`<img src="art/buildings/${e.b}.webp" alt="">`, FR.BUILDINGS[e.b].name, 'Ausbau fertig', 'Lv ' + e.lvl)
      : e.type === 'anvil' ? row('<img src="art/ui/amboss.webp" alt="">', 'Amboss', 'Ausbau fertig', 'Lv ' + S.anvil.lvl)
        : e.type === 'hatched' ? row(FR.petImg(e.pet.species, e.pet.tier), FR.PETS[e.pet.species].name, 'Aus dem Ei geschlüpft', `<b style="color:${tierColor(e.pet.tier)}">${tierName(e.pet.tier)}</b>`) : '').join('');
    const take = g > 0 || a.chest;
    sheet(`<h2>Willkommen zurück!</h2><p class="muted" style="margin:4px 0 12px">Du warst weg: <b>${fmtTime(Math.floor(a.min) * 60).replace(/(Std|T) 0 (Min|Std)$/, '$1').trim()}</b></p>
      <div class="gap">${g ? row('<img src="art/buildings/mine.webp" alt="">', 'Goldmine', a.full ? `Voll! Sie sammelt höchstens ${a.capH} Std.` : 'Liegt zum Einsammeln bereit', gold(g)) : ''}
      ${a.chest ? row(FR.chestImg('kampf'), 'Gratis-Kampftruhe', 'Liegt zum Einsammeln bereit', '+1') : ''}
      ${a.hammers ? row(FR.icon('hammer'), 'Hämmer', S.hammers >= FR.BAL.hammerCap ? 'Vorrat ist aufgefüllt' : 'Nachgewachsen, schon im Vorrat', '+' + a.hammers) : ''}${done}</div>
      <button class="btn ${take ? 'go' : 'main'} big" style="margin-top:14px" data-act="awaytake">${take ? 'Alles einsammeln' : 'Weiter'}</button>`, { away: true });
  }
  let lastDay = null;
  function tickNow() {
    if (document.hidden) return; // im Hintergrund ruht das Spiel; beim Zurückkommen wird alles nachgeholt
    const other = adopt(), { ev, away } = FR.awayTick(S);
    if (away) awayInfo = !awayInfo ? away : { ...away, min: awayInfo.min + away.min, hammers: awayInfo.hammers + away.hammers, done: awayInfo.done.concat(away.done) };
    if (!away) for (const e of ev) {
      if (e.type === 'built') toast(FR.BUILDINGS[e.b].name + ' ist jetzt Stufe ' + e.lvl + '!');
      if (e.type === 'anvil') toast('Amboss ist jetzt Stufe ' + S.anvil.lvl + '!');
      if (e.type === 'hatched') toast('Geschlüpft: ' + FR.PETS[e.pet.species].name + ' (' + tierName(e.pet.tier) + ')');
      if (e.type === 'help') toast(esc(e.who) + ' hilft beim Bau: ' + FR.BUILDINGS[e.b].name);
    }
    const dayChanged = lastDay !== S.day;
    lastDay = S.day;
    if (!battleOpen) {
      if (ev.length || dayChanged || other) { renderTop(); renderNav(); if (!$('#sheet')) paint(); }
      else renderTop();
      updateTimers();
      showAway();
    }
    save(true);
  }

  // ---------- Start ----------
  function start(data) {
    const stored = FR.load();
    S = data && data.v === 1 ? FR.migrate(data) : data && data.v === 2 ? data : null;
    if (stored && (!S || stored.lastTick > S.lastTick)) S = stored;
    if (!S) S = FR.newState();
    awayInfo = FR.awayTick(S).away;
    lastDay = S.day;
    save();
    window.claude && window.claude.hot && window.claude.hot.snapshot && window.claude.hot.snapshot(() => S);
    render();
    motes();
    titleScreen(() => { renderTop(); if (!saves) toast(NOSAVE); setTimeout(() => { if (!showAway() && !S.login.claimed && !$('#sheet') && !battleOpen) questSheet(); }, 300); });
    window.addEventListener('storage', (e) => { if (e.key === FR.KEY && e.newValue && older(FR.load())) save(true); });
    setInterval(tickNow, 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tickNow(); });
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
      <div class="t-load"><i></i></div>
      <button class="t-start">Tippe, um zu beginnen</button>
      <small class="t-foot">${saves ? 'Prototyp · Spielstand wird im Browser gespeichert' : NOSAVE}</small>`;
    app.appendChild(t);
    // Die Bilder der ersten Seite laden, solange das Titelbild steht; Antippen geht trotzdem jederzeit
    const look = champLook(), foes = FR.stageEnemies(S.stage).units.map((u) => `art/sprites/${u.heroId}.webp`);
    const first = [`art/bg/${BG_OF_CHAPTER(S.stage)}.webp`, `art/sprites/${FR.lookId(S.champ, look)}.webp`, 'art/ui/amboss.webp', 'art/bg/menu.webp', ...foes, ...Object.values(S.gear).filter(Boolean).map((it) => `art/items/${it.slot}_${FR.tierIdx(it.tier)}.webp`)];
    const ready = () => t.classList.add('ready');
    FR.preload(first, (k) => { const i = $('.t-load i', t); if (i) i.style.width = k * 100 + '%'; }).then(ready);
    setTimeout(ready, 6000);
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
