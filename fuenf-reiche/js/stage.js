// Fünf Reiche – animierte Kampfbühne: Teams laufen ein, Nahkämpfer stürmen vor und schlagen zu, Schützen und Magier schießen.
// Mit WebGL bewegen sich die Kämpfer als Puppen mit Gelenken (puppe.js, puppengl.js), sonst als einfache Bilder.
{
  const FR = window.FR;
  const FX_COLOR = { eisen: '#ffd76a', glut: '#ff7a2a', nebel: '#7dffa0', frost: '#9fe8ff', sturm: '#c29bff' };
  const MAX_FX = 14;
  const num = (n) => (FR.fmtNum ? FR.fmtNum(n) : n);
  const sfx = (n, a) => FR.sfx && FR.sfx.play(n, a);

  function spriteHtml(u) {
    if (u.isBoss) {
      return `<img src="art/bosses/${u.nation}.webp" alt="" draggable="false" onerror="this.replaceWith(Object.assign(document.createElement('span'),{innerHTML:FR.bossSvg({nation:'${u.nation}'})}))">`;
    }
    if (u.isPet && FR.petSrc) return `<img src="${FR.petSrc(u.nation, u.tier)}" alt="" draggable="false" onerror="${FR.petFallback(u.nation)}">`;
    const id = FR.lookId ? FR.lookId(u.heroId, u.look) : u.heroId;
    return `<img src="art/sprites/${id}.webp" alt="" draggable="false" onerror="this.onerror=null;this.src='art/heroes/${id}.webp'">`;
  }

  // Aufstellung: Nahkämpfer vorne, Fernkämpfer dahinter, versetzt in der Tiefe, damit sich niemand verdeckt.
  // x = Abstand vom eigenen Rand in %, y = Tiefe (0.7 hinten bis 0.95 vorne). Kleine Gruppen stehen größer im Bild.
  // Zwischen den Reihen bleibt Platz: Wer zuschlägt, soll sichtbar ein paar Schritte hinübergehen.
  const SPOTS = {
    1: [[22, 0.86]],
    2: [[27, 0.78], [17, 0.94]],
    3: [[31, 0.73], [26, 0.94], [13, 0.83]],
    4: [[32, 0.72], [29, 0.94], [15, 0.77], [12, 0.93]],
    5: [[34, 0.71], [32, 0.94], [24, 0.82], [11, 0.72], [11, 0.94]],
  };
  const BIG = [0, 1.24, 1.12, 1, 0.92, 0.86];
  function formation(units) {
    const front = (u) => (u.isPet ? 1 : u.isBoss || (FR.ROLES[u.role] && FR.ROLES[u.role].front) ? 0 : 2);
    const list = units.slice().sort((a, b) => front(a) - front(b)), n = Math.min(5, list.length), pos = new Map();
    // Champion mit Begleiter: der Champion steht immer im Vordergrund, das Tier neben ihm
    if (n === 2 && list.some((u) => u.isPet)) {
      const pet = list.find((u) => u.isPet), hero = list.find((u) => u !== pet);
      pos.set(hero, { x: 23, y: 0.83 }); pos.set(pet, { x: 12, y: 0.95 });
      return { pos, big: 1.2 };
    }
    // Anführer: groß in der Mitte vorn, sein Gefolge versetzt dahinter
    const chief = list.find((u) => FR.isLeader(u.heroId));
    if (chief) {
      const rest = list.filter((u) => u !== chief), back = [[14, 0.77], [39, 0.74], [17, 0.71], [31, 0.7]];
      pos.set(chief, { x: 26, y: 0.92 });
      rest.forEach((u, i) => { const [x, y] = back[rest.length === 1 ? 0 : i % 4]; pos.set(u, { x, y }); });
      return { pos, big: 1.04, chief };
    }
    list.forEach((u, i) => { const [x, y] = SPOTS[n][Math.min(i, n - 1)]; pos.set(u, { x, y }); });
    return { pos, big: BIG[n] };
  }

  // Farbe der Ausrüstungs-Aura (Durchschnitt der Gegenstände) und der Waffe
  const GEAR_COLOR = ['transparent', '#b98cff', '#ff7a3a', '#ffe9a0'];
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

  // Bild, Gelenke, Leuchtrand und Schatten eines Kämpfers für die Puppen-Engine
  function puppet(u) {
    const col = rgb((FR.NATIONS[u.nation] || {}).color || '#ffffff'), t = u.isBoss ? 0 : FR.tierIdx(u.tier), g = FR.lookFx(u.look || 0), gc = g ? rgb(GEAR_COLOR[g]) : null;
    const o = { side: u.side, boss: !!u.isBoss, glow: g ? [...gc, [0, 0.7, 0.9, 1][g], [0, 4, 7, 10][g]] : t >= 3 ? [...col, [0.5, 0.8, 0.9, 1][t - 3], [3, 5, 6, 6][t - 3]] : null, shadow: g >= 2 ? [...gc, 0.6] : t >= 5 ? [...col, 0.7] : null };
    if (u.isBoss) { const rig = FR.BOSSRIG[u.nation]; return Object.assign(o, { id: 'boss_' + u.nation, src: `art/bosses/${u.nation}.webp`, rig, flip: !rig.rechts }); }
    if (u.isPet) { const src = FR.petSrc(u.nation, u.tier); return Object.assign(o, { id: src, src, rig: { wing: u.nation === 'sturm' && t > 0 ? 3 : 0 }, flip: FR.petLeft(u.nation, u.tier) }); }
    const id = FR.lookId(u.heroId, u.look);
    return Object.assign(o, { id, src: `art/sprites/${id}.webp`, rig: FR.RIGS[id] });
  }
  // Schon vor dem Kampf laden, damit beim Einmarsch alle Puppen bereit sind
  FR.puppenVor = (units) => { if (FR.puppenLaden && !FR.calm()) for (const u of units) { const o = puppet(u); if (o.rig) FR.puppenLaden(o.id, o.src, o.rig, o.flip).catch(() => {}); } };

  FR.battleStage = function (arena, battle) {
    const units = arena.querySelector('.units'), fx = arena.querySelector('.fx'), world = arena.querySelector('.world');
    const node = {}, unitOf = {};
    let speed = 1, busyUntil = {}, fxCount = 0, lastCut = 0;
    const api = { slowUntil: 0, stats: {} };
    const vx = FR.vfx(arena, fx);
    const pw = (u) => (u.isBoss ? 6 : Math.max(0, FR.tierIdx(u.tier)));
    const elOf = (u) => (u.isBoss ? 'boss' : u.nation);
    const EL = (u) => FR.ELEM[elOf(u)] || FR.ELEM.eisen;
    // Art der Fähigkeit (für die passende Inszenierung)
    const skillKind = (u) => {
      if (u.isBoss) return 'nova';
      const key = FR.ABILITIES[u.heroId] ? u.heroId : u.role;
      return { tank: 'guard', mathilda: 'guard', heiler: 'heal', schuetze: 'volley', sylvara: 'volley', magier: 'nova', ifrit: 'nova', corva: 'nova', pet_eisen: 'guard', pet_glut: 'nova', pet_nebel: 'heal', pet_sturm: 'volley' }[key] || 'strike';
    };
    const now = () => performance.now();
    const ms = (x) => Math.max(70, x / Math.min(speed, 4));
    const later = (d, fn) => (d > 0 ? setTimeout(() => { if (arena.isConnected) fn(); }, d) : fn());
    const C = FR.PUPPE && FR.PUPPE.clips, G = C && FR.puppen && !FR.calm() ? FR.puppen(arena, units) : null;
    api.puppen = G;
    const live = (u) => !!(G && G.has(u.key));
    const move = {}, pend = {}, shown = {}, due = {}; // laufende Bewegungen, noch nicht gelandeter Schaden, gezeigtes Leben, letzter Treffer
    let lastDue = 0;

    battle.sides.forEach((list, side) => {
      const { pos, big, chief } = formation(list);
      for (const u of list) {
        unitOf[u.key] = u;
        let { x, y } = pos.get(u);
        if (side === 1) x = 100 - x;
        if (u.isBoss) { x = 76; y = 0.88; }
        const s = u.isBoss ? 1 : (0.8 + (y - 0.7) * 0.8) * big * (u === chief ? 1.24 : 1);
        const nat = FR.NATIONS[u.nation] || {};
        const d = document.createElement('div');
        d.className = 'ft s' + side + (u.isBoss ? ' boss' : '') + (u.isPet ? ' pet' : '') + ' t' + (u.isBoss ? 6 : Math.max(0, FR.tierIdx(u.tier))) + (FR.lookFx(u.look || 0) ? ' g' + FR.lookFx(u.look) : '');
        d.style.cssText = `left:${x}%;top:${y * 100}%;--s:${(s * (u.isPet ? 0.62 : 1)).toFixed(3)};z-index:${Math.round(y * 100)};--nc:${nat.color || '#fff'};--tc:${u.tier ? FR.tier(u.tier).color : '#e8453c'};--gc:${GEAR_COLOR[FR.lookFx(u.look || 0)]}`;
        d.innerHTML = `<div class="shadow"></div><div class="mv"><div class="body" style="animation-delay:-${(Math.random() * 2).toFixed(2)}s">${spriteHtml(u)}</div><div class="bubble"></div>
          ${u.isBoss ? '' : `<div class="hud"><span class="tg">${u.tier ? FR.tier(u.tier).name.replace('Elite SS+', 'E') : ''}</span><i class="hp"><b></b></i></div>`}</div>`;
        units.appendChild(d);
        node[u.key] = d;
        shown[u.key] = u.hp;
      }
    });
    // Puppen laden; wer beim Einmarsch noch fehlt, läuft als Bild ein und wird danach ausgetauscht
    const marching = {};
    const ready = G ? Promise.all(battle.all().map((u) => { const o = puppet(u); if (!o.rig) return null; const n = node[u.key]; return FR.puppenLaden(o.id, o.src, o.rig, o.flip).then(() => marching[u.key]).then(() => (u.alive && n.isConnected ? G.add(u.key, Object.assign(o, { el: n, mv: n.querySelector('.mv') })) : 0)).catch(() => {}); })) : null;

    // Mittelpunkt eines Kämpfers in Bühnen-Koordinaten (fy: 0 = Kopf, 1 = Füße)
    function at(key, fy = 0.45) {
      const r = node[key].getBoundingClientRect(), a = arena.getBoundingClientRect(), o = G ? G.off(key) : [0, 0];
      return { x: r.left - a.left + r.width / 2 + o[0], y: r.top - a.top + r.height * fy + o[1], w: r.width, h: r.height };
    }
    function fxEl(cls, x, y, html) {
      const e = document.createElement('div');
      e.className = 'fx-' + cls;
      e.style.left = x + 'px';
      e.style.top = y + 'px';
      if (html) e.innerHTML = html;
      fx.appendChild(e);
      return e;
    }
    const kill = (e, anim) => anim.finished.then(() => e.remove(), () => e.remove());

    let nums = []; // noch lesbare Zahlen: eine neue rückt darüber, statt sie zu verdecken
    function float(key, text, cls, fy = 0.08) {
      const p = at(key, fy), t = now(), x = p.x + (Math.random() * 30 - 15);
      let y = p.y;
      nums = nums.filter((n) => t - n.t < 850);
      for (let i = 0, n; i < 5 && y > 70 && (n = nums.find((n) => Math.abs(n.x - x) < 64 && Math.abs(n.y - y) < 25)); i++) y = n.y - 26;
      nums.push({ x, y, t });
      const e = fxEl('num ' + (cls || ''), x, y);
      e.textContent = text;
      const big = cls === 'crit' ? 1.9 : 1.5;
      kill(e, e.animate(cls === 'cast' ? [{ transform: 'translate(-50%,0) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-14px) scale(1.1)', opacity: 1, offset: 0.18 }, { transform: 'translate(-50%,-40px) scale(1)', opacity: 0 }] : [
        { transform: `translate(-50%,-14px) scale(${big})`, opacity: 0 },
        { transform: 'translate(-50%,0) scale(.92)', opacity: 1, offset: 0.12 },
        { transform: 'translate(-50%,-9px) scale(1.06)', offset: 0.22 },
        { transform: 'translate(-50%,0) scale(1)', offset: 0.32 },
        { transform: 'translate(-50%,-4px) scale(1)', opacity: 1, offset: 0.72 },
        { transform: 'translate(-50%,-30px) scale(.9)', opacity: 0 },
      ], { duration: 1050, easing: 'ease-out' }));
    }
    function burst(key, color, big) {
      const p = at(key, 0.45);
      const e = fxEl('burst', p.x, p.y);
      e.style.setProperty('--c', color);
      if (big) e.style.width = e.style.height = '120px';
      kill(e, e.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.3)', opacity: 0 }], { duration: ms(380), easing: 'ease-out' }));
    }
    function slash(key, dir, color) {
      const p = at(key, 0.4);
      const e = fxEl('slash', p.x, p.y, `<svg viewBox="0 0 100 100"><path d="M10 80 Q50 -10 92 34" fill="none" stroke="${color || '#fff'}" stroke-width="9" stroke-linecap="round"/><path d="M10 80 Q50 -10 92 34" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>`);
      const sx = dir < 0 ? -1 : 1;
      kill(e, e.animate([{ transform: `translate(-50%,-50%) scaleX(${sx}) rotate(-50deg) scale(.6)`, opacity: 1 }, { transform: `translate(-50%,-50%) scaleX(${sx}) rotate(25deg) scale(1.1)`, opacity: 0 }], { duration: ms(300), easing: 'ease-out' }));
    }
    const lastFlash = {};
    function flash(key, color, k) {
      if (now() - (lastFlash[key] || 0) < 300) return; // häufige Treffer (Boss) nicht dauerhaft aufblitzen lassen
      lastFlash[key] = now();
      if (G && G.has(key)) { G.flash(key, color || (unitOf[key].isBoss ? [1, 0.75, 0.6] : [1, 1, 1]), k); return; }
      const b = node[key].querySelector('.body');
      b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
      setTimeout(() => b.classList.remove('hit'), 110);
    }
    function shake(power) {
      world.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${power}px,${-power / 2}px)` }, { transform: `translate(${-power}px,${power / 2}px)` }, { transform: 'translate(0,0)' }], { duration: 200 });
      units.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${power}px,${-power / 2}px)` }, { transform: `translate(${-power}px,${power / 2}px)` }, { transform: 'translate(0,0)' }], { duration: 200 });
    }

    // Bewegung einer Puppe starten; liefert die Millisekunden bis zum Treffer
    function play(u, clip, o, wait = 0) {
      const d = ms(clip.d), hit = wait + d * clip.hit;
      move[u.key] = now() + hit; busyUntil[u.key] = now() + wait + d * 0.8;
      later(wait, () => G.play(u.key, clip, d, o));
      return hit;
    }
    const striking = (u) => Math.max(0, (move[u.key] || 0) - now()); // holt gerade aus: weitere Treffer landen mit demselben Schlag
    const foot = (key) => { const e = node[key]; return { x: e.offsetLeft, y: e.offsetTop, w: Math.min(e.offsetWidth, e.offsetHeight * 0.62) }; };
    // Wer im Nahkampf steht, bleibt beim Gegner, bis er eine Weile nicht mehr zuschlägt; dann geht er rückwärts nach Hause
    const nah = {}, heim = {};
    function bleib(u, t) { clearTimeout(heim[u.key]); heim[u.key] = setTimeout(() => { if (!arena.isConnected || !u.alive) return; nah[u.key] = null; G.heim(u.key, 1 / Math.min(speed, 4)); }, t); }
    // Nahkampf: hingehen, ausholen, zuschlagen, stehen bleiben
    function blow(src, tgt, power, wait = 0) {
      const left = striking(src); if (left) return left;
      const r = G.rig(src.key), k = G.unit(src.key), a = foot(src.key), b = foot(tgt.key), dir = src.side === 0 ? 1 : -1, thrust = !!(r && r.k === 'stich'), geht = !!(r && r.q);
      if (live(tgt)) { const z = G.ziel(tgt.key); b.x += z[0]; b.y += z[1]; } // dort, wo der Gegner gleich steht
      // Schlagen mehrere auf denselben ein, stellen sie sich in der Tiefe versetzt auf
      nah[src.key] = tgt.key; const platz = geht ? battle.sides[src.side].filter((u) => u.alive && u !== src && nah[u.key] === tgt.key).length : 0, tief = [3, -15, 17, -26][Math.min(platz, 3)];
      let dx = Math.max(geht ? -60 : 6, (dir * (b.x - a.x) - b.w * (tgt.isBoss ? 0.3 : geht ? 0.2 : 0.12)) / k - G.reach(src.key, thrust) - (geht && platz ? 6 + platz * 3 : 0)), dy = (b.y - a.y) / k + (geht ? tief / k : 1.5);
      if (geht) { const z = G.stand(src.key); if (Math.abs(dx - z.X) < 12 && Math.abs(dy - z.Y) < 10) { dx = z.X; dy = z.Y; } }
      const jump = power || Math.random() < 0.06, color = src.isBoss ? '#ff5a4a' : src.weapon && FR.tierIdx(src.weapon) >= 2 ? FR.tier(src.weapon).color : FX_COLOR[src.nation] || '#ffe2a0';
      const st = geht ? G.stand(src.key) : null, clip = src.isBoss ? (r ? C.stampf(r, dx, dy) : C.biss(dx * 0.8, dy, 'boss')) : !r ? C.biss(dx, dy) : thrust ? C.stich(r, st, dx, dy, jump ? 'sprung' : '') : C.hieb(r, st, dx, dy, jump ? 'sprung' : Math.random() < 0.64 ? 'hoch' : 'unten');
      const hit = play(src, clip, { dx, dy, color: rgb(color), trail: power ? 0.95 : 0.7, ghost: power ? rgb(color) : null }, wait);
      if (geht) bleib(src, hit + 1250 / Math.min(speed, 4));
      later(wait + ms(60), () => vx.dust(a.x - dir * 6, a.y, 3, 8));
      later(Math.max(0, hit - 110), () => sfx('swing'));
      if (jump || src.isBoss) later(hit, () => { const f = at(src.key, 1); if (src.isBoss) { vx.quake(b.x - dir * b.w * 0.2, b.y, '#ff6a4a', 80); sfx('quake'); } else vx.dust(f.x, f.y, 6, 22); });
      return hit;
    }
    // Schuss oder kleiner Zauber; liefert die Millisekunden bis zum Abschuss
    function release(src, power, wait = 0) {
      const left = striking(src); if (left) return left;
      const r = G.rig(src.key), orb = src.role !== 'schuetze' && src.nation !== undefined && kindOf(src) === 'orb';
      const clip = src.isBoss ? (r ? C.stampf(r, 40, 0, 'gross') : C.speien('gross')) : !r ? C.speien(power ? 'gross' : '') : orb ? C.zauber(r, power ? 'gross' : 'klein') : C.schuss(r, power ? 'sprung' : '');
      const hit = play(src, clip, {}, wait), p = pw(src), c = EL(src).c;
      if (orb || !r || power) later(wait + (hit - wait) * 0.15, () => vx.charge(() => (arena.isConnected ? G.tip(src.key) : null), c, ((hit - wait) * 0.9) / 1000, power ? p + 1 : p * 0.4));
      return hit;
    }
    // Schützen und Heilen; liefert die Millisekunden bis zur Wirkung
    function support(src, kind, wait = 0) {
      const r = G.rig(src.key), p = pw(src), hit = play(src, kind === 'guard' ? (r ? C.block(r) : C.speien('gross')) : r ? C.zauber(r, 'heil') : C.speien('gross'), {}, wait);
      if (kind === 'heal') later(wait, () => vx.charge(() => (arena.isConnected ? G.tip(src.key) : null), '#8dffa8', (hit - wait) / 1000, p));
      return hit;
    }
    // Getroffen: zucken, aufblitzen, einen Augenblick stehen bleiben
    function wince(src, tgt, e, melee, strong) {
      flash(tgt.key, null, e.crit ? 0.85 : strong ? 0.7 : 0.45);
      if (!live(tgt)) return;
      const f = (tgt.isBoss ? 0.35 : e.crit ? 1.5 : strong ? 1.2 : 0.8) * (tgt.shield > 0 ? 0.5 : 1), r = G.rig(tgt.key);
      G.over(tgt.key, r ? C.treffer(r, f) : C.tierTreffer(f), 330 / Math.min(speed, 2));
      if (speed > 2) return;
      const hold = (e.crit ? 115 : strong ? 95 : 55) / speed; G.freeze(tgt.key, hold); if (melee && live(src)) G.freeze(src.key, hold);
    }
    function dodge(t) {
      const dir = t.side === 0 ? -1 : 1;
      if (live(t)) { if (!t.isBoss) { const r = G.rig(t.key); if (r) G.over(t.key, C.ausweichen(r), ms(420)); else G.over(t.key, C.tierTreffer(1.4), ms(330)); const f = at(t.key, 1); vx.dust(f.x, f.y, 3, 8); } } else node[t.key].querySelector('.mv').animate([{ transform: 'none' }, { transform: `translateX(${dir * 16}px)`, offset: 0.4 }, { transform: 'none' }], { duration: ms(300) });
      float(t.key, 'Verfehlt', 'miss');
      sfx('miss');
    }

    function lunge(src, tgt, power, wait) {
      if (live(src)) return blow(src, tgt, power, wait);
      const a = at(src.key), b = at(tgt.key), dir = src.side === 0 ? 1 : -1;
      const gap = (a.w + b.w) * 0.28;
      const dx = b.x - a.x - dir * gap, dy = (b.y - a.y) * 0.6;
      const d = ms(power ? 640 : 520);
      const mv = node[src.key].querySelector('.mv');
      busyUntil[src.key] = now() + d;
      mv.animate([
        { transform: 'none' },
        { transform: `translate(${dx * 0.92}px,${dy}px) rotate(${dir * -6}deg)`, offset: 0.4 },
        { transform: `translate(${dx}px,${dy}px) rotate(${dir * (power ? 14 : 10)}deg)`, offset: 0.55 },
        { transform: `translate(${dx * 0.9}px,${dy}px)`, offset: 0.68 },
        { transform: 'none' },
      ], { duration: d, easing: 'ease-in-out' });
      return d * 0.5;
    }
    function recoil(src, d) {
      const dir = src.side === 0 ? 1 : -1;
      busyUntil[src.key] = now() + d;
      node[src.key].querySelector('.mv').animate([{ transform: 'none' }, { transform: `translate(${-dir * 8}px,-3px) rotate(${-dir * 3}deg)`, offset: 0.3 }, { transform: 'none' }], { duration: d });
    }
    function castPose(src, d) {
      busyUntil[src.key] = now() + d;
      node[src.key].querySelector('.mv').animate([{ transform: 'none' }, { transform: 'translateY(-10px) scale(1.04)', offset: 0.35 }, { transform: 'none' }], { duration: d, easing: 'ease-out' });
    }
    const flight = (src, tgt, kind) => { const a = at(src.key, 0.38), b = at(tgt.key, 0.45); return ms(Math.min(520, 160 + Math.hypot(b.x - a.x, b.y - a.y) * (kind === 'orb' ? 1.0 : 0.6))); };
    function projectile(src, tgt, kind, color, big, p = 0, d = flight(src, tgt, kind)) {
      const q = live(src) && G.tip(src.key), a = q ? { x: q[0], y: q[1] } : at(src.key, 0.38), b = at(tgt.key, 0.45);
      const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
      const e = fxEl('proj ' + kind + (big ? ' big' : ''), a.x, a.y);
      e.style.setProperty('--c', color);
      const ang = Math.atan2(dy, dx) * 180 / Math.PI;
      const arc = kind === 'arrow' ? Math.min(60, dist * 0.18) : 0;
      kill(e, e.animate([
        { transform: `translate(-50%,-50%) translate(0,0) rotate(${ang - (arc ? 18 * Math.sign(dx) : 0)}deg)` },
        { transform: `translate(-50%,-50%) translate(${dx / 2}px,${dy / 2 - arc}px) rotate(${ang}deg)`, offset: 0.5 },
        { transform: `translate(-50%,-50%) translate(${dx}px,${dy}px) rotate(${ang + (arc ? 18 * Math.sign(dx) : 0)}deg)` },
      ], { duration: d, easing: 'linear' }));
      if (kind === 'orb' || p >= 3 || big) vx.trail(a, b, d / 1000, kind === 'bullet' ? '#ffcf6a' : color, arc, big || p >= 5);
      if (q && kind === 'bullet') vx.muzzle(a.x, a.y, Math.atan2(dy, dx), '#ffc94a', big || (G.rig(src.key) || {}).k === 'kanone');
      else if (q && kind === 'orb') vx.glowBall(a.x, a.y, color, 20 + p * 3, 0.22);
      if (!q && kind === 'bullet') { const m = fxEl('burst', a.x, a.y); m.style.setProperty('--c', '#ffe08a'); kill(m, m.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(.7)', opacity: 0 }], { duration: 160 })); }
      return d;
    }
    function ring(key, color) {
      const p = at(key, 0.97);
      const e = fxEl('ring', p.x, p.y);
      e.style.setProperty('--c', color);
      kill(e, e.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.6)', opacity: 0 }], { duration: ms(600), easing: 'ease-out' }));
    }
    function sparkle(key) {
      const p = at(key, 0.5);
      for (let i = 0; i < 3; i++) {
        const e = fxEl('spark', p.x + (i - 1) * 16, p.y + 10);
        kill(e, e.animate([{ transform: 'translate(-50%,0) scale(.5)', opacity: 0 }, { transform: 'translate(-50%,-14px) scale(1)', opacity: 1, offset: 0.3 }, { transform: 'translate(-50%,-44px) scale(.6)', opacity: 0 }], { duration: 800, delay: i * 90 }));
      }
    }
    function fall(u) {
      const n = node[u.key], mv = n.querySelector('.mv');
      if (n.classList.contains('dead')) return;
      if (live(u)) {
        const r = G.rig(u.key), clip = r ? C.sturz(r) : u.isBoss ? C.sinken() : C.tierSturz(), d = ms(clip.d), last = !battle.alive(u.side).length && speed <= 2;
        n.classList.add('dead'); G.die(u.key, clip, d);
        if (last) G.slow(0.4, 420 / speed); // der letzte Treffer in Zeitlupe
        later(d * 0.8 + (last ? 250 / speed : 0), () => { const f = at(u.key, 1); vx.dust(f.x, f.y, u.isBoss ? 16 : 8, u.isBoss ? f.w * 0.5 : 26); });
        return;
      }
      mv.getAnimations().forEach((a) => a.cancel());
      n.classList.add('dead');
      const dir = u.side === 0 ? -1 : 1;
      mv.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dir * 10}px,6%) rotate(${dir * 78}deg)`, opacity: 0.45 }], { duration: 520, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'forwards' });
    }

    const kindOf = (u, e) => {
      if (u.isBoss) return 'melee';
      if (e && e.label === 'Breitseite') return 'bullet';
      if (u.role === 'tank' || u.role === 'krieger') return 'melee';
      if (u.role === 'schuetze') return u.nation === 'sturm' ? 'bullet' : 'arrow';
      return 'orb';
    };

    // Aufladen einer Fähigkeit: Zauberkreis, Lichtsäule, abgedunkelte Bühne – je höher die Stufe, desto größer
    function castFx(u, p) {
      const E = EL(u), f = at(u.key, 0.97), hh = at(u.key).h;
      vx.motes(f.x, f.y - hh * 0.2, E.c, 4 + p * 3, 22, 90 + p * 15);
      if (p >= 1) vx.circle(f.x, f.y, E.c, 26 + p * 8, 0.7 + p * 0.1);
      if (p >= 3) vx.pillar(f.x, f.y, E.c, 20 + p * 5, hh * 1.4, 0.6 + p * 0.05);
      if (p >= 4) vx.dim(0.75 + p * 0.06, 0.25 + p * 0.06);
      if (p >= 6) { vx.flash(E.c2, 0.22, 0.35, 0.2); vx.ring(f.x, f.y, E.c, 20, 150, 0.7, 3, 0.3); }
    }
    // Normale Treffer werden mit der Stufe prächtiger
    function impactFx(src, tgt, p, k, crit, sk) {
      const E = EL(src), c = at(tgt.key, 0.45), f = at(tgt.key, 0.97);
      if (sk) { vx.strike(elOf(src), f.x, f.y, c.h, Math.max(0, p - 2)); return; } // Salve: kleine Einschläge
      if (p >= 2) vx.sparks(c.x, c.y, E.c, 1 + p * 2, 200 + p * 40);
      if (p >= 4) vx.glowBall(c.x, c.y, E.c, 22 + p * 5, 0.25);
      if (p >= 5 && k === 'melee') vx.ring(f.x, f.y, E.c, 6, 34 + p * 4, 0.35, 2);
      if (crit && p >= 3) vx.strike(elOf(src), f.x, f.y, c.h, Math.max(0, p - 3));
      // Waffe des Champions: je seltener, desto prächtiger der Treffer in der Waffenfarbe
      if (src.weapon) {
        const wi = FR.tierIdx(src.weapon), wc = FR.tier(src.weapon).color;
        if (wi >= 1) vx.sparks(c.x, c.y, wc, wi * 2, 160 + wi * 40);
        if (wi >= 3) vx.glowBall(c.x, c.y, wc, 14 + wi * 5, 0.22);
        if (wi >= 5) vx.ring(f.x, f.y, wc, 6, 30 + wi * 5, 0.35, 2);
        if (wi >= 6) vx.motes(c.x, c.y, '#fff6c8', 6, 26, 90);
      }
    }
    // Dauerhafte Aura ab Stufe S: aufsteigende Lichtfunken in der Elementfarbe
    const aura = setInterval(() => {
      if (!arena.isConnected) { clearInterval(aura); return; }
      for (const u of battle.all()) {
        const fx = FR.lookFx(u.look || 0); if (fx && u.alive && Math.random() < 0.18 + fx * 0.18) { const r = at(u.key, 0.6); vx.motes(r.x, r.y, GEAR_COLOR[fx], fx, r.w * 0.3, 30 + fx * 12, 1.2); }
        const p = pw(u);
        if (p < 3 || !u.alive || u.isBoss || Math.random() > (p - 2) * 0.22) continue;
        const r = at(u.key, 0.7);
        vx.motes(r.x, r.y, EL(u).c, p >= 6 ? 2 : 1, r.w * 0.28, 40 + p * 6, 1.1);
      }
    }, 140);

    // Spezial-Einblendung: Band mit Heldenbild gleitet über die Bühne, der Kampf läuft kurz in Zeitlupe
    function cutin(u, text) {
      const t = now();
      if (t - lastCut < 1300 || speed >= 4) return false;
      lastCut = t;
      if (u.isPet) return false;
      const h = FR.HERO[u.heroId];
      const img = u.isBoss ? `art/bosses/${u.nation}.webp` : `art/heroes/${FR.lookId ? FR.lookId(u.heroId, u.look) : u.heroId}.webp`;
      const nat = FR.NATIONS[u.nation] || {};
      const e = document.createElement('div');
      e.className = 'cutin' + (u.isBoss ? ' foe' : '');
      e.style.setProperty('--nc', u.isBoss ? '#e8453c' : nat.color || '#f1c75b');
      e.innerHTML = `<div class="ci-band"><div class="ci-lines"></div><img src="${img}" alt="" draggable="false"><div class="ci-txt"><small>${h ? h.name : 'Anführer'}</small><b>${text}</b></div></div>`;
      arena.appendChild(e);
      const d = 1150 / speed, dir = u.isBoss ? -1 : 1;
      const band = e.firstChild;
      band.animate([
        { transform: `translateX(${-dir * 110}%) skewY(-6deg)` },
        { transform: 'translateX(0) skewY(-6deg)', offset: 0.18 },
        { transform: `translateX(${dir * 3}%) skewY(-6deg)`, offset: 0.78 },
        { transform: `translateX(${dir * 110}%) skewY(-6deg)` },
      ], { duration: d, easing: 'cubic-bezier(.2,.8,.3,1)' });
      band.querySelector('img').animate([{ transform: `translateX(${-dir * 14}%) scale(1.12)` }, { transform: `translateX(${dir * 6}%) scale(1.12)` }], { duration: d });
      kill(e, e.animate([{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: d }));
      api.slowUntil = t + d * 0.72;
      sfx('cutin');
      return true;
    }

    function tally(events) {
      for (const e of events) {
        if (e.type !== 'dmg' && e.type !== 'heal') continue;
        const k = e.src;
        if (!k || !unitOf[k]) continue;
        const st = api.stats[k] || (api.stats[k] = { dmg: 0, heal: 0 });
        if (e.type === 'dmg') st.dmg += e.amount; else if (unitOf[e.target] && unitOf[e.target].side === unitOf[k].side) st.heal += e.amount;
      }
    }

    // Schaden (oder Fehlschlag) landet nach delay Millisekunden: erst dann sinkt das Leben und der Getroffene zuckt
    function land(tgt, e, delay, fn) {
      const hurt = e.type === 'dmg', t = now() + delay;
      if (hurt) pend[tgt.key] = (pend[tgt.key] || 0) + e.amount;
      due[tgt.key] = Math.max(due[tgt.key] || 0, t); lastDue = Math.max(lastDue, t);
      setTimeout(() => { if (hurt) pend[tgt.key] -= e.amount; if (!arena.isConnected) return; if (hurt) fn(); else dodge(tgt); }, delay);
    }
    const amount = (tgt, e) => float(tgt.key, num(e.amount), e.crit ? 'crit' : (tgt.side === 0 ? 'hurt' : ''));

    // Ein Treffer: passende Bewegung, Geschoss oder Zauber und der Einschlag dazu. sk = laufende Fähigkeit des Angreifers
    function hit(src, tgt, e, sk) {
      const color = FX_COLOR[src.nation] || '#ff6a5a', big = !!sk || src.isBoss, p = pw(src), k = kindOf(src, e), free = !(busyUntil[src.key] > now());
      let delay = 0;
      if (sk && (sk.kind === 'nova' || sk.kind === 'strike')) {
        // Fähigkeit: Element-Einschlag am Ziel (Magier ohne Geschoss, Nahkämpfer nach dem Sprung)
        const melee = k === 'melee' && sk.kind === 'strike';
        if (melee && sk.i === 0 && (free || live(src))) delay = lunge(src, tgt, true, sk.wait);
        else delay = (sk.t0 == null ? ms(260) : sk.t0) + sk.i * ms(80);
        sk.i++;
        const swift = ms(120);
        later(Math.max(0, delay - swift), () => { if (e.type !== 'dmg') return; const f = at(tgt.key, 0.97); vx.strike(elOf(src), f.x, f.y, f.h, p, swift / 1000); });
        land(tgt, e, delay, () => {
          const c = at(tgt.key, 0.45);
          if (melee && live(src)) vx.cut(c.x, c.y, (src.side === 0 ? 1 : -1) * 0.9, c.h * 0.95, color);
          wince(src, tgt, e, melee, true); amount(tgt, e);
          shake(Math.min(9, 2 + p)); if (FR.buzz) FR.buzz(16);
          sfx(e.crit ? 'crit' : 'hit');
        });
        return;
      }
      let launch = 0;
      if (k === 'melee') delay = live(src) ? blow(src, tgt, false) : free ? lunge(src, tgt, big) : 0;
      else {
        const own = live(src) && e.label !== 'Breitseite';
        if (sk) launch = (sk.t0 || 0) + sk.i++ * ms(own ? 85 : 0); // Salve: Schuss auf Schuss
        else if (own) launch = release(src, false);
        else if (free) recoil(src, ms(260));
        const d = flight(src, tgt, k); delay = launch + d;
        later(launch, () => { projectile(src, tgt, k, sk ? EL(src).c : color, big, p, d); sfx(k === 'bullet' ? 'shot' : k); });
      }
      land(tgt, e, delay, () => {
        const cut = src.isBoss ? '#ff5a4a' : src.weapon && FR.tierIdx(src.weapon) >= 2 ? FR.tier(src.weapon).color : color, dir = src.side === 0 ? 1 : -1;
        if (k === 'melee') { if (live(src)) { const c = at(tgt.key, 0.42); vx.cut(c.x, c.y, dir * (0.5 + Math.random() * 0.7), c.h * (e.crit ? 0.95 : 0.7), cut); vx.sparks(c.x, c.y, '#ffe9b0', 5, 260); } else slash(tgt.key, dir, cut); }
        burst(tgt.key, k === 'melee' ? '#fff3d0' : color, big);
        impactFx(src, tgt, p, k, e.crit, sk);
        wince(src, tgt, e, k === 'melee', src.isBoss); amount(tgt, e);
        if (e.crit || src.isBoss) shake(e.crit ? 5 : 3);
        if (e.crit && FR.buzz) FR.buzz(12);
        sfx(e.crit ? 'crit' : k === 'melee' ? 'slash' : 'hit');
      });
    }

    // Eine Fähigkeit beginnt: Einblendung, Zauberkreis und die Bewegung des Kämpfers
    function cast(u, text) {
      const p = pw(u), kind = skillKind(u), sk = { p, kind, i: 0, wait: 0 };
      const cut = (u.side === 0 && p >= 4 || u.isBoss) && cutin(u, text);
      if (!cut) sfx('cast');
      float(u.key, text, 'cast', 0);
      if (live(u)) {
        if (cut) sk.wait = 560 / speed; // erst die Einblendung, dann der Auftritt
        if (kind === 'heal' || kind === 'guard') sk.t0 = support(u, kind, sk.wait);
        else if (kind !== 'strike' || kindOf(u) !== 'melee') sk.t0 = release(u, true, sk.wait);
        later(sk.wait, () => { ring(u.key, FX_COLOR[u.nation] || '#fff'); castFx(u, p); });
        if (u.isBoss) {
          const el = u.nation, foe = battle.alive(1 - u.side)[0], b = foe && foot(foe.key);
          if (b) later(sk.t0, () => { if (G.rig(u.key)) { vx.quake(b.x + 30, b.y, EL(u).c, 130); shake(9); } else vx.breath(() => (arena.isConnected ? G.tip(u.key) : null), { x: b.x, y: b.y - 40 }, el, 0.5, 4); sfx('quake'); });
        }
      } else { ring(u.key, FX_COLOR[u.nation] || '#fff'); castPose(u, ms(420)); castFx(u, p); }
      return sk;
    }

    function handle(events) {
      tally(events);
      fxCount = 0;
      const casting = {}, deaths = [];
      for (const e of events) {
        if (e.type === 'cast') casting[e.src] = cast(unitOf[e.src], e.text);
        else if (e.type === 'dmg' || e.type === 'miss') {
          const src = unitOf[e.src], tgt = unitOf[e.target];
          if (!src || !tgt) continue;
          if (fxCount++ < MAX_FX + 4) hit(src, tgt, e, casting[e.src]);
          else if (e.type === 'dmg' && fxCount < MAX_FX + 8) amount(tgt, e);
          if (e.label) float(e.src, e.label, 'cast', 0);
        } else if (e.type === 'heal') {
          if (fxCount++ < MAX_FX) {
            const sk = casting[e.src], src = unitOf[e.src];
            later((sk && sk.t0) || 0, () => {
              sparkle(e.target); float(e.target, '+' + num(e.amount), 'heal'); sfx('heal');
              const f = at(e.target, 0.97), hh = f.h;
              if (src && sk) { const p = pw(src); vx.pillar(f.x, f.y, '#8dffa8', 22 + p * 5, hh * 1.25, 0.6 + p * 0.06); vx.motes(f.x, f.y - hh * 0.3, '#c8ffb0', 5 + p * 2, 18, 110, 1); if (p >= 3) vx.ring(f.x, f.y, '#8dffa8', 6, 40 + p * 6, 0.6, 2.5); }
              else vx.motes(f.x, f.y - hh * 0.3, '#8dffa8', 3, 12, 70, 0.7);
            });
          }
        } else if (e.type === 'shield') {
          const t = unitOf[e.target], sk = Object.values(casting)[0];
          if (t) later((sk && sk.t0) || 0, () => { sfx('shield'); const f = at(e.target, 0.97); vx.dome(f.x, f.y, EL(t).c, f.h * 0.42, 1.1); });
        } else if (e.type === 'down') deaths.push(unitOf[e.target]);
        else if (e.type === 'special') banner(e.text);
      }
      // Fallen, sobald der letzte Treffer sitzt
      deaths.forEach((u) => { const d = G ? Math.max(ms(120), Math.max(due[u.key] || 0, move[u.key] || 0) - now() + 30) : ms(320); lastDue = Math.max(lastDue, now() + d); setTimeout(() => { if (!arena.isConnected) return; fall(u); sfx('down'); }, d); });
    }

    function banner(text) {
      const e = fxEl('banner', arena.clientWidth / 2, arena.clientHeight * 0.32);
      e.textContent = text;
      kill(e, e.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.1)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.8 }, { transform: 'translate(-50%,-60%) scale(1)', opacity: 0 }], { duration: 1400 }));
    }

    // Leben, wie es gerade zu sehen ist: Schaden zählt erst, wenn er ankommt
    function life(u) {
      const v = Math.min(u.hp + (pend[u.key] || 0), Math.max(shown[u.key], u.hp));
      return (shown[u.key] = Math.max(0, v));
    }
    function draw() {
      for (const u of battle.all()) {
        const n = node[u.key];
        if (!n) continue;
        const hp = n.querySelector('.hp b');
        if (hp) hp.style.width = (life(u) / u.maxHp) * 100 + '%';
        n.classList.toggle('shielded', u.shield > 0 && u.alive);
      }
    }

    // Einmarsch: beide Teams laufen von den Rändern auf ihre Positionen
    function intro(done) {
      let begun = false;
      const go = () => {
        if (begun || !arena.isConnected) return;
        begun = true;
        const w = arena.clientWidth;
        let longest = 0;
        for (const u of battle.all()) {
          const n = node[u.key], dir = u.side === 0 ? -1 : 1, d = 1150 + Math.random() * 250;
          longest = Math.max(longest, d);
          if (live(u)) { G.walk(u.key, w * 0.62, d); continue; }
          n.classList.add('walk');
          marching[u.key] = n.animate([{ transform: `translateX(${dir * w * 0.62}px)` }, { transform: 'none' }], { duration: d, easing: 'cubic-bezier(.25,.6,.35,1)' })
            .finished.then(() => n.classList.remove('walk'), () => {});
        }
        setTimeout(() => { banner('Kampf!'); sfx('horn'); setTimeout(done, 450); }, longest);
      };
      // Kurz auf die Puppen warten; bis dahin stehen alle außerhalb des Bildes
      if (!ready) { go(); return; }
      units.style.visibility = 'hidden';
      const show = () => { units.style.visibility = ''; go(); };
      ready.then(show); setTimeout(show, 1400);
    }

    // Ende des Kampfes: kurzer Zoom, die Sieger jubeln
    function cheer(won) {
      const side = won ? 0 : 1;
      if (FR.calm && FR.calm()) return;
      arena.animate([{ transform: 'none' }, { transform: 'scale(1.07)', offset: 0.35 }, { transform: 'scale(1.05)' }], { duration: 900, easing: 'ease-out', fill: 'forwards' });
      battle.sides[side].filter((u) => u.alive).forEach((u, i) => {
        if (live(u)) later(i * 90, () => { const r = G.rig(u.key), clip = r ? (r.k === 'koloss' ? C.stampf(r, 0, 0, 'gross') : C.jubel(r)) : C.tierJubel(); G.play(u.key, clip, clip.d, {}); });
        else node[u.key].querySelector('.mv').animate([{ transform: 'none' }, { transform: 'translateY(-9%) scale(1.03)', offset: 0.3, easing: 'ease-in' }, { transform: 'translateY(0) scale(1.02,.97)', offset: 0.55 }, { transform: 'translateY(-5%)', offset: 0.75 }, { transform: 'none' }], { duration: 620, delay: i * 90, easing: 'ease-out' });
        if (won) { const f = at(u.key, 0.95), c = at(u.key); vx.pillar(f.x, f.y, '#ffe08a', 26, c.h * 1.3, 0.8); vx.motes(f.x, f.y - c.h * 0.4, '#ffe9a0', 14, c.w * 0.5, 120, 1.2); }
      });
      if (won) vx.flash('#fff3c8', 0.3, 0.45, 0.1);
    }

    // Nach „Überspringen“: Endzustand ohne Animationen zeigen
    function settle() {
      for (const k in pend) pend[k] = 0;
      units.style.visibility = '';
      for (const u of battle.all()) if (!u.alive) fall(u);
      draw();
    }

    // Millisekunden, bis der letzte Treffer gelandet und der letzte Kämpfer gefallen ist
    const rest = () => Math.max(0, lastDue - now());

    return Object.assign(api, { life, rest, puppen: G, handle, tally, draw, intro, settle, cheer, setSpeed: (s) => { speed = s; vx.quality = s >= 4 ? 0.45 : s >= 2 ? 0.75 : 1; } });
  };
}
