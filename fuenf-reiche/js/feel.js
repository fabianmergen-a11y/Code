// Fünf Reiche – Spielgefühl: Vibration, Zahlen, fliegende Belohnungen, Wischgesten, Vorladen
{
  const FR = (window.FR = window.FR || {});
  const KEY = 'fuenfReiche.haptik';
  let on = true;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) { /* Speicher gesperrt */ }
  const calm = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  FR.calm = calm;

  // ---------- Vibration (Android; iPhones kennen sie im Browser nicht) ----------
  FR.haptic = {
    get can() { return !!navigator.vibrate; },
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* egal */ } if (on) FR.buzz(20); return on; },
  };
  FR.buzz = (p) => { if (on && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) { /* vom Browser gesperrt */ } } };

  // ---------- Neuzeichnen ohne Flackern ----------
  // Gleicht vorhandene Elemente mit neuem HTML ab: Bilder, Animationen, Scrollstände und Eingaben bleiben erhalten.
  const kind = (n) => (n.nodeType !== 1 ? n.nodeType : n.nodeName + '|' + (n.id || n.getAttribute('data-key') || (n.getAttribute('class') || '').split(' ')[0]));
  function attrs(a, b) {
    for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
    for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !(name === 'open' && a.nodeName === 'DETAILS')) a.removeAttribute(name);
  }
  function sync(a, b) {
    let x = a.firstChild, y = b.firstChild;
    while (y) {
      const ny = y.nextSibling;
      if (!x) a.appendChild(y);
      else {
        const nx = x.nextSibling;
        if (kind(x) === kind(y)) {
          if (x.nodeType === 1) { if (!x.isEqualNode(y)) { attrs(x, y); if (x.nodeName !== 'INPUT') sync(x, y); } } else if (x.data !== y.data) x.data = y.data;
        } else a.replaceChild(y, x);
        x = nx;
      }
      y = ny;
    }
    while (x) { const nx = x.nextSibling; a.removeChild(x); x = nx; }
  }
  FR.morph = (el, html) => { const t = document.createElement('template'); t.innerHTML = html; sync(el, t.content); };

  // ---------- Zahlen zählen hoch statt zu springen ----------
  const run = new WeakMap();
  FR.countTo = (el, v, fmt) => {
    const o = run.get(el);
    if (o && o.to === v) return;
    const from = o ? o.now : v;
    if (o) cancelAnimationFrame(o.raf);
    const st = { to: v, now: from, raf: 0 };
    run.set(el, st);
    if (from === v || calm() || document.hidden) { st.now = v; el.textContent = fmt(v); return; }
    const t0 = performance.now(), d = 480;
    const step = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / d)), e = 1 - Math.pow(1 - k, 3);
      st.now = k < 1 ? from + (v - from) * e : v;
      el.textContent = fmt(st.now);
      if (k < 1) st.raf = requestAnimationFrame(step);
    };
    st.raf = requestAnimationFrame(step);
    const p = el.closest('[data-bump]') || el;
    if (v > from) p.animate([{ transform: 'none' }, { transform: 'scale(1.14)', offset: 0.35 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
  };

  // ---------- Fliegende Belohnungen: vom Tipp zur Anzeige oben ----------
  const layer = () => {
    let l = document.getElementById('flys');
    if (!l) { l = document.createElement('div'); l.id = 'flys'; l.setAttribute('aria-hidden', 'true'); document.getElementById('app').appendChild(l); }
    return l;
  };
  FR.fly = (icon, from, target, n) => {
    const to = typeof target === 'string' ? document.querySelector(target) : target;
    if (!to || calm() || document.hidden) return;
    const l = layer(), a = l.getBoundingClientRect(), r = to.getBoundingClientRect();
    if (!r.width) return;
    const x0 = from.x - a.left, y0 = from.y - a.top, x1 = r.left - a.left + Math.min(20, r.width / 2), y1 = r.top - a.top + r.height / 2;
    for (let i = 0; i < Math.min(12, n || 7); i++) {
      const e = document.createElement('i'), an = Math.random() * 6.3, d = 26 + Math.random() * 40;
      e.innerHTML = icon;
      l.appendChild(e);
      const mx = x0 + Math.cos(an) * d, my = y0 + Math.sin(an) * d;
      e.animate([
        { transform: `translate(${x0}px,${y0}px) scale(.3)`, opacity: 0 },
        { transform: `translate(${mx}px,${my}px) scale(1.1)`, opacity: 1, offset: 0.3, easing: 'cubic-bezier(.5,0,.8,.4)' },
        { transform: `translate(${x1}px,${y1}px) scale(.65)`, opacity: 1 },
      ], { duration: 620 + Math.random() * 180, delay: i * 26, fill: 'both', easing: 'ease-out' }).finished.then(() => e.remove(), () => e.remove());
    }
  };

  // Aufsteigende Funken um einen Punkt (Fensterkoordinaten)
  FR.sparkle = (x, y, color, n, spread, host) => {
    if (calm()) return;
    const l = host || layer(), a = l.getBoundingClientRect();
    for (let i = 0; i < (n || 12); i++) {
      const e = document.createElement('i'), dx = (Math.random() * 2 - 1) * (spread || 40), up = 50 + Math.random() * 110, z = 4 + Math.random() * 6;
      e.className = 'spk';
      e.style.cssText = `position:absolute;left:0;top:0;width:${z}px;height:${z}px;border-radius:50%;background:radial-gradient(circle,#fff,${color} 55%,transparent);pointer-events:none;z-index:3`;
      l.appendChild(e);
      const x0 = x - a.left + dx, y0 = y - a.top + (Math.random() * 40 - 20);
      e.animate([{ transform: `translate(${x0}px,${y0}px) scale(.2)`, opacity: 0 }, { transform: `translate(${x0 + dx * 0.15}px,${y0 - up * 0.35}px) scale(1)`, opacity: 1, offset: 0.25 }, { transform: `translate(${x0 + dx * 0.4}px,${y0 - up}px) scale(.3)`, opacity: 0 }], { duration: 700 + Math.random() * 600, delay: Math.random() * 180, fill: 'both', easing: 'ease-out' }).finished.then(() => e.remove(), () => e.remove());
    }
  };

  // ---------- Fenster nach unten wegwischen ----------
  FR.swipeClose = (box, scroller, close) => {
    let y0 = 0, t0 = 0, dy = 0, drag = false;
    box.addEventListener('touchstart', (e) => {
      const inner = e.target.closest('.ptrack,.odds ul');
      drag = e.touches.length === 1 && scroller.scrollTop <= 0 && !(inner && inner.scrollTop > 0) && !e.target.closest('input');
      y0 = e.touches[0].clientY; t0 = performance.now(); dy = 0;
    }, { passive: true });
    box.addEventListener('touchmove', (e) => {
      if (!drag) return;
      dy = e.touches[0].clientY - y0;
      if (dy < 0 || scroller.scrollTop > 0) { dy = 0; box.style.transform = ''; if (scroller.scrollTop > 0) drag = false; return; }
      if (dy > 6) { box.style.transition = 'none'; box.style.transform = `translateY(${dy}px)`; }
    }, { passive: true });
    const end = () => {
      if (!drag) return;
      drag = false;
      box.style.transition = '';
      const v = dy / Math.max(1, performance.now() - t0);
      if (dy > 120 || (dy > 40 && v > 0.55)) close(dy); else box.style.transform = '';
    };
    box.addEventListener('touchend', end);
    box.addEventListener('touchcancel', end);
  };

  // ---------- Bilder vorladen ----------
  FR.preload = (list, step) => {
    let done = 0;
    const all = [...new Set(list)];
    return Promise.all(all.map((src) => new Promise((ok) => {
      const i = new Image(), f = () => { done++; if (step) step(done / all.length); ok(); };
      i.onload = f; i.onerror = f; i.src = src;
    })));
  };
}
