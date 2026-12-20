// Fünf Reiche – animierte Kampfbühne: Teams laufen ein, Nahkämpfer stürmen vor, Schützen und Magier schießen
{
  const FR = window.FR;
  const FX_COLOR = { eisen: '#ffd76a', glut: '#ff7a2a', nebel: '#7dffa0', frost: '#9fe8ff', sturm: '#c29bff' };
  const MAX_FX = 14;
  const num = (n) => (FR.fmtNum ? FR.fmtNum(n) : n); // Effekte pro Bild, damit 4× flüssig bleibt

  function spriteHtml(u) {
    if (u.isBoss) {
      return `<img src="art/bosses/${u.nation}.webp" alt="" draggable="false" onerror="this.replaceWith(Object.assign(document.createElement('span'),{innerHTML:FR.bossSvg({nation:'${u.nation}'})}))">`;
    }
    return `<img src="art/sprites/${u.heroId}.webp" alt="" draggable="false" onerror="this.onerror=null;this.src='art/heroes/${u.heroId}.webp'">`;
  }

  // Aufstellung: Nahkämpfer vorne, Fernkämpfer hinten; Tiefe (y) bestimmt Größe und Reihenfolge
  function formation(units) {
    let front = units.filter((u) => u.isBoss || (FR.ROLES[u.role] && FR.ROLES[u.role].front));
    let back = units.filter((u) => !front.includes(u));
    while (back.length > 3 && front.length < 2) front.push(back.shift());
    if (!front.length) { front = back; back = []; }
    const spread = (n, lo, hi) => (n === 1 ? [(lo + hi) / 2] : Array.from({ length: n }, (_, i) => lo + (i * (hi - lo)) / (n - 1)));
    const pos = new Map();
    spread(front.length, 0.7, 0.93).forEach((y, i) => pos.set(front[i], { x: 37 + (i % 2 ? -3 : 1), y }));
    spread(back.length, 0.66, 0.9).forEach((y, i) => pos.set(back[i], { x: 19 + (i % 2 ? 3 : -2), y }));
    return pos;
  }

  FR.battleStage = function (arena, battle) {
    const units = arena.querySelector('.units'), fx = arena.querySelector('.fx'), world = arena.querySelector('.world');
    const node = {}, unitOf = {};
    let speed = 1, busyUntil = {}, fxCount = 0;
    const now = () => performance.now();
    const ms = (x) => Math.max(70, x / Math.min(speed, 4));

    battle.sides.forEach((list, side) => {
      const pos = formation(list);
      for (const u of list) {
        unitOf[u.key] = u;
        let { x, y } = pos.get(u);
        if (side === 1) x = 100 - x;
        if (u.isBoss) { x = 76; y = 0.88; }
        const s = u.isBoss ? 1 : 0.74 + (y - 0.62) * 1.0;
        const nat = FR.NATIONS[u.nation] || {};
        const d = document.createElement('div');
        d.className = 'ft s' + side + (u.isBoss ? ' boss' : '');
        d.style.cssText = `left:${x}%;top:${y * 100}%;--s:${s.toFixed(3)};z-index:${Math.round(y * 100)};--nc:${nat.color || '#fff'};--tc:${u.tier ? FR.tier(u.tier).color : '#e8453c'}`;
        d.innerHTML = `<div class="shadow"></div><div class="mv"><div class="body" style="animation-delay:-${(Math.random() * 2).toFixed(2)}s">${spriteHtml(u)}</div><div class="bubble"></div>
          ${u.isBoss ? '' : `<div class="hud"><span class="tg">${u.tier ? FR.tier(u.tier).name.replace('Elite SS+', 'E') : ''}</span><i class="hp"><b></b></i></div>`}</div>`;
        units.appendChild(d);
        node[u.key] = d;
      }
    });

    // Mittelpunkt eines Kämpfers in Bühnen-Koordinaten (fy: 0 = Kopf, 1 = Füße)
    function at(key, fy = 0.45) {
      const r = node[key].getBoundingClientRect(), a = arena.getBoundingClientRect();
      return { x: r.left - a.left + r.width / 2, y: r.top - a.top + r.height * fy, w: r.width, h: r.height };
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

    function float(key, text, cls, fy = 0.08) {
      const p = at(key, fy);
      const e = fxEl('num ' + (cls || ''), p.x + (Math.random() * 30 - 15), p.y);
      e.textContent = text;
      kill(e, e.animate([{ transform: 'translate(-50%,0) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-14px) scale(1.15)', opacity: 1, offset: 0.18 }, { transform: 'translate(-50%,-46px) scale(1)', opacity: 0 }], { duration: 950, easing: 'ease-out' }));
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
    function flash(key) {
      if (now() - (lastFlash[key] || 0) < 300) return; // häufige Treffer (Boss) nicht dauerhaft aufblitzen lassen
      lastFlash[key] = now();
      const b = node[key].querySelector('.body');
      b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
      setTimeout(() => b.classList.remove('hit'), 110);
    }
    function shake(power) {
      world.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${power}px,${-power / 2}px)` }, { transform: `translate(${-power}px,${power / 2}px)` }, { transform: 'translate(0,0)' }], { duration: 200 });
      units.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${power}px,${-power / 2}px)` }, { transform: `translate(${-power}px,${power / 2}px)` }, { transform: 'translate(0,0)' }], { duration: 200 });
    }

    function lunge(src, tgt, power) {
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
    function projectile(src, tgt, kind, color, big) {
      const a = at(src.key, 0.38), b = at(tgt.key, 0.45);
      const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
      const d = ms(Math.min(520, 160 + dist * (kind === 'orb' ? 1.0 : 0.6)));
      const e = fxEl('proj ' + kind + (big ? ' big' : ''), a.x, a.y);
      e.style.setProperty('--c', color);
      const ang = Math.atan2(dy, dx) * 180 / Math.PI;
      const arc = kind === 'arrow' ? Math.min(60, dist * 0.18) : 0;
      kill(e, e.animate([
        { transform: `translate(-50%,-50%) translate(0,0) rotate(${ang - (arc ? 18 * Math.sign(dx) : 0)}deg)` },
        { transform: `translate(-50%,-50%) translate(${dx / 2}px,${dy / 2 - arc}px) rotate(${ang}deg)`, offset: 0.5 },
        { transform: `translate(-50%,-50%) translate(${dx}px,${dy}px) rotate(${ang + (arc ? 18 * Math.sign(dx) : 0)}deg)` },
      ], { duration: d, easing: 'linear' }));
      if (kind === 'bullet') { const m = fxEl('burst', a.x, a.y); m.style.setProperty('--c', '#ffe08a'); kill(m, m.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(.7)', opacity: 0 }], { duration: 160 })); }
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

    function handle(events) {
      fxCount = 0;
      const casting = {};
      const deaths = [];
      for (const e of events) {
        if (e.type === 'cast') {
          const u = unitOf[e.src];
          casting[e.src] = true;
          ring(e.src, FX_COLOR[u.nation] || '#fff');
          float(e.src, e.text, 'cast', 0);
          castPose(u, ms(420));
        } else if (e.type === 'dmg') {
          const src = unitOf[e.src], tgt = unitOf[e.target];
          if (!src || !tgt) continue;
          const color = FX_COLOR[src.nation] || '#ff6a5a';
          const big = !!casting[e.src] || src.isBoss;
          let delay = 0;
          if (fxCount++ < MAX_FX) {
            const k = kindOf(src, e);
            const free = !(busyUntil[src.key] > now());
            if (k === 'melee') delay = free ? lunge(src, tgt, big) : 0;
            else {
              if (free && !casting[e.src]) recoil(src, ms(260));
              delay = projectile(src, tgt, k, color, big);
            }
            setTimeout(() => {
              if (k === 'melee') slash(tgt.key, src.side === 0 ? 1 : -1, src.isBoss ? '#ff5a4a' : color);
              burst(tgt.key, k === 'melee' ? '#fff3d0' : color, big);
              flash(tgt.key);
              float(tgt.key, num(e.amount), e.crit ? 'crit' : (tgt.side === 0 ? 'hurt' : ''));
              if (e.crit || src.isBoss) shake(e.crit ? 5 : 3);
            }, delay);
          } else if (fxCount < MAX_FX + 6) float(tgt.key, num(e.amount), e.crit ? 'crit' : '');
          if (e.label) float(e.src, e.label, 'cast', 0);
        } else if (e.type === 'heal') {
          if (fxCount++ < MAX_FX) { sparkle(e.target); float(e.target, '+' + num(e.amount), 'heal'); }
        } else if (e.type === 'miss') {
          const t = unitOf[e.target], dir = t.side === 0 ? -1 : 1;
          setTimeout(() => {
            node[t.key].querySelector('.mv').animate([{ transform: 'none' }, { transform: `translateX(${dir * 16}px)`, offset: 0.4 }, { transform: 'none' }], { duration: ms(300) });
            float(t.key, 'Verfehlt', 'miss');
          }, ms(220));
        } else if (e.type === 'down') deaths.push(unitOf[e.target]);
        else if (e.type === 'special') banner(e.text);
      }
      deaths.forEach((u) => setTimeout(() => fall(u), ms(320)));
    }

    function banner(text) {
      const e = fxEl('banner', arena.clientWidth / 2, arena.clientHeight * 0.32);
      e.textContent = text;
      kill(e, e.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.1)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.8 }, { transform: 'translate(-50%,-60%) scale(1)', opacity: 0 }], { duration: 1400 }));
    }

    function draw() {
      for (const u of battle.all()) {
        const n = node[u.key];
        if (!n) continue;
        const hp = n.querySelector('.hp b');
        if (hp) hp.style.width = Math.max(0, (u.hp / u.maxHp) * 100) + '%';
        n.classList.toggle('shielded', u.shield > 0 && u.alive);
      }
    }

    // Einmarsch: beide Teams laufen von den Rändern auf ihre Positionen
    function intro(done) {
      const w = arena.clientWidth;
      let longest = 0;
      for (const u of battle.all()) {
        const n = node[u.key], dir = u.side === 0 ? -1 : 1;
        const d = 1150 + Math.random() * 250;
        longest = Math.max(longest, d);
        n.classList.add('walk');
        n.animate([{ transform: `translateX(${dir * w * 0.62}px)` }, { transform: 'none' }], { duration: d, easing: 'cubic-bezier(.25,.6,.35,1)' })
          .finished.then(() => n.classList.remove('walk'));
      }
      setTimeout(() => { banner('Kampf!'); setTimeout(done, 450); }, longest);
    }

    // Nach „Überspringen“: Endzustand ohne Animationen zeigen
    function settle() {
      for (const u of battle.all()) if (!u.alive && !node[u.key].classList.contains('dead')) fall(u);
      draw();
    }

    return { handle, draw, intro, settle, setSpeed: (s) => (speed = s) };
  };
}
