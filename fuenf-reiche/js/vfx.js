// Fünf Reiche – Partikel-Effekte der Kampfbühne (Canvas, additiv gemischt)
// Jede Nation hat ein Element; die Stärke der Effekte wächst mit der Stufe des Helden (0 = C … 6 = Elite).
{
  const FR = window.FR;
  const ELEM = {
    eisen: { c: '#ffcf4a', c2: '#fff4c8', c3: '#ff9d2a' },
    glut: { c: '#ff6a1a', c2: '#ffd27a', c3: '#ff2a10' },
    nebel: { c: '#4dff88', c2: '#e0ffe6', c3: '#1fae5a' },
    frost: { c: '#7fdcff', c2: '#ffffff', c3: '#3a8cff' },
    sturm: { c: '#a87cff', c2: '#f1e6ff', c3: '#5ad0ff' },
    boss: { c: '#ff3020', c2: '#ffb199', c3: '#7a0a30' },
  };
  FR.ELEM = ELEM;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const glowCache = {};
  function glow(color) {
    if (glowCache[color]) return glowCache[color];
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.22, color);
    gr.addColorStop(0.55, color + '55');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
    return (glowCache[color] = c);
  }

  FR.vfx = function (arena, before) {
    const cv = document.createElement('canvas');
    cv.className = 'vfx';
    arena.insertBefore(cv, before || null);
    const g = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1, last = performance.now();
    const P = [], S = [];
    const api = { quality: 1 };
    function size() {
      dpr = Math.min(2, window.devicePixelRatio || 1) * (FR.fein || 1);
      W = arena.clientWidth; H = arena.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    size();

    const part = (o) => { if (P.length < 1100) P.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, life: 1, age: 0, size: 3, color: '#fff', drag: 0.97, kind: 'dot', rot: 0, vr: 0 }, o)); };
    // Form mit eigener Zeichenfunktion; mode 'dim' zeichnet normal (abdunkeln), sonst additiv
    const shape = (dur, draw, delay = 0, mode) => S.push({ age: -delay, dur, draw, mode, prev: 0 });

    function drawP(p, k) {
      const sz = p.size * (1 - k * 0.6);
      g.globalAlpha = Math.max(0, p.alpha != null ? p.alpha * (1 - k) : 1 - k * k);
      switch (p.kind) {
        case 'dot': g.drawImage(glow(p.color), p.x - sz * 2, p.y - sz * 2, sz * 4, sz * 4); break;
        case 'streak': {
          const v = Math.hypot(p.vx, p.vy), l = Math.min(46, v * 0.045 + 3), a = Math.atan2(p.vy, p.vx);
          g.strokeStyle = p.color; g.lineWidth = sz * 0.7; g.lineCap = 'round';
          g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - Math.cos(a) * l, p.y - Math.sin(a) * l); g.stroke();
          break;
        }
        case 'shard': case 'leaf': case 'flake': {
          g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
          if (p.kind === 'shard') { g.fillStyle = p.color; g.beginPath(); g.moveTo(0, -sz * 2.2); g.lineTo(sz * 0.6, 0); g.lineTo(0, sz * 1.4); g.lineTo(-sz * 0.6, 0); g.closePath(); g.fill(); }
          else if (p.kind === 'leaf') { g.fillStyle = p.color; g.beginPath(); g.ellipse(0, 0, sz * 1.7, sz * 0.6, 0, 0, Math.PI * 2); g.fill(); }
          else { g.strokeStyle = p.color; g.lineWidth = 1.3; for (let i = 0; i < 3; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(-sz, 0); g.lineTo(sz, 0); g.stroke(); } }
          g.restore();
          break;
        }
      }
    }

    function loop(now) {
      if (!cv.isConnected) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (Math.abs(arena.clientWidth - W) > 1 || Math.abs(arena.clientHeight - H) > 1) size();
      g.clearRect(0, 0, W, H);
      for (let i = S.length - 1; i >= 0; i--) {
        const s = S[i];
        s.age += dt;
        if (s.age < 0) continue;
        const k = s.age / s.dur;
        if (k >= 1) { S.splice(i, 1); continue; }
        g.save();
        g.globalCompositeOperation = s.mode ? 'source-over' : 'lighter';
        s.draw(k, s.age - s.prev);
        s.prev = s.age;
        g.restore();
      }
      g.globalCompositeOperation = 'lighter';
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i];
        p.age += dt;
        if (p.age >= p.life) { P.splice(i, 1); continue; }
        const f = Math.pow(p.drag, dt * 60);
        p.vx = (p.vx + p.ax * dt) * f; p.vy = (p.vy + p.ay * dt) * f;
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        drawP(p, p.age / p.life);
      }
      g.globalAlpha = 1;
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);

    const env = (k, a = 0.15, b = 0.7) => (k < a ? k / a : k > b ? (1 - k) / (1 - b) : 1);
    const n = (x) => Math.max(1, Math.round(x * api.quality));

    // ---------- Grundbausteine ----------
    api.sparks = (x, y, color, cnt, spd = 300, grav = 260) => {
      for (let i = 0; i < n(cnt); i++) { const a = rnd(0, Math.PI * 2), v = rnd(0.35, 1) * spd; part({ kind: 'streak', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - spd * 0.25, ay: grav, drag: 0.9, life: rnd(0.25, 0.55), size: rnd(1.6, 3), color }); }
    };
    api.motes = (x, y, color, cnt, spread = 20, rise = 90, life = 0.9) => {
      for (let i = 0; i < n(cnt); i++) part({ x: x + rnd(-spread, spread), y: y + rnd(-spread * 0.4, spread * 0.4), vx: rnd(-15, 15), vy: -rnd(rise * 0.4, rise), drag: 0.97, life: rnd(life * 0.6, life), size: rnd(2, 4.5), color });
    };
    api.ring = (x, y, color, r0, r1, dur, w = 3, flat = 0.34, delay = 0) => shape(dur, (k) => {
      const r = r0 + (r1 - r0) * (1 - Math.pow(1 - k, 3));
      g.globalAlpha = 1 - k;
      g.strokeStyle = color; g.lineWidth = w * 3 * (1 - k) + 1; g.globalAlpha = (1 - k) * 0.35;
      g.beginPath(); g.ellipse(x, y, r, r * flat, 0, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#fff'; g.lineWidth = w * (1 - k) + 0.5; g.globalAlpha = 1 - k;
      g.beginPath(); g.ellipse(x, y, r, r * flat, 0, 0, Math.PI * 2); g.stroke();
    }, delay);
    api.flash = (color, a = 0.5, dur = 0.3, delay = 0) => shape(dur, (k) => { g.globalAlpha = a * (1 - k); g.fillStyle = color; g.fillRect(0, 0, W, H); }, delay);
    api.dim = (dur, a = 0.5) => shape(dur, (k) => { g.globalAlpha = a * env(k, 0.12, 0.7); g.fillStyle = '#05020a'; g.fillRect(0, 0, W, H); }, 0, 'dim');
    api.glowBall = (x, y, color, r, dur, delay = 0) => shape(dur, (k) => { g.globalAlpha = env(k, 0.1, 0.4); const s = r * (0.6 + k * 0.8); g.drawImage(glow(color), x - s, y - s, s * 2, s * 2); }, delay);
    // Lichtsäule (Heilung, Aufladen)
    api.pillar = (x, yFoot, color, w, h, dur, delay = 0) => shape(dur, (k) => {
      const a = env(k, 0.15, 0.55), ww = w * (0.4 + 0.6 * Math.sin(Math.min(1, k * 2) * Math.PI / 2));
      const gr = g.createLinearGradient(0, yFoot - h, 0, yFoot);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, color); gr.addColorStop(1, '#ffffff');
      g.globalAlpha = a * 0.55; g.fillStyle = gr; g.fillRect(x - ww / 2, yFoot - h, ww, h);
      g.globalAlpha = a * 0.9; g.fillRect(x - ww / 7, yFoot - h, ww / 3.5, h);
    }, delay);
    // Zauberkreis am Boden: zwei Ringe, Runenstriche, rotierendes Hexagramm
    api.circle = (x, y, color, r, dur, flat = 0.32) => shape(dur, (k, dt) => {
      const a = env(k, 0.18, 0.72), rot = k * 2.4, rr = r * (0.7 + 0.3 * Math.min(1, k * 4));
      g.translate(x, y); g.scale(1, flat);
      g.globalAlpha = a * 0.22; g.drawImage(glow(color), -rr * 1.1, -rr * 1.1, rr * 2.2, rr * 2.2);
      g.globalAlpha = a; g.strokeStyle = color; g.lineWidth = 2.4 / flat * 0.5;
      g.beginPath(); g.arc(0, 0, rr, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(0, 0, rr * 0.82, 0, Math.PI * 2); g.stroke();
      g.save(); g.rotate(-rot * 0.6);
      for (let i = 0; i < 24; i++) { g.rotate(Math.PI / 12); g.beginPath(); g.moveTo(rr * 0.84, 0); g.lineTo(rr * (i % 3 ? 0.9 : 0.97), 0); g.stroke(); }
      g.restore(); g.rotate(rot);
      g.strokeStyle = '#fff'; g.globalAlpha = a * 0.85; g.lineWidth = 1.6 / flat * 0.5;
      for (let t = 0; t < 2; t++) { g.beginPath(); for (let i = 0; i <= 3; i++) { const ang = t * Math.PI / 3 + i * (Math.PI * 2 / 3); const px = Math.cos(ang) * rr * 0.8, py = Math.sin(ang) * rr * 0.8; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); }
      g.beginPath(); g.arc(0, 0, rr * 0.4, 0, Math.PI * 2); g.stroke();
    });
    // Leuchtspur hinter einem Geschoss (gleiche Bahn wie das DOM-Geschoss)
    api.trail = (a, b, dur, color, arc, big) => shape(dur, (k) => {
      const kk = Math.min(1, k);
      const x = a.x + (b.x - a.x) * kk, y = a.y + (b.y - a.y) * kk - arc * 4 * kk * (1 - kk);
      for (let i = 0; i < (big ? 3 : 2); i++) part({ x: x + rnd(-2, 2), y: y + rnd(-2, 2), vx: rnd(-20, 20), vy: rnd(-20, 20), drag: 0.9, life: rnd(0.18, 0.35), size: rnd(1.8, big ? 4.5 : 3), color });
    });
    // Blitz von oben, flackernd und verzweigt
    api.bolt = (x0, y0, x1, y1, color, dur = 0.32, width = 3, delay = 0) => shape(dur, (k) => {
      if (Math.random() < 0.25) return; // Flackern
      const seg = 9, pts = [[x0, y0]];
      for (let i = 1; i < seg; i++) { const t = i / seg; pts.push([x0 + (x1 - x0) * t + rnd(-18, 18), y0 + (y1 - y0) * t + rnd(-6, 6)]); }
      pts.push([x1, y1]);
      const path = () => { g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); };
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.globalAlpha = (1 - k) * 0.5; g.strokeStyle = color; g.lineWidth = width * 4; path(); g.stroke();
      g.globalAlpha = 1 - k; g.strokeStyle = '#fff'; g.lineWidth = width; path(); g.stroke();
      const [bx, by] = pts[4];
      g.globalAlpha = (1 - k) * 0.7; g.strokeStyle = color; g.lineWidth = width * 0.7;
      g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + rnd(-50, 50), by + rnd(20, 60)); g.stroke();
    }, delay);
    // Goldene Klinge fällt vom Himmel
    api.blade = (x, y, color, len, dur, delay = 0) => shape(dur, (k) => {
      const fallK = Math.min(1, k / 0.3), ease = fallK * fallK;
      const tipY = y - (1 - ease) * (y + 40), a = k < 0.3 ? 1 : 1 - (k - 0.3) / 0.7;
      g.globalAlpha = a * 0.5; g.drawImage(glow(color), x - len * 0.35, tipY - len * 0.9, len * 0.7, len * 0.9);
      g.globalAlpha = a; g.fillStyle = '#fff';
      g.beginPath(); g.moveTo(x, tipY); g.lineTo(x + len * 0.06, tipY - len * 0.75); g.lineTo(x - len * 0.06, tipY - len * 0.75); g.closePath(); g.fill();
      g.fillStyle = color; g.fillRect(x - len * 0.18, tipY - len * 0.78, len * 0.36, len * 0.05); g.fillRect(x - len * 0.035, tipY - len, len * 0.07, len * 0.22);
    }, delay);
    // Eisstacheln brechen aus dem Boden
    api.spikes = (x, y, color, cnt, h, dur, delay = 0) => {
      const sp = Array.from({ length: cnt }, (_, i) => ({ dx: (i - (cnt - 1) / 2) * (h * 0.22) + rnd(-6, 6), hh: h * rnd(0.55, 1), tilt: rnd(-0.35, 0.35) }));
      shape(dur, (k) => {
        const grow = Math.min(1, k / 0.18), a = k < 0.7 ? 1 : (1 - k) / 0.3;
        sp.forEach((s) => {
          g.save(); g.translate(x + s.dx, y); g.rotate(s.tilt);
          const hh = s.hh * (1 - Math.pow(1 - grow, 3)), w = s.hh * 0.16;
          const gr = g.createLinearGradient(-w, 0, w, 0); gr.addColorStop(0, '#d8f6ff'); gr.addColorStop(0.45, '#ffffff'); gr.addColorStop(0.55, color); gr.addColorStop(1, '#2a6fc0');
          g.globalAlpha = a * 0.95; g.fillStyle = gr; g.shadowColor = color; g.shadowBlur = 12;
          g.beginPath(); g.moveTo(0, -hh); g.lineTo(w, 0); g.lineTo(-w, 0); g.closePath(); g.fill();
          g.shadowBlur = 0; g.strokeStyle = '#ffffff'; g.lineWidth = 1; g.globalAlpha = a * 0.9;
          g.beginPath(); g.moveTo(0, -hh); g.lineTo(0, 0); g.stroke();
          g.restore();
        });
      }, delay, 'solid');
      setTimeout(() => sp.forEach((s) => { for (let i = 0; i < 3; i++) part({ kind: 'shard', x: x + s.dx, y: y - s.hh * rnd(0.2, 0.8), vx: rnd(-140, 140), vy: -rnd(60, 220), ay: 500, drag: 0.98, life: rnd(0.4, 0.7), size: rnd(2.5, 4), rot: rnd(0, 6), vr: rnd(-10, 10), color: pick(['#ffffff', color]) }); }), (delay + dur * 0.7) * 1000);
    };
    // Schutzkuppel
    api.dome = (x, y, color, r, dur) => shape(dur, (k) => {
      const a = env(k, 0.15, 0.6), rr = r * (0.85 + 0.15 * Math.min(1, k * 5));
      g.globalAlpha = a * 0.28; g.fillStyle = color;
      g.beginPath(); g.ellipse(x, y, rr, rr * 1.15, 0, Math.PI, 0); g.ellipse(x, y, rr, rr * 0.3, 0, 0, Math.PI); g.fill();
      g.globalAlpha = a; g.strokeStyle = '#fff'; g.lineWidth = 1.6;
      g.beginPath(); g.ellipse(x, y, rr, rr * 1.15, 0, Math.PI, 0); g.stroke();
      g.globalAlpha = a * 0.6; g.strokeStyle = color;
      for (let i = 1; i < 4; i++) { g.beginPath(); g.ellipse(x, y, rr * (i / 4), rr * 1.15, 0, Math.PI, 0); g.stroke(); }
      g.beginPath(); g.ellipse(x, y - rr * 0.55, rr * 0.86, rr * 0.18, 0, 0, Math.PI * 2); g.stroke();
    });
    // Partikel über eine Dauer ausstoßen
    api.emit = (dur, fn, delay = 0) => shape(dur, (k, dt) => fn(dt, k), delay);

    // ---------- Bewegung: Staub, Kraft sammeln, Mündungsfeuer, Atem, Bodenwelle ----------
    // Staub an den Füßen (Anlauf, Landung, Sturz)
    api.dust = (x, y, cnt = 6, w = 16) => {
      for (let i = 0; i < n(cnt); i++) { const d = Math.random() < 0.5 ? -1 : 1, r = rnd(5, 10), life = rnd(0.35, 0.6), x0 = x + rnd(-w, w) * 0.5, v = d * rnd(15, 60), up = rnd(6, 26); shape(life, (k) => { const s = r * (0.6 + k * 1.3), e = 1 - (1 - k) ** 2; g.globalAlpha = 0.3 * (1 - k); g.fillStyle = '#cbb999'; g.beginPath(); g.arc(x0 + v * e * life, y - up * e * life - s * 0.3, s, 0, Math.PI * 2); g.fill(); }, 0, 'solid'); }
    };
    // Kraft sammelt sich an der Waffe: Funken fliegen auf einen bewegten Punkt zu
    api.charge = (pos, color, dur, p = 0) => shape(dur, (k) => {
      const q = pos(); if (!q) return; const s = (10 + p * 4) * (0.35 + k * 0.9) * (0.9 + 0.1 * Math.sin(k * 60));
      g.globalAlpha = 0.35 + k * 0.6; g.drawImage(glow(color), q[0] - s * 1.6, q[1] - s * 1.6, s * 3.2, s * 3.2); g.globalAlpha = Math.min(1, k * 1.3); g.drawImage(glow('#ffffff'), q[0] - s * 0.6, q[1] - s * 0.6, s * 1.2, s * 1.2);
      if (k < 0.85 && Math.random() < 0.55 + p * 0.07) for (let i = 0; i < n(1 + p * 0.4); i++) { const a = rnd(0, Math.PI * 2), r = rnd(26, 46 + p * 6), l = 0.26; part({ kind: 'streak', x: q[0] + Math.cos(a) * r, y: q[1] + Math.sin(a) * r, vx: (-Math.cos(a) * r) / l, vy: (-Math.sin(a) * r) / l, drag: 1, life: l, size: rnd(1.4, 2.6), color }); }
    });
    // Mündungsfeuer mit Rauch in Schussrichtung
    api.muzzle = (x, y, a, color, big) => {
      const l = big ? 46 : 30;
      shape(0.12, (k) => { g.translate(x, y); g.rotate(a); g.globalAlpha = 1 - k; g.fillStyle = color; for (const [r, t] of [[1, 0], [0.62, 0.5], [0.62, -0.5]]) { g.save(); g.rotate(t); g.beginPath(); g.moveTo(0, -l * 0.13); g.lineTo(l * r * (0.7 + k * 0.5), 0); g.lineTo(0, l * 0.13); g.fill(); g.restore(); } g.drawImage(glow('#fff2c0'), -l * 0.5, -l * 0.5, l, l); });
      for (let i = 0; i < n(big ? 6 : 4); i++) { const v = rnd(20, 90), r = rnd(4, 9), b = a + rnd(-0.35, 0.35), life = rnd(0.4, 0.75); shape(life, (k) => { const e = 1 - (1 - k) ** 2, s = r * (0.7 + k * 1.6); g.globalAlpha = 0.26 * (1 - k); g.fillStyle = '#d8d4cc'; g.beginPath(); g.arc(x + Math.cos(b) * v * e * life, y + Math.sin(b) * v * e * life - 14 * k, s, 0, Math.PI * 2); g.fill(); }, 0, 'solid'); }
      for (let i = 0; i < n(5); i++) { const b = a + rnd(-0.3, 0.3), v = rnd(160, 380); part({ kind: 'streak', x, y, vx: Math.cos(b) * v, vy: Math.sin(b) * v, drag: 0.9, life: rnd(0.12, 0.26), size: rnd(1.4, 2.4), color }); }
    };
    // Atemstoß vom Maul zum Ziel
    api.breath = (pos, to, el, dur, p = 0) => {
      const E = ELEM[el] || ELEM.eisen;
      shape(dur, (k, dt) => { const q = pos(); if (!q) return; const dx = to.x - q[0], dy = to.y - q[1], l = 0.34; for (let i = 0; i < n(dt * (110 + p * 40)); i++) part({ kind: el === 'frost' ? pick(['flake', 'dot']) : 'dot', x: q[0], y: q[1], vx: dx / l * rnd(0.75, 1.1) + rnd(-30, 30), vy: dy / l * rnd(0.75, 1.1) + rnd(-50, 50), drag: 0.985, life: l * rnd(0.8, 1.2), size: rnd(3, 7 + p), rot: rnd(0, 6), color: pick([E.c, E.c2, E.c3]) }); });
    };
    // Schlag auf den Boden: Welle, Brocken und Staub
    api.quake = (x, y, color, r = 90) => {
      api.ring(x, y, color, 8, r, 0.45, 5, 0.26); api.ring(x, y, '#ffffff', 4, r * 0.65, 0.35, 2.5, 0.26); api.dust(x, y, 12, r * 0.9);
      for (let i = 0; i < n(12); i++) { const a = -Math.PI / 2 + rnd(-1.1, 1.1), v = rnd(140, 380); part({ kind: 'shard', x: x + rnd(-r, r) * 0.4, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 900, drag: 0.99, life: rnd(0.4, 0.7), size: rnd(2, 5), rot: rnd(0, 6), vr: rnd(-12, 12), color: pick(['#8d7a60', '#6b5a48', color]) }); }
    };
    // Schnittwunde aus Licht quer über das Ziel
    api.cut = (x, y, a, len, color, delay = 0) => shape(0.24, (k) => {
      const e = 1 - (1 - Math.min(1, k * 2.4)) ** 3, w = (1 - k) * len * 0.1; g.translate(x, y); g.rotate(a);
      for (const [c, m, o] of [[color, 1.9, 0.6], ['#fff', 0.8, 1]]) { g.globalAlpha = (1 - k) * o; g.fillStyle = c; g.beginPath(); g.moveTo(-len / 2, 0); g.quadraticCurveTo(0, -w * m - len * 0.05, -len / 2 + len * e, 0); g.quadraticCurveTo(0, w * m - len * 0.05, -len / 2, 0); g.fill(); }
    }, delay);

    // ---------- Element-Einschläge ----------
    // x, y = Fußpunkt des Ziels; h = Höhe der Figur; p = Stufe 0…6; s = Größe
    api.strike = (el, x, y, h, p, delay = 0) => {
      const E = ELEM[el] || ELEM.eisen, s = 0.55 + p * 0.12, cy = y - h * 0.45;
      const later = (fn, ms) => setTimeout(fn, (delay * 1000) + ms);
      switch (el) {
        case 'glut':
          api.emit(0.3 + p * 0.05, (dt) => {
            for (let i = 0; i < n(dt * (90 + p * 45)); i++) part({ x: x + rnd(-16, 16) * s, y: y - rnd(0, 10), vx: rnd(-35, 35), vy: -rnd(170, 400) * s, ay: -80, drag: 0.95, life: rnd(0.3, 0.65), size: rnd(3, 6.5) * s, color: pick([E.c, E.c2, E.c3]) });
          }, delay);
          api.glowBall(x, cy, E.c, 70 * s, 0.45, delay);
          later(() => { api.sparks(x, cy, E.c2, 6 + p * 3, 380 * s); api.ring(x, y, E.c, 10, 70 * s, 0.5, 3); }, 60);
          break;
        case 'frost':
          api.spikes(x, y, E.c, 3 + Math.min(4, p), h * 0.55 * s, 0.65 + p * 0.04, delay);
          later(() => { for (let i = 0; i < n(6 + p * 3); i++) part({ kind: 'flake', x: x + rnd(-40, 40) * s, y: cy + rnd(-40, 30), vx: rnd(-30, 30), vy: rnd(-60, 20), drag: 0.96, life: rnd(0.6, 1.1), size: rnd(3, 6), rot: rnd(0, 6), vr: rnd(-3, 3), color: E.c2 }); api.ring(x, y, E.c, 10, 60 * s, 0.45, 3); }, 40);
          break;
        case 'sturm': {
          const strikes = p >= 6 ? 3 : p >= 4 ? 2 : 1;
          for (let i = 0; i < strikes; i++) api.bolt(x + rnd(-30, 30), 0, x + rnd(-6, 6), cy, E.c, 0.28 + p * 0.02, 2 + p * 0.4, delay + i * 0.09);
          api.glowBall(x, cy, E.c3, 60 * s, 0.35, delay);
          later(() => { api.sparks(x, cy, E.c2, 8 + p * 3, 420 * s, 80); api.ring(x, y, E.c, 8, 64 * s, 0.4, 2.5); }, 50);
          if (p >= 4) api.flash(E.c2, 0.12 + p * 0.02, 0.18, delay);
          break;
        }
        case 'nebel':
          api.emit(0.45 + p * 0.04, (dt, k) => {
            for (let i = 0; i < n(dt * (50 + p * 30)); i++) {
              const a = rnd(0, Math.PI * 2), r = rnd(18, 34) * s;
              part({ kind: 'leaf', x: x + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.5 + 20, vx: -Math.sin(a) * 160 * s, vy: -rnd(40, 140), drag: 0.93, life: rnd(0.4, 0.7), size: rnd(2.5, 4.5) * s, rot: a, vr: rnd(-8, 8), color: pick([E.c, E.c3, E.c2]) });
            }
          }, delay);
          later(() => {
            for (let i = 0; i < n(4 + p); i++) part({ kind: 'shard', x: x + rnd(-28, 28) * s, y: y - 4, vx: rnd(-40, 40), vy: -rnd(160, 300) * s, ay: 300, drag: 0.95, life: rnd(0.35, 0.55), size: rnd(3, 5) * s, rot: rnd(-0.3, 0.3), color: E.c3 });
            api.motes(x, cy, E.c, 6 + p * 2, 30 * s, 50, 1.1);
            api.ring(x, y, E.c, 10, 58 * s, 0.5, 3);
          }, 80);
          break;
        case 'boss':
          api.ring(x, y, E.c, 10, 120, 0.55, 5, 0.3, delay);
          later(() => { api.sparks(x, cy, E.c2, 14, 420); api.motes(x, y, E.c3, 8, 40, 60); }, 30);
          break;
        default: // eisen
          if (p >= 2) {
            api.blade(x, y - h * 0.05, E.c, h * (0.55 + p * 0.06), 0.6, delay);
            later(() => { api.sparks(x, y - h * 0.1, E.c2, 8 + p * 3, 380 * s); api.ring(x, y, E.c, 10, 72 * s, 0.5, 3.5); api.glowBall(x, y - h * 0.15, E.c, 50 * s, 0.3); }, 190);
          } else {
            api.glowBall(x, cy, E.c, 40, 0.3, delay);
            later(() => api.sparks(x, cy, E.c2, 8, 320), 20);
          }
      }
      if (p >= 5) later(() => api.ring(x, y, '#ffffff', 20, 130 * s, 0.6, 2.5, 0.3), 120);
    };
    return api;
  };
}
