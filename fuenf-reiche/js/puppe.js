// Fünf Reiche – Puppen-Engine: Kämpfer mit Skelett, in Echtzeit verformt (WebGL)
// Jede Figur besteht aus Körper, zwei Beinen, Rock davor, Waffenarm und Schild. Gelenke stehen in js/rigs.js, die ausgeschnittenen Ebenen in art/rig/.
// Maße: 1 Einheit = 1/100 der Bildhöhe, y nach unten, Winkel im Uhrzeigersinn, alle Figuren blicken nach rechts.
{
  const FR = window.FR, RAD = Math.PI / 180;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t;
  const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ang = (dx, dy) => Math.atan2(dy, dx) / RAD;
  // Winkel so verschieben, dass er höchstens 180° von m entfernt liegt
  const near = (a, m) => a - 360 * Math.round((a - m) / 360);

  // ---------- 2D-Matrizen [a, b, c, d, e, f]: x' = a·x + c·y + e, y' = b·x + d·y + f ----------
  const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  const app = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  // um p drehen (und strecken), danach p nach q schieben
  const turn = (deg, px, py, qx, qy, sx = 1, sy = 1) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD), a = c * sx, b = s * sx, cc = -s * sy, d = c * sy; return [a, b, cc, d, qx - a * px - cc * py, qy - b * px - d * py]; };
  // Knochen P→Q auf P'→Q' legen: drehen und längs strecken
  function bone(px, py, qx, qy, ax, ay, bx, by) {
    const a0 = Math.atan2(qy - py, qx - px), a1 = Math.atan2(by - ay, bx - ax), l0 = Math.hypot(qx - px, qy - py) || 1, k = clamp(Math.hypot(bx - ax, by - ay) / l0, 0.35, 2.4);
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const a = c1 * k * c0 + s1 * s0, b = s1 * k * c0 - c1 * s0, c = c1 * k * s0 - s1 * c0, d = s1 * k * s0 + c1 * c0;
    return [a, b, c, d, ax - a * px - c * py, ay - b * px - d * py];
  }
  // Zwei Knochen von S nach H: wo liegt das Gelenk dazwischen?
  function joint(sx, sy, hx, hy, l1, l2, side) {
    let d = Math.hypot(hx - sx, hy - sy) || 0.01; const max = l1 + l2;
    if (d >= max * 0.999) { const t = l1 / max; return [mix(sx, hx, t), mix(sy, hy, t)]; }
    d = Math.max(d, Math.abs(l1 - l2) + 0.05);
    const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), a = Math.atan2(hy - sy, hx - sx) + side * Math.acos(c);
    return [sx + Math.cos(a) * l1, sy + Math.sin(a) * l1];
  }

  const len0 = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  // Wo gehört der Ellbogen hin? Vor dem Körper zeigt er nach unten und hinten, hinter dem Körper nach unten: 1 oder −1, dazwischen dreht er sich herum
  const ellbogen = (a) => { a -= 360 * Math.floor(a / 360); return a < 180 ? 1 - 2 * sm(100, 132, a) : 2 * sm(252, 288, a) - 1; };

  // ---------- Knochen ----------
  const B = { pelvis: 0, chest: 1, head: 2, tl: 3, sl: 4, fl: 5, tr: 6, sr: 7, fr: 8, ua: 9, fa: 10, wp: 11, ub: 12, fb: 13, hb: 14, sh: 15 }, NB = 16;
  // Kanäle einer Pose; 0 = genau wie gemalt
  const CH = ['px', 'py', 'pr', 'cr', 'hd', 'lx', 'ly', 'rx', 'ry', 'ha', 'hr', 'wa', 'ba', 'br', 'gx', 'gy', 'gr', 'mx', 'my', 'mz', 'rr', 'sx', 'sy', 'breath', 'hide', 'tw', 'zeh', 'eng', 'lz', 'rz', 'lp', 'rp', 'el', 'eb'];
  const zero = () => { const p = {}; for (const c of CH) p[c] = 0; return p; };

  const KNIE = 0.988; // ganz durchgedrückt wird ein Knie nie
  // Aus den gemalten Gelenken alles Feste ableiten
  function prep(r) {
    if (r.ok) return r;
    r.ok = true;
    const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), side = (a, b, c, d) => { const k = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); return Math.abs(k) < 6 ? d : k > 0 ? -1 : 1; };
    r.ch = [mix(r.pv[0], r.nk[0], 0.15), mix(r.pv[1], r.nk[1], 0.15)];
    for (const k of ['A', 'B', 'L', 'R']) { const [s, e, h] = r[k]; r[k + 'l'] = [len(s, e), len(e, h)]; r[k + 's'] = side(s, e, h, k === 'L' || k === 'R' ? -1 : 1); }
    r.a0 = ang(r.A[2][0] - r.A[0][0], r.A[2][1] - r.A[0][1]); r.ar = len(r.A[0], r.A[2]); const n = r.an; if (n) r.Al = [len(n[0], n[1]), len(n[1], n[2])]; r.al = r.Al[0] + r.Al[1];
    r.b0 = ang(r.B[2][0] - r.B[0][0], r.B[2][1] - r.B[0][1]); r.brr = len(r.B[0], r.B[2]); const n2 = r.ab; if (n2) r.Bl = [len(n2[0], n2[1]), len(n2[1], n2[2])]; r.bl = r.Bl[0] + r.Bl[1]; r.fb = r.frei == null ? (r.k === 'haende' || r.two || !r.q ? 1 : 0.12) : r.frei; // fb: wie frei sich der andere Arm vom Körper lösen kann
    r.w0 = r.t ? ang(r.t[0] - r.A[2][0], r.t[1] - r.A[2][1]) : 0;
    r.leg = 1 - (r.robe || 0) * 0.65;
    if (r.q) { // eigene Beine: echte, unveränderliche Längen; q: Rock davor, linkes, rechtes Bein; gy: Höhe der Sohlen im Bild, fp: Neigung der Sohle im Ausschnitt
      const l = r.bn ? [len(r.bn[0], r.bn[1]), len(r.bn[1], r.bn[2])] : r.Ll[0] + r.Ll[1] > r.Rl[0] + r.Rl[1] ? r.Ll : r.Rl, wo = (i) => { const j = r.q[i + 1] ? i : 1 - i, hs = clamp(r.bn ? r.bn[3][1] - r.bn[2][1] : r.gy[j] - r['LR'[j]][2][1], 2, 9); return [j, hs, r.gy[i] - hs]; };
      const weit = [0, 1].map((i) => len(r['LR'[i]][0], [r['LR'[i]][2][0], wo(i)[2]])), sum = r.bn ? len(r.bn[0], r.bn[2]) : Math.max(l[0] + l[1], ...weit.map((d) => d / KNIE + 0.1)); th = clamp(l[0] / (l[0] + l[1]), 0.47, 0.54);
      // Das längere gemalte Bein gibt das Maß vor; das andere darf durch die Perspektive etwas kürzer sein
      const mass = (i) => (r.bn ? sum : clamp(Math.max(weit[i] / KNIE + 0.1, r['LR'[i] + 'l'][0] + r['LR'[i] + 'l'][1]), sum * 0.87, sum));
      r.bein = ['L', 'R'].map((X, i) => {
        const [j, hs, ay] = wo(i), Q = r[X], N = r.bn || r['LR'[j]], T = mass(i) * th, S = mass(i) - T;
        return { T, S, h: Q[0], a: [Q[2][0], ay], hs, von: j, n: N, a1: ang(N[1][0] - N[0][0], N[1][1] - N[0][1]), a2: ang(N[2][0] - N[1][0], N[2][1] - N[1][1]), k1: T / len(N[0], N[1]), k2: S / len(N[1], N[2]), fp: r.fp[j], ruhe: (() => { const K = joint(Q[0][0], Q[0][1] - (r.heb || 0), Q[2][0], ay, T, S, -1); return ang(K[0] - Q[0][0], K[1] - Q[0][1] + (r.heb || 0)); })() }; // bn: Bein aus eigenen Stücken, heb: Hüfte höher als gemalt
      });
    }
    r.grip = r.two ? len(r.A[2], r.B[2]) : 0;
    return r;
  }

  // Sohle um den Ballen (Ferse hoch, g > 0) oder um die Ferse (Spitze hoch, g < 0) kippen: Versatz des Knöchels
  function kipp(g, hs) { const c = Math.cos(g * RAD), s = Math.sin(g * RAD), bx = g > 0 ? 5.2 : -2.4; return [bx * (1 - c) + hs * s, hs * (1 - c) - bx * s]; }
  // Ein Bein stellen: der Fuß steht, wo er steht. Reicht das Bein nicht, hebt sich hinten die Ferse; was dann noch fehlt, kommt als Rest zurück
  function fussort(b, H, dx, dy, dz, g, T) {
    const max = (b.T + b.S) * KNIE; let k, ax, ay, over;
    for (let i = 0; i < 7; i++) { k = kipp(g, b.hs); ax = b.a[0] + dx + k[0]; ay = b.a[1] + dy + k[1] - dz; over = Math.hypot(ax - H[0], ay - H[1]) - max; if (over <= 0 || ax > H[0] + 3 || g > 58) break; g += clamp(over * 2.6, 0, 14); }
    T.g = g; T.x = ax; T.y = ay; return over;
  }

  // Pose → Matrizen aller Knochen
  function solve(r, p, M) {
    const [pvx, pvy] = r.pv; let py = p.py - (r.heb || 0), Tp = turn(p.pr, pvx, pvy, pvx + p.px, pvy + py);
    if (r.q) {
      const F = M.F || (M.F = [{}, {}]), hip = (b) => app(Tp, mix(b.h[0], pvx, p.eng * 0.45), b.h[1]); let low = 0;
      r.bein.forEach((b, i) => {
        const [x, y, z, g] = i ? [p.rx, p.ry, p.rz, p.rp] : [p.lx, p.ly, p.lz, p.lp], H = hip(b); fussort(b, H, x, y, z, g + p.zeh, F[i]);
        // Hüfte sinkt so weit, dass beide stehenden Füße den Boden erreichen
        const max = (b.T + b.S) * KNIE, ex = clamp(F[i].x - H[0], -max * 0.96, max * 0.96), v = F[i].y - Math.sqrt(max * max - ex * ex) - H[1]; low = Math.max(low, v * (1 - sm(0.5, 4, z)));
      });
      py += low; Tp = turn(p.pr, pvx, pvy, pvx + p.px, pvy + py);
      r.bein.forEach((b, i) => {
        const max = (b.T + b.S) * KNIE, f = F[i], H = hip(b), d = Math.hypot(f.x - H[0], f.y - H[1]); if (d > max) { f.x = H[0] + ((f.x - H[0]) * max) / d; f.y = H[1] + ((f.y - H[1]) * max) / d; }
        const K = joint(H[0], H[1], f.x, f.y, b.T, b.S, -1); // das Knie zeigt immer nach vorn
        if (r.robe > 0.3) { const k = 0.75 * r.robe; K[0] = mix(K[0], mix(H[0], f.x, 0.5), k); K[1] = mix(K[1], mix(H[1], f.y, 0.5), k); } // unter dem Gewand bleibt es verborgen
        f.H = H; f.K = K; f.t = near(ang(K[0] - H[0], K[1] - H[1]) - b.a1, 0); f.s = near(ang(f.x - K[0], f.y - K[1]) - b.a2, f.t); f.f = near(f.g - b.fp, f.s);
        // Rock und Umhang geben dem Oberschenkel nach
        M[i ? B.tr : B.tl] = turn(p.pr * 0.6 + clamp(near(ang(K[0] - H[0], K[1] - H[1]) - b.ruhe, 0) * 0.4, -24, 24), b.h[0], b.h[1], ...app(Tp, b.h[0], b.h[1]));
      });
    } else {
      const leg = (q, l, s, dx, dy, t, k, f) => {
        const [h, n, a] = q, H = app(Tp, h[0], h[1]), ax = a[0] + dx * r.leg, ay = a[1] + dy * r.leg, K = joint(H[0], H[1], ax, ay, l[0], l[1], s);
        M[t] = bone(h[0], h[1], n[0], n[1], H[0], H[1], K[0], K[1]); M[k] = bone(n[0], n[1], a[0], a[1], K[0], K[1], ax, ay);
        M[f] = turn(-Math.min(0, dy) * -1.6, a[0], a[1], ax, ay);
      };
      leg(r.L, r.Ll, r.Ls, p.lx, p.ly, B.tl, B.sl, B.fl); leg(r.R, r.Rl, r.Rs, p.rx, p.ry, B.tr, B.sr, B.fr);
    }
    const Tc = mul(Tp, turn(p.cr, r.ch[0], r.ch[1], r.ch[0], r.ch[1], 1, 1 + p.breath));
    M[B.pelvis] = Tp; M[B.chest] = Tc; M[B.head] = mul(Tc, turn(p.hd, r.nk[0], r.nk[1], r.nk[0], r.nk[1]));
    // Arme: im Bild verkürzt gemalte Arme dürfen sich beim Ausstrecken bis zu ihrer wahren Länge zeigen, mehr nicht
    const LANG = 1.22, arm = (q, l, s, sx, sy, hx, hy, u, f, N, g) => {
      const [S, E, H] = q, k = clamp(Math.hypot(hx - sx, hy - sy) / ((l[0] + l[1]) * 0.97), 1, LANG), a = l[0] * k, b = l[1] * k; let K = joint(sx, sy, hx, hy, a, b, s < 0 ? -1 : 1);
      if (s !== 1 && s !== -1) { const d = Math.hypot(hx - sx, hy - sy) || 1, ex = (hx - sx) / d, ey = (hy - sy) / d, t = (K[0] - sx) * ex + (K[1] - sy) * ey, w = Math.abs(s); K = [mix(sx + ex * t, K[0], w), mix(sy + ey * t, K[1], w)]; } // Ellbogen dreht sich zum Betrachter: der Arm erscheint verkürzt
      if (r.w) { const v = N || q, G = M['A' + g] || (M['A' + g] = {}), a1 = ang(v[1][0] - v[0][0], v[1][1] - v[0][1]), a2 = ang(v[2][0] - v[1][0], v[2][1] - v[1][1]); G.S = [sx, sy]; G.K = K; G.t = near(ang(K[0] - sx, K[1] - sy) - a1, 0); G.s = near(ang(hx - K[0], hy - K[1]) - a2, G.t); G.k1 = Math.max(0.55, Math.hypot(K[0] - sx, K[1] - sy) / len0(v[0], v[1])); G.k2 = Math.max(0.55, Math.hypot(hx - K[0], hy - K[1]) / len0(v[1], v[2])); }
      M[u] = mul(Tc, bone(S[0], S[1], E[0], E[1], sx, sy, K[0], K[1])); M[f] = mul(Tc, bone(E[0], E[1], H[0], H[1], K[0], K[1], hx, hy));
    };
    const zu = (x, y, sx, sy, max) => { const d = Math.hypot(x - sx, y - sy); return d > max ? [((sx - x) * (d - max)) / d, ((sy - y) * (d - max)) / d] : [0, 0]; };
    const [As, , Ah] = r.A, [Bs, , Bh] = r.B, a = (r.a0 + p.ha) * RAD, R = Math.max(1, r.ar + p.hr), tb = -p.tw * 0.7 * Math.max(0.3, r.fb), fa = r.fb;
    // Hebt sich die Hand über die Schulter, geht das Schulterblatt mit: nach oben und zum Hals hin
    const auf = r.q ? sm(-0.1, 0.85, (-Math.sin(a) * R) / r.al) * sm(4, 40, Math.abs(p.ha)) : 0, ax = mix(As[0], r.nk[0], 0.34 * auf) + p.tw * (p.tw < 0 ? 0.6 : 1), ay = As[1] - 1.5 * auf; let hx = ax + Math.cos(a) * R, hy = ay + Math.sin(a) * R, bx, by, W;
    const la = Math.max(r.al * LANG, r.ar), lb = Math.max(r.bl * LANG, r.brr);
    for (let i = 0; i < 3; i++) { // beide Hände bleiben am Griff: die Waffe rückt dorthin, wo beide Arme hinreichen
      let q = zu(hx, hy, ax, ay, la); hx += q[0]; hy += q[1]; W = turn(p.wa, Ah[0], Ah[1], hx, hy); if (!r.two) break;
      [bx, by] = app(W, Bh[0], Bh[1]); q = zu(bx, by, Bs[0] + tb, Bs[1], lb); if (!q[0] && !q[1]) break; hx += q[0]; hy += q[1]; W = turn(p.wa, Ah[0], Ah[1], hx, hy); [bx, by] = app(W, Bh[0], Bh[1]);
    }
    arm(r.A, r.Al, clamp(mix(r.As, ellbogen(ang(hx - ax, hy - ay)), p.el) + p.eb, -1, 1), ax, ay, hx, hy, B.ua, B.fa, r.an, 'A'); M[B.wp] = mul(Tc, W);
    if (r.two) M[B.hb] = mul(Tc, turn(p.wa, Bh[0], Bh[1], bx, by));
    else { const b = (r.b0 + p.ba * fa) * RAD, Q = clamp(r.brr + p.br * fa, 1, lb); bx = Bs[0] + tb + Math.cos(b) * Q; by = Bs[1] + Math.sin(b) * Q; M[B.hb] = mul(Tc, turn(p.ba * fa, Bh[0], Bh[1], bx, by)); }
    arm(r.B, r.Bl, r.two ? mix(r.Bs, ellbogen(ang(bx - Bs[0] - tb, by - Bs[1])), p.el) : r.Bs, Bs[0] + tb, Bs[1], bx, by, B.ub, B.fb, r.ab, 'B');
    M[B.sh] = r.sc ? mul(Tc, turn(p.gr, r.sc[0], r.sc[1], r.sc[0] + p.gx, r.sc[1] + p.gy)) : Tc;
    return M;
  }

  // ---------- Bewegungsabläufe ----------
  const EASE = { l: (t) => t, i: (t) => t * t * t, o: (t) => 1 - (1 - t) ** 3, s: (t) => t * t * (3 - 2 * t), q: (t) => t * t, b: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2 };
  // tr: { Kanal: [[Zeit 0…1, Wert, Verlauf], …] }. Ohne Verlauf fließt die Bewegung durch die Stützpunkte hindurch und hält nur an, wo sie umkehrt
  const steil = (k, i) => {
    if (i < 1 || i >= k.length - 1) return 0;
    const a = (k[i][1] - k[i - 1][1]) / (k[i][0] - k[i - 1][0] || 1), b = (k[i + 1][1] - k[i][1]) / (k[i + 1][0] - k[i][0] || 1);
    return a * b <= 0 ? 0 : (3 * a * b) / (2 * (Math.abs(a) < Math.abs(b) ? a : b) + (Math.abs(a) < Math.abs(b) ? b : a));
  };
  function sample(tr, t, p) {
    for (const c in tr) {
      const k = tr[c]; let i = 1;
      if (t <= k[0][0]) { p[c] = k[0][1]; continue; }
      while (i < k.length && t > k[i][0]) i++;
      if (i >= k.length) { p[c] = k[k.length - 1][1]; continue; }
      const a = k[i - 1], b = k[i], w = b[0] - a[0] || 1, u = (t - a[0]) / w;
      if (b[2]) { p[c] = mix(a[1], b[1], EASE[b[2]](u)); continue; }
      const m0 = steil(k, i - 1) * w, m1 = steil(k, i) * w, u2 = u * u, u3 = u2 * u;
      p[c] = (2 * u3 - 3 * u2 + 1) * a[1] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[1] + (u3 - u2) * m1;
    }
    return p;
  }

  // ---------- Schrittplan ----------
  // Wann ist der Körper wo, und wann setzt welcher Fuß um? Dazwischen steht der Fuß unverrückbar auf dem Boden.
  // w: Weg des Körpers [[von, bis, x0, y0, x1, y1, anfahren, bremsen]], L/R: Schritte [[von, bis, x0, y0, z0, x1, y1, Höhe, Art]] mit Art 1 vorwärts, -1 rückwärts, 0 flach
  // Alles in Sekunden und Einheiten, gemessen vom Heimatplatz. l/r: Stand der Füße am Anfang [x, y, Höhe]; v: Zeitmaß (kleiner = schneller)
  const stand = (o) => ({ w: [], L: [], R: [], x: 0, y: 0, l: [0, 0, 0], r: [0, 0, 0], v: 1, t0: 0, d: 0, X: 0, Y: 0, ...o });
  const fahrt = (u, a, b) => { const A = 1 - a / 2 - b / 2; return u < a ? (u * u) / (2 * a) / A : u < 1 - b ? (u - a / 2) / A : 1 - ((1 - u) * (1 - u)) / (2 * b) / A; };
  function ort(pl, t) {
    let x = pl.x, y = pl.y;
    for (const q of pl.w) { if (t <= q[0]) break; const e = fahrt(clamp((t - q[0]) / (q[1] - q[0]), 0, 1), q[6], q[7]); x = mix(q[2], q[4], e); y = mix(q[3], q[5], e); }
    return [x, y];
  }
  // Neigung der Sohle: hinten abdrücken (Ferse hoch), durchschwingen, vorn mit der Ferse aufsetzen, abrollen
  const ROLL = { 1: { a: [[0, 40], [0.3, 34], [0.62, 2], [0.88, -15], [1, -13]] }, '-1': { a: [[0, 5], [0.35, 16], [0.8, 20], [1, 17]] }, 0: { a: [[0, 12], [0.4, 10], [1, 0]] } }, rq = {};
  function fuss(S, st, t, v, out) {
    let x = st[0], y = st[1], z = st[2] || 0, g = 0, i = -1; while (i + 1 < S.length && t >= S[i + 1][0]) i++;
    if (i >= 0) {
      const q = S[i], u = (t - q[0]) / (q[1] - q[0]), R = ROLL[q[8]], f = clamp(Math.abs(q[5] - q[2]) / 34, 0.35, 1);
      if (u < 1) { const e = u - Math.sin(2 * Math.PI * u) / (2 * Math.PI); x = mix(q[2], q[5], e); y = mix(q[3], q[6], e); z = q[4] * (1 - sm(0, 0.7, u)) + q[7] * Math.sin(Math.PI * Math.pow(u, 0.86)); g = sample(R, u, rq).a * f; }
      else { x = q[5]; y = q[6]; z = 0; g = R.a[R.a.length - 1][1] * f * (1 - sm(0, 0.075 * v, t - q[1])); }
    }
    const n = S[i + 1]; if (n && (i < 0 || t >= S[i][1])) { const k = clamp(1 - (n[0] - t) / (0.12 * v), 0, 1); g = mix(g, ROLL[n[8]].a[0][1] * clamp(Math.abs(n[5] - n[2]) / 34, 0.35, 1), k * k); } // vor dem Abheben löst sich die Ferse
    out[0] = x; out[1] = y; out[2] = z; out[3] = g; return out;
  }
  const o1 = [0, 0, 0, 0], o2 = [0, 0, 0, 0];
  // Plan zur Zeit t in die Pose einrechnen
  function lauf(pl, t, p) {
    const [x, y] = ort(pl, t), e = 0.03 * pl.v, a = ort(pl, t - e), b = ort(pl, t + e), tempo = ((b[0] - a[0]) / (2 * e)) * pl.v, eng = sm(8, 60, Math.abs(tempo));
    fuss(pl.L, pl.l, t, pl.v, o1); fuss(pl.R, pl.r, t, pl.v, o2);
    p.mx += x; p.my += y; p.lx += o1[0] - x; p.ly += o1[1] - y; p.lz += o1[2]; p.lp += o1[3]; p.rx += o2[0] - x; p.ry += o2[1] - y; p.rz += o2[2]; p.rp += o2[3];
    // Oberkörper: in die Bewegung lehnen, Arme und Schultern schwingen gegen die Beine
    const st = clamp((p.lx - p.rx) / 44, -1, 1) * eng; p.eng = Math.max(p.eng || 0, eng);
    p.cr += clamp(tempo * 0.055, -5, 9); p.hd -= clamp(tempo * 0.03, -3, 5); p.py += 1.2 * eng; p.pr += st * 2; p.tw -= st * 1.8; p.ha += st * 7; p.ba -= st * 11;
    return p;
  }
  const lage = (pl, t) => { const [x, y] = ort(pl, t); return { x, y, l: fuss(pl.L, pl.l, t, pl.v, []).slice(0, 3), r: fuss(pl.R, pl.r, t, pl.v, []).slice(0, 3) }; };
  // Von der jetzigen Lage st nach X, Y gehen oder laufen, in T Sekunden. Kurze Wege im Nachstellschritt, lange mit überholenden Schritten, zurück in kleinen Schritten.
  // o: max Schrittlänge, el/er wo linker/rechter Fuß am Ende gegenüber der Grundstellung steht
  function gang(st, X, Y, T, o = {}) {
    const D = X - st.x, E = Y - st.y, back = D < -0.5, len = Math.hypot(D, E), v = o.v || 1, near2 = back || D < 26, m = Math.max(1, Math.ceil(len / (back ? 31 : near2 ? 30 : o.max || 62) - 0.05)), n = 2 * m;
    const pl = stand({ x: st.x, y: st.y, l: st.l, r: st.r, v, X, Y, d: T }), air = st.l[2] > 1.5 ? 'L' : st.r[2] > 1.5 ? 'R' : '', first = air || (back || !near2 ? 'L' : 'R'), pos = { L: st.l, R: st.r }, art = back ? -1 : len < 8 ? 0 : 1, el = o.el || 0, er = o.er || 0;
    pl.w.push([0, T, st.x, st.y, X, Y, o.an || 0.3, o.ab || 0.25]);
    for (let i = 0; i < n; i++) {
      const F = i % 2 ? (first === 'L' ? 'R' : 'L') : first, k = ((i >> 1) + 1) / m, last = i >= n - 2, tx = st.x + D * k + (last ? (F === 'L' ? el : er) : back ? (F === 'L' ? 5 : -7) : 0), ty = st.y + E * k, a = (T * i) / n + (i ? 0 : 0.01 * v), b = (T * (i + 1)) / n, q = pos[F], w = Math.abs(tx - q[0]);
      if (w < 1 && Math.abs(ty - q[1]) < 1 && !(q[2] > 0.5)) continue;
      pl[F].push([a, b, q[0], q[1], q[2] || 0, tx, ty, clamp(2.5 + w * 0.13, 3, back ? 5.5 : 10), art]); pos[F] = [tx, ty, 0];
    }
    return pl;
  }
  // Beliebige Schrittfolge: L/R [[von, bis, Versatz]], w [[von, bis, Versatz]], Versatz gegenüber dem jetzigen Ziel
  function folge(st, X, Y, v, L, R, w) {
    const pl = stand({ x: st.x, y: st.y, l: st.l, r: st.r, v, X, Y }), add = (F, list, q) => { for (const [a, b, dx] of list) { const tx = X + dx, dd = tx - q[0]; pl[F].push([a * v, b * v, q[0], q[1], q[2] || 0, tx, Y, clamp(2.2 + Math.abs(dd) * 0.13, 2.5, 8), Math.abs(dd) < 5 ? 0 : Math.sign(dd)]); q = [tx, Y, 0]; } };
    add('L', L, st.l); add('R', R, st.r); let x = st.x, y = st.y;
    for (const [a, b, dx] of w) { pl.w.push([a * v, b * v, x, y, X + dx, Y, 0.35, 0.45]); x = X + dx; y = Y; }
    pl.d = Math.max(0, ...[...pl.L, ...pl.R, ...pl.w].map((q) => q[1])); return pl;
  }

  // Schritte: Füße abwechselnd nach vorn, n Schritte zwischen t0 und t1
  function steps(t0, t1, n, len, lift, back) {
    const lx = [[t0, 0]], ly = [[t0, 0]], rx = [[t0, 0]], ry = [[t0, 0]], d = (t1 - t0) / n, f = back ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const a = t0 + d * i, m = a + d / 2, e = a + d, up = i % 2 ? [lx, ly] : [rx, ry], dn = i % 2 ? [rx, ry] : [lx, ly];
      up[0].push([e, f * len, 's']); up[1].push([m, -lift, 'o'], [e, 0, 'q']); dn[0].push([e, -f * len, 'l']); dn[1].push([e, 0]);
    }
    return { lx, ly, rx, ry };
  }
  const join = (tr, more) => { for (const c in more) tr[c] = (tr[c] || []).concat(more[c]); return tr; };

  // Weg und Zeiten eines Angriffs: erst die Schritte, der vordere Fuß setzt kurz vor dem Treffer auf, danach Gewicht zurück.
  // T = Zeit bis zum Aufsetzen; steht er schon richtig, genügt ein Ausfallschritt. Alle Zeiten in Sekunden bei einfachem Tempo.
  function angriff(r, st, X, Y, art, aus) {
    const D = X - st.x, da = Math.abs(D) < 9 && Math.abs(Y - st.y) < 9, leap = art === 'sprung', T = da ? (leap ? 0.5 : 0.38) : clamp(0.17 + Math.abs(D) * 0.0056, 0.36, 0.7) + (leap ? 0.06 : 0), H = T + 0.03, E = H + 0.46, max = r.robe >= 0.6 ? 36 : 62;
    const weg = (s0, v) => {
      let pl; if (da) { pl = folge(s0, X, Y, v, [], [[T - 0.25, T, aus + 3]], [[T - 0.3, T + 0.02, aus]]); }
      else if (leap && D > 20) { pl = stand({ x: s0.x, y: s0.y, l: s0.l, r: s0.r, v, X, Y }); const h = s0.x + D * 0.5, k = [[0.01, T * 0.44, s0.l[0], s0.l[1], s0.l[2], h, Y, 7, 1], [T * 0.5, T + 0.05, h, Y, 0, X - 3, Y, 13, 1]], q = [[T * 0.42, T, s0.r[0], s0.r[1], s0.r[2], X + 5, Y, 12, 1]]; for (const e of [...k, ...q]) { e[0] *= v; e[1] *= v; } pl.L = k; pl.R = q; pl.w = [[0, (T + 0.03) * v, s0.x, s0.y, X, Y, 0.25, 0.2]]; }
      else pl = gang(s0, X, Y, T * v, { v, max, er: aus * 0.7, el: -2, ab: 0.18 });
      // danach zurück in die Grundstellung, dicht am Gegner
      const lx = (pl.L[pl.L.length - 1] || [0, 0, 0, 0, 0, s0.l[0]])[5], rx = (pl.R[pl.R.length - 1] || [0, 0, 0, 0, 0, s0.r[0]])[5], ex = pl.w.length ? pl.w[pl.w.length - 1][4] : s0.x;
      if (Math.abs(ex - X) > 0.5) pl.w.push([(H + 0.14) * v, (H + 0.42) * v, ex, Y, X, Y, 0.4, 0.4]);
      if (Math.abs(rx - X) > 2) pl.R.push([(H + 0.22) * v, (H + 0.42) * v, rx, Y, 0, X, Y, 3, 0]);
      if (Math.abs(lx - X) > 2) pl.L.push([(H + 0.12) * v, (H + 0.3) * v, lx, Y, 0, X, Y, 3, 0]);
      pl.d = E * v; return pl;
    };
    return { T, H, E, weg, leap, z: (s) => clamp((H + s) / E, 0, 1), a0: Math.max(0, H - 0.44) / E };
  }
  // Schlag mit Schwert, Axt, Hammer: art = 'hoch' (über die Schulter), 'unten' (von unten herauf), 'sprung' (mit Anlauf)
  // Die Kraft läuft von unten nach oben: Fuß → Hüfte → Rumpf → Schulter → Arm → Klinge, jedes Glied einen Wimpernschlag später.
  // Zurück geht es nicht durchs Gesicht, sondern unten herum: Hand an die Hüfte ziehen, dann in die Grundhaltung heben
  function hieb(r, st, X, Y, art) {
    const up = art === 'unten', W = angriff(r, st, X, Y, art, 5), { z, a0 } = W, L = r.al * 1.02, wide = r.grip > 14, back = (v) => 360 * Math.round(v / 360), R = (f) => L * f - r.ar;
    const h0 = near(r.a0, up ? 110 : 150), w0 = near(r.w0, up ? 150 : 190), q = up ? -1 : 1, hoch = Math.sin(r.a0 * RAD) < 0.35 && Math.cos(r.a0 * RAD) < 0 && !up; // hoch: die Hand ruht an der Schulter
    const hw = (up ? 142 : wide ? 218 : 240) - h0, hs = (up ? -8 : wide ? 372 : 354) - h0, ww = (up ? 168 : wide ? 236 : 226) - w0, ws = (up ? -14 : wide ? 346 : 354) - w0, nh = wide ? 0.4 : 1, nw = wide ? 0.45 : 1, he = up || r.two ? back(hs) : 360, unten = wide && r.two && !up && Math.cos(r.w0 * RAD) < -0.5, we = unten ? 360 : back(ws), m = 0.62; // unten: die lange Axt sinkt nach dem Schlag und wird unten herum zurückgezogen, nicht vor dem Gesicht vorbei
    const tr = {
      ha: [[0, 0], [a0, 0], [z(-0.19), hw - q * 5], [z(-0.13), hw], [z(-0.05), mix(hw, hs, 0.42)], [z(0), hs], [z(0.07), hs + q * 30 * nh], [z(0.15), hs + q * 40 * nh], ...(hoch && !r.two ? [[z(0.3), 88 + 360 - h0], [z(0.4), 178 + 360 - h0]] : []), [1, he]],
      wa: [[0, 0], [a0, 0], [z(-0.19), ww + q * 4], [z(-0.11), ww - q * 12], [z(-0.05), mix(ww, ws, 0.2)], [z(0), ws], [z(0.06), ws + q * 44 * nw], [z(0.16), ws + q * 60 * nw], ...(hoch && !r.two ? [[z(0.3), near(-20, ws) - w0 + (near(-20, ws + w0) - near(-20, ws))], [z(0.4), near(-78, ws + w0) - w0]] : []), [1, we]],
      hr: [[0, 0], [a0, 0], [z(-0.16), R(up ? 0.74 : 0.84)], [z(0), R(1.04)], [z(0.1), R(0.98)], [z(0.28), r.two ? R(0.86) : R(m)], ...(hoch && !r.two ? [[z(0.4), R(m)]] : []), [1, 0]],
      el: [[0, 0], [a0, 0], [z(-0.16), 1], [z(0.3), 1], [1, 0]],
      cr: [[0, 0], [a0, 0], [z(-0.19), up ? 9 : -9], [z(-0.12), up ? 10 : -10], [z(-0.01), up ? -5 : 10], [z(0.08), up ? -8 : 13], [z(0.2), up ? -4 : 8], [1, 0]],
      pr: [[0, 0], [a0, 0], [z(-0.24), up ? 2 : -2.5], [z(-0.17), up ? 2 : -2.5], [z(-0.04), up ? -2 : 3.5], [z(0.09), up ? -2 : 3.5], [1, 0]],
      hd: [[0, 0], [a0, 0], [z(-0.15), up ? -6 : 7], [z(0), up ? 5 : -8], [z(0.09), up ? 7 : -10], [z(0.24), up ? 3 : -6], [1, 0]],
      tw: [[0, 0], [a0, 0], [z(-0.15), -3.4], [z(-0.01), 4], [z(0.1), 4.4], [z(0.26), 2.4], [1, 0]],
      px: [[0, 0], [a0, 0], [z(-0.22), -3], [z(-0.03), 2.5], [z(0.08), 4.5], [z(0.2), 3.5], [1, 0]],
      py: [[0, 0], [a0, 0], [z(-0.24), up ? 3 : 0.5], [z(-0.12), up ? 3.4 : -0.5], [z(0.04), up ? 1 : 2.6], [z(0.12), up ? 0.5 : 3], [z(0.28), 1.2], [1, 0]],
      gx: [[0, 0], [a0, 0], [z(-0.15), 2], [z(0.03), -3], [z(0.2), -2], [1, 0]], gr: [[0, 0], [a0, 0], [z(-0.15), 4], [z(0.04), -8], [1, 0]],
      ba: [[0, 0], [a0, 0], [z(-0.17), -20], [z(0.02), 22], [z(0.12), 24], [1, 0]],
    };
    if (W.leap) { const a = (W.T * 0.46) / W.E; tr.mz = [[0, 0], [a, 0], [(W.T * 0.74) / W.E, -13], [W.T / W.E, 0]]; }
    return { tr, d: W.E * 1000, hit: W.H / W.E, cut: [z(-0.085), z(0.12)], front: [a0, z(0.38)], weg: W.weg, X, Y };
  }
  // Stich mit Speer oder Harpune: aus der Hüfte, mit langem Ausfallschritt
  function stich(r, st, X, Y, art) {
    const W = angriff(r, st, X, Y, art, 9), { z, a0 } = W, h0 = near(r.a0, 100), w0 = near(r.w0, 0), L = r.al, R = (f) => L * f - r.ar;
    const tr = {
      ha: [[0, 0], [a0, 0], [z(-0.2), 132 - h0], [z(-0.12), 136 - h0], [z(-0.05), 92 - h0], [z(0), 2 - h0], [z(0.05), -4 - h0], [z(0.15), 2 - h0], [z(0.3), 74 - h0], [1, 0]],
      wa: [[0, 0], [Math.min(a0, z(-0.4)), 0], [z(-0.2), 6 - w0], [z(-0.08), 3 - w0], [z(0.02), -11 - w0], [z(0.16), -9 - w0], [1, 0]],
      hr: [[0, 0], [a0, 0], [z(-0.18), R(0.8)], [z(-0.07), R(0.66)], [z(0.01), R(1.12)], [z(0.08), R(1.14)], [z(0.2), R(0.8)], [z(0.3), R(0.7)], [1, 0]], eb: [[0, 0], [a0, 0], [z(-0.18), 2], [z(0.26), 2], [1, 0]],
      cr: [[0, 0], [a0, 0], [z(-0.18), -8], [z(-0.11), -8], [z(0), 10], [z(0.07), 12], [z(0.2), 6], [1, 0]], pr: [[0, 0], [a0, 0], [z(-0.2), -2], [z(-0.02), 4], [z(0.1), 4], [1, 0]],
      hd: [[0, 0], [a0, 0], [z(-0.15), 6], [z(0.02), -9], [z(0.12), -8], [1, 0]], tw: [[0, 0], [a0, 0], [z(-0.15), -4], [z(0), 5], [z(0.12), 5], [1, 0]],
      px: [[0, 0], [a0, 0], [z(-0.2), -3.5], [z(0), 4], [z(0.08), 5.5], [z(0.2), 3], [1, 0]], py: [[0, 0], [a0, 0], [z(-0.18), 1.6], [z(0.02), 3], [z(0.1), 3.6], [z(0.26), 1.4], [1, 0]],
      gx: [[0, 0], [a0, 0], [z(-0.15), 5], [z(0.02), -6], [1, 0]], gr: [[0, 0], [a0, 0], [z(-0.15), 4], [z(0.02), -8], [1, 0]], ba: [[0, 0], [a0, 0], [z(-0.15), -15], [z(0.03), 25], [1, 0]],
    };
    if (W.leap) tr.mz = [[0, 0], [(W.T * 0.46) / W.E, 0], [(W.T * 0.74) / W.E, -9], [W.T / W.E, 0]];
    return { tr, d: W.E * 1000, hit: W.H / W.E, cut: [z(-0.06), z(0.08)], front: [a0 * 0.8, z(0.4)], thrust: true, weg: W.weg, X, Y };
  }
  // Bewegungen am Platz für Figuren mit eigenen Beinen: Füße bleiben stehen, statt zu schweben geht es auf die Zehenspitzen
  function boden(r, c, weg) {
    if (!r.q) return c; const t = c.tr, hoch = t.my && t.my.some((k) => k[1] < -3);
    if (hoch) { t.zeh = t.my.map(([a, v, e]) => (e ? [a, clamp(-v, 0, 22) * 0.9, e] : [a, clamp(-v, 0, 22) * 0.9])); }
    for (const k of ['mx', 'my', 'sx', 'sy']) delete t[k]; if (!c.fall) for (const k of ['lx', 'ly', 'rx', 'ry', 'rr']) delete t[k]; if (weg) c.weg = (st, v) => weg(st, (v * c.d) / 1000, v); return c;
  }
  // Fernkampf: hit = Augenblick des Abschusses; 'sprung' = Fähigkeit, Schuss aus der Luft
  function schuss(r, art) {
    const c = ziel(r, art), g = r.k;
    if (r.q) return boden(r, c, g === 'wurf' ? (st, d, v) => folge(st, st.X, st.Y, v, [], [[d / v * 0.28, d / v * 0.44, 15], [d / v * 0.76, d / v * 0.94, 0]], [[d / v * 0.28, d / v * 0.5, 9], [d / v * 0.72, d / v * 0.96, 0]]) : g === 'kanone' ? (st, d, v) => folge(st, st.X, st.Y, v, [[d / v * 0.42, d / v * 0.55, -15], [d / v * 0.8, d / v * 0.95, 0]], [], [[d / v * 0.42, d / v * 0.58, -9], [d / v * 0.74, d / v * 0.98, 0]]) : g === 'pistole' ? (st, d, v) => folge(st, st.X, st.Y, v, [], [[0.02, d / v * 0.28, 7], [d / v * 0.78, d / v * 0.96, 0]], [[0.02, d / v * 0.3, 3], [d / v * 0.74, d / v * 0.98, 0]]) : null);
    if (art !== 'sprung' || r.k === 'kanone' || c.tr.my) return c;
    const h = c.hit; c.d *= 1.25;
    c.tr.my = [[0, 0], [0.1, 0], [h * 0.8, -36, 'o'], [h + 0.08, -38], [h + 0.3, 0, 'q']]; c.tr.py = [[0, 0], [0.1, 7], [h * 0.6, -1], [h + 0.3, 7, 'q'], [1, 0]];
    c.tr.lx = [[0, 0], [h * 0.8, -5], [h + 0.3, -4], [1, 0]]; c.tr.ly = [[0, 0], [0.12, 0], [h * 0.8, -13], [h + 0.28, 0]]; c.tr.rx = [[0, 0], [h * 0.8, 5], [h + 0.3, 4], [1, 0]]; c.tr.ry = [[0, 0], [0.12, 0], [h * 0.8, -7], [h + 0.28, 0]];
    return c;
  }
  function ziel(r, art) {
    const L = r.al, R = (f) => L * f - r.ar, k = r.k, big = art === 'sprung';
    if (k === 'bogentief') { // Bogen heben, spannen, loslassen
      const h0 = near(r.a0, 40), aim = r.aim;
      return { d: 760, hit: 0.5, front: [0.05, 0.95], tr: {
        ha: [[0, 0], [0.3, 4 - h0], [0.48, 2 - h0], [0.54, 5 - h0, 'o'], [0.72, 4 - h0], [1, 0]], hr: [[0, 0], [0.3, R(1)], [0.72, R(1)], [1, 0]],
        wa: [[0, 0], [0.3, aim], [0.5, aim], [0.54, aim - 9, 'o'], [0.72, aim], [1, 0]],
        ba: [[0, 0], [0.26, near(-28 - r.b0, 0) * 0.8], [0.48, near(-10 - r.b0, 0) * 0.8], [0.54, near(-60 - r.b0, 0) * 0.8, 'o'], [1, 0]], br: [[0, 0], [0.3, r.bl * 0.8 - r.brr], [0.48, r.bl * 0.45 - r.brr], [0.54, r.bl * 0.7 - r.brr, 'o'], [1, 0]],
        cr: [[0, 0], [0.3, -4], [0.48, -9], [0.54, 3, 'o'], [1, 0]], hd: [[0, 0], [0.4, 5], [1, 0]], px: [[0, 0], [0.48, -3], [0.54, 1, 'o'], [1, 0]], py: [[0, 0], [0.3, 1.5], [1, 0]], lx: [[0, 0], [0.4, -2], [1, 0]] } };
    }
    if (k === 'pistole') { // Pistole senken, feuern, Rückstoß
      const h0 = near(r.a0, -20), w0 = near(r.w0, -30);
      return { d: 640, hit: 0.44, front: [0, 1], tr: {
        ha: [[0, 0], [0.3, -4 - h0], [0.44, -4 - h0], [0.5, -26 - h0, 'o'], [0.68, -8 - h0], [1, 0]], hr: [[0, 0], [0.3, R(1.02)], [0.44, R(1.05)], [0.5, R(0.8), 'o'], [0.68, R(1)], [1, 0]],
        wa: [[0, 0], [0.3, -w0], [0.44, -w0], [0.5, -34 - w0, 'o'], [0.68, -4 - w0], [1, 0]],
        cr: [[0, 0], [0.3, 7], [0.44, 7], [0.5, -9, 'o'], [0.7, 2], [1, 0]], hd: [[0, 0], [0.3, -4], [0.5, 5, 'o'], [1, 0]], px: [[0, 0], [0.3, 3], [0.5, -4, 'o'], [1, 0]], py: [[0, 0], [0.3, 2], [1, 0]], rx: [[0, 0], [0.3, 4], [0.8, 4], [1, 0]], lx: [[0, 0], [0.3, -3], [1, 0]], ba: [[0, 0], [0.3, 12], [1, 0]] } };
    }
    if (k === 'kanone') return { d: 860, hit: 0.42, front: [2, 2], tr: { // Kanone auf der Schulter: in die Knie, feuern, zurückgeschoben werden
      cr: [[0, 0], [0.3, 9], [0.42, 9], [0.48, -13, 'o'], [0.75, 2], [1, 0]], wa: [[0, 0], [0.3, 5], [0.42, 5], [0.48, -9, 'o'], [0.75, 0], [1, 0]], hd: [[0, 0], [0.3, -4], [0.48, 7, 'o'], [1, 0]],
      px: [[0, 0], [0.3, 2], [0.48, -6, 'o'], [1, 0]], py: [[0, 0], [0.3, 6], [0.42, 6], [0.48, 3, 'o'], [0.6, 5], [1, 0]], mx: [[0, 0], [0.42, 0], [0.5, -16, 'o'], [0.7, -16], [1, 0]], lx: [[0, 0], [0.3, -5], [0.9, -5], [1, 0]], rx: [[0, 0], [0.3, 4], [0.9, 4], [1, 0]], sy: [[0, 0], [0.42, -0.02], [0.48, 0.04, 'o'], [0.6, 0]] } };
    if (k === 'armbrust') return { d: 720, hit: 0.44, front: [0, 1], tr: { // Armbrust anlegen und abdrücken
      wa: [[0, 0], [0.28, -29], [0.44, -30], [0.5, -41, 'o'], [0.7, -28], [1, 0]], ha: [[0, 0], [0.28, -16], [0.44, -16], [0.5, -10, 'o'], [0.7, -14], [1, 0]], hr: [[0, 0], [0.28, 1], [0.5, -3, 'o'], [0.7, 0], [1, 0]],
      cr: [[0, 0], [0.28, 3], [0.44, 4], [0.5, -10, 'o'], [0.75, 1], [1, 0]], hd: [[0, 0], [0.28, 3], [0.5, 7, 'o'], [1, 0]], px: [[0, 0], [0.3, 1], [0.5, -4, 'o'], [1, 0]], py: [[0, 0], [0.3, 2], [0.8, 2], [1, 0]] } };
    if (k === 'wurf') { // Speer werfen: weit zurück, Schritt nach vorn, loslassen, neuer Speer
      const h0 = near(r.a0, 225), w0 = near(r.w0, 0);
      return { d: 860, hit: 0.46, front: [0, 1], tr: {
        ha: [[0, 0], [0.32, 212 - h0], [0.38, 208 - h0], [0.46, 345 - h0, 'q'], [0.56, 395 - h0, 'o'], [0.78, 300 - h0], [1, 0]], hr: [[0, 0], [0.32, R(1)], [0.46, R(1.08)], [0.7, R(0.9)], [1, 0]],
        wa: [[0, 0], [0.32, -12 - w0], [0.46, 2 - w0, 'q'], [0.6, 30 - w0], [0.8, -10 - w0], [1, 0]], hide: [[0, 0], [0.46, 0], [0.461, 1], [0.8, 1], [0.95, 0]],
        cr: [[0, 0], [0.34, -19], [0.46, 20, 'q'], [0.6, 24, 'o'], [0.8, 4], [1, 0]], hd: [[0, 0], [0.34, 10], [0.46, -12], [1, 0]], px: [[0, 0], [0.34, -6], [0.46, 7, 'q'], [0.62, 8], [1, 0]], py: [[0, 0], [0.34, 3], [0.5, 5], [1, 0]], ba: [[0, 0], [0.34, -30], [0.5, 60, 'q'], [1, 0]],
        rx: [[0, 0], [0.34, 3], [0.44, 9, 'q'], [0.65, 9], [1, 0]], ry: [[0, 0], [0.34, -7], [0.44, 0, 'q']], mx: [[0, 0], [0.34, -8], [0.46, 18, 'q'], [0.65, 18], [1, 0]] } };
    }
    if (k === 'bogen') return { d: 640, hit: 0.42, front: [0, 1], tr: { // Sehne weiter spannen, loslassen, Bogen federt
      cr: [[0, 0], [0.14, 5], [0.38, -13], [0.42, -13], [0.47, 7, 'o'], [0.7, 2], [1, 0]], hd: [[0, 0], [0.38, 9], [0.47, -4, 'o'], [1, 0]], ha: [[0, 0], [0.38, 5], [0.47, -3, 'o'], [1, 0]], hr: [[0, 0], [0.38, 1.5], [0.47, 3.5, 'o'], [1, 0]], wa: [[0, 0], [0.38, 2], [0.47, -13, 'o'], [0.62, 4], [1, 0]],
      br: [[0, 0], [0.38, -4], [0.42, -4], [0.47, 3, 'o'], [1, 0]], ba: [[0, 0], [0.38, 0], [0.47, 34, 'o'], [0.7, 16], [1, 0]], px: [[0, 0], [0.38, -6], [0.47, 3, 'o'], [1, 0]], py: [[0, 0], [0.38, 4], [0.8, 1], [1, 0]], lx: [[0, 0], [0.3, -6], [0.8, -5], [1, 0]], ly: [[0, 0], [0.15, -5], [0.3, 0]], rx: [[0, 0], [0.38, 3], [1, 0]] } };
    return zauber(r, big ? 'gross' : 'klein');
  }
  // Zauber: Stab oder Hände heben, Kraft sammeln, nach vorn stoßen
  const zauber = (r, art) => boden(r, zaubern(r, art));
  function zaubern(r, art) {
    const big = art === 'gross', heal = art === 'heil', L = r.al, R = (f) => L * f - r.ar, up = big || heal, hi = up ? 0.56 : 0.46;
    if (r.t && r.u) { // Stab
      const w0 = near(r.w0, -90), h0 = near(r.a0, r.a0 > 0 && r.A[2][0] < r.A[0][0] ? 180 : 0), tip = near(-90, w0) - w0, dir = r.A[2][0] < r.A[0][0] ? 1 : -1;
      const hUp = (dir > 0 ? 215 : -38) - h0, hFw = (dir > 0 ? 330 : -12) - h0;
      const lift = r.nurhand || r.two ? 0.35 : 1, both = r.two && !r.nurhand;
      if (both) return { d: up ? 980 : 720, hit: hi, front: [0.05, 0.95], tr: {
        wa: [[0, 0], [hi * 0.6, tip * 0.6 - 12], [hi * 0.85, tip * 0.6 - 16], [hi, tip + (heal ? 0 : 42), 'q'], [hi + 0.14, tip + (heal ? 4 : 36)], [1, 0]],
        ha: [[0, 0], [hi * 0.7, 26], [hi, heal ? 40 : 150, 'q'], [hi + 0.14, heal ? 36 : 140], [1, 0]], hr: [[0, 0], [hi * 0.7, heal ? 3 : 4], [hi, heal ? 5 : 7, 'q'], [hi + 0.14, heal ? 5 : 7], [1, 0]],
        cr: [[0, 0], [hi * 0.7, -11], [hi, heal ? -6 : 12, 'q'], [hi + 0.14, heal ? -4 : 9], [1, 0]], hd: [[0, 0], [hi * 0.7, 5], [hi, heal ? -2 : -7, 'q'], [1, 0]], px: [[0, 0], [hi * 0.7, -4], [hi, heal ? 0 : 6, 'q'], [1, 0]], py: [[0, 0], [hi * 0.4, 2], [hi * 0.8, up ? -3 : -1], [hi, 2.5, 'q'], [1, 0]],
        rx: [[0, 0], [hi * 0.7, 2], [hi, heal ? 2 : 6, 'q'], [0.8, heal ? 1 : 5], [1, 0]], my: up ? [[0, 0], [hi * 0.8, -20, 'o'], [hi, -4, 'q'], [hi + 0.1, 0], [1, 0]] : [[0, 0]] } };
      return { d: up ? 980 : 720, hit: hi, front: [0.05, 0.95], tr: {
        wa: [[0, 0], [hi * 0.55, tip * lift - (up ? 4 : 14)], [hi * 0.85, tip * lift - (up ? 8 : 18)], [hi, tip * lift + (heal ? 0 : 34), 'q'], [hi + 0.12, tip * lift + (heal ? 4 : 28)], [1, 0]],
        ha: [[0, 0], [hi * 0.6, hUp * lift], [hi * 0.85, hUp * lift], [hi, (heal ? hUp : hFw) * lift, 'q'], [hi + 0.14, (heal ? hUp : hFw) * lift], [1, 0]], hr: [[0, 0], [hi * 0.6, R(0.92) * lift], [hi, R(1) * lift, 'q'], [hi + 0.14, R(1) * lift], [1, 0]],
        ba: [[0, 0], [hi * 0.7, heal ? -50 : -24], [hi, heal ? -60 : 20, 'q'], [hi + 0.14, 10], [1, 0]], br: [[0, 0], [hi, 2], [1, 0]],
        cr: [[0, 0], [hi * 0.7, -9], [hi, heal ? -4 : 13, 'q'], [hi + 0.14, heal ? -3 : 10], [1, 0]], hd: [[0, 0], [hi * 0.7, 3], [hi, heal ? -4 : -8, 'q'], [1, 0]], px: [[0, 0], [hi * 0.7, -3], [hi, heal ? 0 : 4, 'q'], [1, 0]],
        py: [[0, 0], [hi * 0.4, 2], [hi * 0.8, up ? -3 : -1], [hi, 2, 'q'], [1, 0]], my: up ? [[0, 0], [hi * 0.8, -20, 'o'], [hi, -4, 'q'], [hi + 0.1, 0], [1, 0]] : [[0, 0]], sy: [[0, 0], [hi * 0.8, 0.03], [hi, -0.03, 'q'], [hi + 0.1, 0]] } };
    }
    const h0 = near(r.a0, 0), b0 = near(r.b0, r.B[2][0] < r.B[0][0] ? 180 : 0), bl = r.B[2][0] < r.B[0][0], tf = r.tief || 1; // tief: beide Hände nah am Gesicht gemalt, sie holen nur wenig aus
    return { d: up ? 980 : 680, hit: hi, front: [0, 1], tr: {
      ha: [[0, 0], [hi * 0.65, ((up ? -72 : -52) - h0) * tf], [hi * 0.85, ((up ? -78 : -58) - h0) * tf], [hi, (heal ? -64 : -6) - h0, 'q'], [hi + 0.16, (heal ? -60 : -8) - h0], [1, 0]], hr: [[0, 0], [hi * 0.65, R(0.9)], [hi, R(1.1), 'q'], [hi + 0.16, R(1.05)], [1, 0]],
      ba: [[0, 0], [hi * 0.65, ((bl ? 236 : -70) - b0) * tf], [hi, (heal ? (bl ? 244 : -70) : bl ? 170 : 0) - b0, 'q'], [hi + 0.16, (heal ? (bl ? 240 : -66) : bl ? 168 : 2) - b0], [1, 0]], br: [[0, 0], [hi * 0.65, r.bl * 0.92 - r.brr], [hi, r.bl - r.brr, 'q'], [1, 0]],
      cr: [[0, 0], [hi * 0.7, -10], [hi, heal ? -4 : 13, 'q'], [hi + 0.16, heal ? -3 : 9], [1, 0]], hd: [[0, 0], [hi * 0.7, 3], [hi, -8, 'q'], [1, 0]], px: [[0, 0], [hi * 0.7, -3], [hi, heal ? 0 : 5, 'q'], [1, 0]], py: [[0, 0], [hi * 0.4, 2], [hi * 0.8, -2], [hi, 2, 'q'], [1, 0]],
      my: up ? [[0, 0], [hi * 0.8, -26, 'o'], [hi, -6, 'q'], [hi + 0.12, 0], [1, 0]] : [[0, 0], [hi * 0.8, -7, 'o'], [hi, 0, 'q']] } };
  }
  const block = (r) => boden(r, { d: 700, hit: 0.3, front: [0, 1], tr: { gx: [[0, 0], [0.24, 9, 'b'], [0.7, 8], [1, 0]], gy: [[0, 0], [0.24, -6, 'b'], [0.7, -5], [1, 0]], gr: [[0, 0], [0.24, -4], [1, 0]], ba: [[0, 0], [0.24, r.sc ? -14 : -70], [0.7, r.sc ? -12 : -64], [1, 0]], br: [[0, 0], [0.24, 2], [1, 0]], cr: [[0, 0], [0.24, 7], [0.7, 6], [1, 0]], hd: [[0, 0], [0.24, -5], [1, 0]], px: [[0, 0], [0.24, 3], [1, 0]], py: [[0, 0], [0.2, 6, 'o'], [0.7, 5], [1, 0]], lx: [[0, 0], [0.24, -5], [0.8, -5], [1, 0]], rx: [[0, 0], [0.24, 5], [0.8, 5], [1, 0]], ha: [[0, 0], [0.24, 18], [1, 0]] } }, (st, d, v) => folge(st, st.X, st.Y, v, [], [[0.01, 0.16, 8], [0.5, 0.66, 0]], [[0.01, 0.2, 4], [0.46, 0.68, 0]]));
  const treffer = (r, f = 1) => boden(r, { d: 330, soft: true, tr: { cr: [[0, 0], [0.22, -15 * f, 'o'], [0.6, 4 * f], [1, 0]], hd: [[0, 0], [0.3, -14 * f, 'o'], [0.65, 6 * f], [1, 0]], px: [[0, 0], [0.22, -3.5 * f, 'o'], [1, 0]], py: [[0, 0], [0.3, 2.5 * f], [1, 0]], mx: [[0, 0], [0.24, -12 * f, 'o'], [1, 0]], ha: [[0, 0], [0.26, 14 * f, 'o'], [1, 0]], ba: [[0, 0], [0.26, -14 * f, 'o'], [1, 0]], lx: [[0, 0], [0.24, -3 * f], [1, 0]], gx: [[0, 0], [0.2, -3 * f, 'o'], [1, 0]], sx: [[0, 0], [0.16, -0.05 * f, 'o'], [0.5, 0.02], [1, 0]] } }, f > 1.1 ? (st, d, v) => folge(st, st.X, st.Y, v, [[0.02, 0.2, -13], [0.42, 0.62, 0]], [], [[0.01, 0.22, -7], [0.38, 0.62, 0]]) : null);
  const ausweichen = (r) => boden(r, { d: 420, tr: { mx: [[0, 0], [0.35, -26, 'o'], [0.6, -26], [1, 0]], my: [[0, 0], [0.2, -9, 'o'], [0.4, 0, 'q']], cr: [[0, 0], [0.35, -16, 'o'], [1, 0]], hd: [[0, 0], [0.35, 8], [1, 0]], py: [[0, 0], [0.4, 5], [1, 0]], lx: [[0, 0], [0.3, -5], [1, 0]], ly: [[0, 0], [0.18, -5], [0.36, 0]] } }, (st, d, v) => folge(st, st.X, st.Y, v, [[0.01, 0.15, -24], [0.46, 0.64, 0]], [[0.09, 0.24, -19], [0.33, 0.5, 0]], [[0, 0.22, -20], [0.32, 0.62, 0]]));
  const sturz = (r) => r.q ? umfallen(r) : ({ d: 780, stay: true, tr: { cr: [[0, 0], [0.18, -20, 'o'], [0.5, 12], [0.8, -10], [1, -6]], hd: [[0, 0], [0.18, -18, 'o'], [0.5, 16], [0.85, -14], [1, -10]], py: [[0, 0], [0.4, 14, 'q'], [0.75, 10], [1, 6]], px: [[0, 0], [0.4, -3], [1, 0]], rr: [[0, 0], [0.38, -8], [0.8, -82, 'i'], [0.88, -78, 'o'], [1, -82]], mx: [[0, 0], [0.2, -8, 'o'], [0.8, -22], [1, -24]], my: [[0, 0], [0.8, 0], [0.86, -3], [1, 0]], ha: [[0, 0], [0.3, 40, 'o'], [0.8, 70], [1, 60]], wa: [[0, 0], [0.4, 30], [0.85, 50], [1, 40]], ba: [[0, 0], [0.3, -40, 'o'], [0.8, -60], [1, -50]], gr: [[0, 0], [0.8, 20], [1, 16]], gx: [[0, 0], [0.8, 3]] } });
  // Tödlich getroffen: zurücktaumeln, die Knie geben nach, dann nach hinten umkippen
  const umfallen = (r) => boden(r, { fall: true, d: 900, stay: true, tr: { cr: [[0, 0], [0.14, -17], [0.42, 9], [0.78, -9], [1, -5]], hd: [[0, 0], [0.14, -16], [0.42, 18], [0.82, -14], [1, -9]], pr: [[0, 0], [0.42, 6], [0.8, 0]], py: [[0, 0], [0.16, 4], [0.46, 21], [0.82, 3], [1, 1]], mz: [[0, 0], [0.5, 0], [0.84, -9], [0.9, -11.5], [1, -10]], rx: [[0, 0], [0.5, 0], [0.86, -13], [1, -14]], lx: [[0, 0], [0.5, 0], [0.86, 12], [1, 13]], px: [[0, 0], [0.42, -4], [1, 0]], rr: [[0, 0], [0.4, -5], [0.62, -26], [0.84, -86, 'q'], [0.9, -81], [1, -84]], ha: [[0, 0], [0.24, 34], [0.8, 66], [1, 58]], wa: [[0, 0], [0.36, 26], [0.86, 52], [1, 42]], ba: [[0, 0], [0.24, -20], [0.8, -26], [1, -22]], gr: [[0, 0], [0.8, 20], [1, 16]], gx: [[0, 0], [0.8, 3]] } }, (st, d, v) => folge(st, st.X, st.Y, v, [[0.02, 0.2, -13]], [], [[0, 0.26, -10]]));
  const jubel = (r) => boden(r, jubeln(r));
  function jubeln(r) {
    const h0 = near(r.a0, 180), w0 = near(r.w0, 180), R = r.al - r.ar, st = r.k === 'haende' || r.k === 'bogen' || r.k === 'kanone' || r.k === 'armbrust';
    const a = st ? -18 : (r.A[2][0] < r.A[0][0] ? 262 : near(-75, h0)) - h0, w = st ? 0 : near(268, w0) - w0;
    return { d: 1300, stay: true, front: [0.05, 9], tr: { ha: [[0, 0], [0.12, -8], [0.34, a, 'b'], [0.6, a + 6], [0.8, a - 4], [1, a]], wa: [[0, 0], [0.34, w, 'b'], [0.6, w + 8], [0.8, w - 6], [1, w]], hr: [[0, 0], [0.34, R * (st ? 0.3 : 0.95)], [1, R * (st ? 0.3 : 0.9)]], cr: [[0, 0], [0.12, 8], [0.34, -8, 'b'], [1, -5]], hd: [[0, 0], [0.34, -8], [1, -5]], py: [[0, 0], [0.12, 6], [0.3, -2, 'o'], [0.5, 2], [1, 0]], my: [[0, 0], [0.12, 0], [0.28, -26, 'o'], [0.44, 0, 'q'], [0.58, -11, 'o'], [0.7, 0, 'q']], ba: [[0, 0], [0.34, -26, 'b'], [1, -16]], sy: [[0, 0], [0.12, -0.05], [0.28, 0.04], [0.44, -0.05], [0.56, 0]], gy: [[0, 0], [0.34, -7, 'b'], [1, -5]] } };
  }

  // ---------- Kolosse (Bosse mit Armen): beide Fäuste heben und auf den Boden schmettern ----------
  function stampf(r, dx, dy, art) {
    const h0 = near(r.a0, 0), b0 = near(r.b0, 170), hi = 0.5, big = art === 'gross', R = r.al - r.ar, Q = r.bl - r.brr, go = big ? 0.18 : 0.5;
    const tr = {
      ha: [[0, 0], [0.32, -82 - h0], [0.43, -88 - h0], [hi, 48 - h0, 'q'], [0.7, 44 - h0], [1, 0]], hr: [[0, 0], [0.32, R], [hi, R * 1.05, 'q'], [0.7, R], [1, 0]],
      ba: [[0, 0], [0.32, 246 - b0], [0.43, 250 - b0], [hi, 100 - b0, 'q'], [0.7, 104 - b0], [1, 0]], br: [[0, 0], [0.32, Q], [hi, Q * 0.9, 'q'], [1, 0]],
      cr: [[0, 0], [0.12, 5], [0.4, -13], [hi, 17, 'q'], [0.7, 14], [1, 0]], hd: [[0, 0], [0.4, 8], [hi, -9, 'q'], [0.7, -6], [1, 0]], px: [[0, 0], [0.4, -4], [hi, 5, 'q'], [0.7, 4], [1, 0]], py: [[0, 0], [0.12, 4], [0.4, -3], [hi, 9, 'q'], [0.7, 7], [1, 0]],
      mx: [[0, 0], [0.4, dx * go * 0.9], [hi, dx * go, 'o'], [0.72, dx * go], [1, 0]], my: [[0, 0], [0.14, 0], [0.38, dy * go - (big ? 26 : 12), 'o'], [hi, dy * go, 'i'], [0.72, dy * go], [1, 0]],
      sy: [[0, 0], [0.12, -0.03], [0.4, 0.04], [hi, -0.05, 'q'], [0.66, 0]], rr: [[0, 0], [0.4, -4], [hi, 4, 'q'], [0.7, 3], [1, 0]],
    };
    return { tr: join(tr, steps(0.14, 0.4, 2, 6, 7)), d: big ? 1150 : 900, hit: hi, front: [0, 1] };
  }
  // ---------- Tiere: anspringen und zubeißen, Atem speien, einstecken, umfallen, sich freuen ----------
  const biss = (dx, dy, art) => ({ d: art === 'boss' ? 900 : 620, hit: 0.5, tr: {
    mx: [[0, 0], [0.18, -8], [0.44, dx * 0.92, 's'], [0.5, dx, 'o'], [0.68, dx * 0.95], [0.97, 0]], my: [[0, 0], [0.18, 0], [0.34, dy * 0.6 - (art === 'boss' ? 10 : 34), 'o'], [0.5, dy, 'q'], [0.68, dy], [0.83, dy * 0.4 - (art === 'boss' ? 5 : 18), 'o'], [0.97, 0, 'q']],
    rear: [[0, 0], [0.18, 4], [0.36, -20], [0.5, 9, 'q'], [0.66, 3], [1, 0]], head: [[0, 0], [0.2, -7], [0.42, -3], [0.5, 15, 'q'], [0.66, 6], [1, 0]], lean: [[0, 0], [0.2, -8], [0.5, 9, 'q'], [0.7, 3], [1, 0]],
    run: [[0, 0], [0.24, 1], [0.34, -1], [0.44, 0.7], [0.5, 0], [0.7, 0], [0.8, -0.7], [0.92, 0.5], [1, 0]], sx: [[0, 0], [0.18, 0.07], [0.36, 0.05], [0.5, -0.06, 'q'], [0.6, 0.02], [1, 0]], sy: [[0, 0], [0.18, -0.12], [0.36, 0.06], [0.5, 0.02], [0.56, -0.08], [0.7, 0]] } });
  const speien = (art) => ({ d: art === 'gross' ? 980 : 640, hit: 0.5, tr: { rear: [[0, 0], [0.36, -17], [0.44, -18], [0.5, 5, 'q'], [0.7, 3], [1, 0]], head: [[0, 0], [0.36, -9], [0.44, -11], [0.5, 13, 'q'], [0.72, 9], [1, 0]], lean: [[0, 0], [0.4, -7], [0.5, 6, 'q'], [1, 0]], sy: [[0, 0], [0.16, -0.08], [0.4, 0.08], [0.5, -0.05, 'q'], [0.64, 0]], sx: [[0, 0], [0.16, 0.05], [0.4, -0.04], [0.5, 0.06, 'q'], [0.7, 0]], my: art === 'gross' ? [[0, 0], [0.16, 0], [0.4, -20, 'o'], [0.5, -4, 'q'], [0.6, 0]] : [[0, 0]], mx: [[0, 0], [0.44, -4], [0.5, 4, 'q'], [1, 0]] } });
  const tierTreffer = (f = 1) => ({ d: 330, tr: { mx: [[0, 0], [0.24, -11 * f, 'o'], [1, 0]], rear: [[0, 0], [0.24, -10 * f, 'o'], [0.6, 3 * f], [1, 0]], head: [[0, 0], [0.24, -9 * f, 'o'], [1, 0]], lean: [[0, 0], [0.24, -7 * f, 'o'], [1, 0]], sx: [[0, 0], [0.18, -0.06 * f, 'o'], [0.5, 0.02], [1, 0]] } });
  const tierSturz = () => ({ d: 700, stay: true, tr: { rear: [[0, 0], [0.25, -20, 'o'], [0.6, 0], [1, 0]], mx: [[0, 0], [0.3, -12, 'o'], [0.8, -20], [1, -20]], my: [[0, 0], [0.25, -14, 'o'], [0.7, 0, 'q']], rr: [[0, 0], [0.3, -12], [0.76, -88, 'q'], [0.86, -80], [1, -86]], sy: [[0, 0], [0.76, 0], [0.84, -0.1], [1, -0.03]] } });
  // große Ungetüme brechen in sich zusammen
  const sinken = () => ({ d: 1100, stay: true, tr: { rear: [[0, 0], [0.16, -13, 'o'], [0.34, 4], [0.5, -7], [0.8, 6, 'q'], [1, 5]], head: [[0, 0], [0.16, -9, 'o'], [0.5, -4], [0.85, 20, 'q'], [1, 17]], lean: [[0, 0], [0.5, -5], [0.85, 12, 'q'], [1, 10]], sy: [[0, 0], [0.45, 0.02], [0.82, -0.3, 'q'], [0.9, -0.25], [1, -0.28]], sx: [[0, 0], [0.82, 0.08, 'q'], [1, 0.06]], mx: [[0, 0], [0.2, -8, 'o'], [1, -10]] } });
  const tierJubel = () => ({ d: 1300, stay: true, tr: { my: [[0, 0], [0.08, 0], [0.22, -26, 'o'], [0.36, 0, 'q'], [0.42, 0], [0.55, -20, 'o'], [0.67, 0, 'q'], [0.72, 0], [0.82, -9, 'o'], [0.92, 0, 'q']], rear: [[0, 0], [0.22, -16], [0.36, 2], [0.55, -14], [0.67, 2], [1, -5]], sy: [[0, 0], [0.08, -0.12], [0.2, 0.08], [0.36, -0.1], [0.44, -0.04], [0.54, 0.07], [0.67, -0.08], [0.8, 0]], head: [[0, 0], [0.22, -5], [0.4, 5], [0.55, -5], [1, 0]] } });

  // Bosse: Blickrichtung der Bilder (nur Glut schaut nach rechts) und Gelenke der beiden Kolosse (Bild gespiegelt)
  FR.BOSSRIG = {
    eisen: { k: 'koloss', hd: [54, 10], nk: [54, 17], pv: [52, 50], L: [[40, 52], [34, 68], [28, 88]], R: [[62, 53], [70, 68], [69, 87]], A: [[72, 17], [78, 38], [88, 60]], B: [[25, 17], [12, 38], [16, 60]] },
    nebel: { k: 'koloss', hd: [32, 27], nk: [38, 35], pv: [42, 57], L: [[36, 60], [29, 72], [30, 88]], R: [[49, 62], [56, 74], [66, 92]], A: [[53, 33], [72, 37], [74, 18]], B: [[22, 42], [12, 58], [9, 80]] },
    glut: { wing: 5, run: 0.3, rechts: true }, frost: { wave: 1.6, run: 0 }, sturm: { wave: 2.6, run: 0.4 },
  };
  for (const n in FR.BOSSRIG) Object.assign(FR.BOSSRIG[n], (FR.RIGS || {})['boss_' + n]); // Ausschnitte der Koloss-Arme
  // Der Fuchs schaut in den unteren Stufen nach links, alle anderen Tiere nach rechts
  FR.petLeft = (sp, tier) => sp === 'nebel' && !(tier && FR.tierIdx(tier) >= 4);

  FR.PUPPE = { B, NB, CH, zero, prep, solve, sample, stand, lauf, lage, gang, folge, near, ang, app, mul, turn, sm, mix, clamp, len: len0, clips: { hieb, stich, schuss, zauber, block, treffer, ausweichen, sturz, jubel, stampf, biss, speien, tierTreffer, tierSturz, sinken, tierJubel } };
}
