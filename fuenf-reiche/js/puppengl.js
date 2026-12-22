// Fünf Reiche – zeichnet die Puppen aus puppe.js mit WebGL: eine gemeinsame Leinwand für alle Kämpfer.
// Ohne WebGL (oder wenn ein Bild fehlt) bleibt der Kämpfer einfach das normale Bild, siehe stage.js.
{
  const FR = window.FR, P = FR.PUPPE, { B, NB, CH, app, mul, turn, sm, mix, clamp } = P;
  const VS = 'attribute vec2 p;attribute vec2 t;attribute vec2 r;uniform vec2 res;varying vec2 vt;varying vec2 vr;void main(){vt=t;vr=r;gl_Position=vec4(p.x/res.x*2.-1.,1.-p.y/res.y*2.,0.,1.);}';
  // mode: 0 Bild, 4 Schatten, 5 Spur, 6 Leuchtrand; pt: 0 alles, 1 nur Waffenarm, 2 nur zweiter Arm, 3 nur Waffe mit Hand
  const FS = `precision highp float;varying vec2 vt;varying vec2 vr;uniform sampler2D tx;uniform float mode;uniform float pt;uniform float al;uniform vec4 tint;uniform vec2 rad;uniform vec4 kp;uniform vec2 a0;uniform vec2 a1;uniform vec2 a2;uniform vec2 b0;uniform vec2 b1;uniform vec2 b2;uniform vec2 w0;uniform vec2 w1;uniform float two;uniform float sr;
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/max(dot(d,d),.01),0.,1.));}
float teil(){float dA=min(seg(vr,a0,a1),seg(vr,a1,a2));if(sr>0.&&dA<7.&&length(vr-a2)>3.6){float e=smoothstep(sr-.3,sr+.3,seg(vr,w0,w1));return pt<1.5?e:1.-e;}float dB=two>.5?min(seg(vr,b0,b1),seg(vr,b1,b2)):99.,dW=min(min(seg(vr,w0,a2),seg(vr,a2,w1))*.9,length(vr-a2)-3.6);if(two>.5)dW=min(dW,length(vr-b2)-3.6);if(two>1.5)dW=99.;
float m=pt<1.5?min(dB,dW)-dA:pt<2.5?min(dA,dW)-dB:min(dA,dB)-dW;return clamp((m+1.3)*1.6,0.,1.);}
void main(){
if(mode>5.5){float q=pt>.5?teil():texture2D(tx,vt).a>.985?0.:1.;float s=0.;if(q>.004)for(int i=0;i<12;i++){float w=float(i)*.5236;vec2 d=vec2(cos(w),sin(w))*rad;s+=texture2D(tx,vt+d).a+texture2D(tx,vt+d*.55).a*1.3;}s=min(1.,s/15.)*q;gl_FragColor=vec4(tint.rgb*s*al,0.);return;}
if(mode>4.5){float k=vr.x;gl_FragColor=vec4(mix(tint.rgb,vec3(1.),vr.y*vr.y*vr.y*.9)*al*k*k*smoothstep(0.,.5,vr.y),0.);return;}
if(mode>3.5){float d=length(vr);float s=1.-smoothstep(0.,1.,d);s*=s;float g=smoothstep(.35,.7,d)*(1.-smoothstep(.7,1.,d));gl_FragColor=vec4(tint.rgb*g*tint.a,s*al);return;}
vec4 c=texture2D(tx,vt,-.7);if(c.a<.004)discard;if(pt>.5)c*=teil();if(kp.z>0.)c*=1.-smoothstep(.8,1.,length((vt-kp.xy)/kp.zw));c.rgb=mix(c.rgb,tint.rgb*c.a,tint.a);gl_FragColor=c*al;}`;
  let gl, cv, U, buf, broken = false;
  const figs = new Map(), files = new Map(); // geladene Figuren und Atlanten
  const N = 6; // Zahlen je Eckpunkt: x, y, u, v, Ruhelage x, y
  let data = new Float32Array(4096 * N);

  function init() {
    if (gl || broken) return !!gl;
    cv = document.createElement('canvas'); cv.className = 'puppen'; cv.setAttribute('aria-hidden', 'true');
    const o = { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'low-power' };
    try { gl = cv.getContext('webgl2', o) || cv.getContext('webgl', o); } catch (e) { gl = null; }
    if (!gl) { broken = true; return false; }
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }, pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); ['p', 't', 'r'].forEach((n, i) => gl.bindAttribLocation(pr, i, n)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { gl = null; broken = true; return false; }
    gl.useProgram(pr); U = {};
    for (const n of ['res', 'tx', 'mode', 'pt', 'al', 'tint', 'rad', 'kp', 'a0', 'a1', 'a2', 'b0', 'b1', 'b2', 'w0', 'w1', 'two', 'sr']) U[n] = gl.getUniformLocation(pr, n);
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 2, gl.FLOAT, false, N * 4, i * 8); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    // Einmal unsichtbar zeichnen: der Grafiktreiber übersetzt das Programm sonst erst beim ersten Kampfbild, und das ruckelt
    const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, 4 * N), gl.DYNAMIC_DRAW); gl.uniform2f(U.res, 1, 1); for (const m of [0, 4, 5, 6]) { gl.uniform1f(U.mode, m); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } gl.flush(); gl.deleteTexture(tx);
    // Grafikspeicher verloren (Handy im Hintergrund): beim nächsten Kampf neu anfangen, bis dahin normale Bilder
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); figs.clear(); gl = null; if (cur) cur.lost(); });
    return true;
  }
  // Bilder abseits des Hauptfadens entpacken (sonst stockt das Menü beim Vorladen); klappt das nicht, ganz normal als Bild laden
  let plain = !window.createImageBitmap || !/^http/.test(location.protocol);
  const once = (key, make) => files.get(key) || files.set(key, make().catch((e) => { files.delete(key); throw e; })).get(key);
  const asImg = (src) => once('i' + src, () => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; }));
  async function load(src) {
    if (!plain) try { return await createImageBitmap(await once(src, async () => { const r = await fetch(src); if (!r.ok) throw new Error(src); return r.blob(); })); } catch (e) { plain = true; }
    return asImg(src);
  }

  // ---------- Netz und Knochengewichte ----------
  // Entfernung zu jedem Knochen entlang der Figur (nicht durch die Luft), daraus die Gewichte
  function weights(mask, gw, gh, bones, pts) {
    const D = bones.map(([, a, b, r]) => {
      const d = new Float32Array(gw * gh).fill(1e4), dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy || 0.01;
      const x0 = Math.min(a[0], b[0]) - 3, x1 = Math.max(a[0], b[0]) + 3, y0 = Math.min(a[1], b[1]) - 3, y1 = Math.max(a[1], b[1]) + 3;
      for (let y = Math.max(0, y0 | 0); y <= Math.min(gh - 1, y1); y++) for (let x = Math.max(0, x0 | 0); x <= Math.min(gw - 1, x1); x++) { const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / q, 0, 1), e = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); if (e < 2.5) d[y * gw + x] = e; }
      const go = (i, j, w) => { const v = d[j] + w * (mask[i] ? 1 : 4); if (v < d[i]) d[i] = v; };
      for (let n = 0; n < 2; n++) {
        for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const i = y * gw + x; if (x) go(i, i - 1, 1); if (y) { go(i, i - gw, 1); if (x) go(i, i - gw - 1, 1.41); if (x < gw - 1) go(i, i - gw + 1, 1.41); } }
        for (let y = gh - 1; y >= 0; y--) for (let x = gw - 1; x >= 0; x--) { const i = y * gw + x; if (x < gw - 1) go(i, i + 1, 1); if (y < gh - 1) { go(i, i + gw, 1); if (x) go(i, i + gw - 1, 1.41); if (x < gw - 1) go(i, i + gw + 1, 1.41); } }
      }
      return [d, r];
    });
    const bi = [], bw = [], loose = [];
    for (const [x, y] of pts) {
      const i = clamp(Math.round(y), 0, gh - 1) * gw + clamp(Math.round(x), 0, gw - 1); let lo = 1e4;
      const l = D.map(([d, r], n) => { const e = Math.max(0, d[i] - r); lo = Math.min(lo, e); return [bones[n][0], 1 / (e + 0.7) ** 4]; }).sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((a, e) => a + e[1], 0);
      for (let k = 0; k < 4; k++) { bi.push(l[k] ? l[k][0] : 0); bw.push(l[k] ? l[k][1] / s : 0); }
      loose.push(sm(5, 20, lo));
    }
    return { bi, bw, loose };
  }
  // Gitter über einen Ausschnitt; nur Felder, in denen etwas zu sehen ist (plus Rand fürs Leuchten)
  function grid(x0, y0, x1, y1, step, keep) {
    const nx = Math.max(1, Math.round((x1 - x0) / step)), ny = Math.max(1, Math.round((y1 - y0) / step)), id = new Map(), pts = [], tri = [];
    const v = (i, j) => { const k = j * (nx + 1) + i; if (!id.has(k)) { id.set(k, pts.length); pts.push([x0 + ((x1 - x0) * i) / nx, y0 + ((y1 - y0) * j) / ny]); } return id.get(k); };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { if (!keep(x0 + ((x1 - x0) * i) / nx, y0 + ((y1 - y0) * j) / ny, x0 + ((x1 - x0) * (i + 1)) / nx, y0 + ((y1 - y0) * (j + 1)) / ny)) continue; const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1); tri.push(a, b, c, b, d, c); }
    return { pts, tri };
  }

  // Netz eines Beins. Jeder Punkt merkt sich seinen Abstand von Knie und Knöchel; am Gelenk wird der Winkel überblendet, nicht der Ort.
  // So bleibt das Bein überall gleich dick und gleich lang und knickt nur im Knie
  function beinnetz(b, q, u, uv, keep) {
    const [, , pw, ph, dx, dy] = q, G = 3, m = grid(dx / u - G, dy / u - G, (dx + pw) / u + G, (dy + ph) / u + G, 2.6, keep), [h, n, a] = b.n, nrm = (x, y) => { const d = Math.hypot(x, y) || 1; return [x / d, y / d]; };
    const d1 = nrm(n[0] - h[0], n[1] - h[1]), d2 = nrm(a[0] - n[0], a[1] - n[1]), bs = nrm(d1[0] + d2[0], d1[1] + d2[1]), lang = (x, y, d, k) => { const s = (x * d[0] + y * d[1]) * (k - 1); return [x + d[0] * s, y + d[1] * s]; };
    m.leg = new Float32Array(m.pts.length * 6);
    m.pts.forEach(([x, y], i) => {
      const kx = x - n[0], ky = y - n[1], ax = x - a[0], ay = y - a[1], w1 = sm(-3.4, 3.4, kx * bs[0] + ky * bs[1]), al = ax * d2[0] + ay * d2[1], qu = Math.abs(ax * d2[1] - ay * d2[0]), w2 = w1 < 1 ? 0 : Math.max(sm(-2.2, 1.6, al), sm(4, 6.5, qu) * sm(-10, -5, al));
      const p1 = lang(kx, ky, d1, b.k1), p2 = lang(kx, ky, d2, b.k2), q2 = lang(ax, ay, d2, b.k2);
      m.leg.set([w1, w2, mix(p1[0], p2[0], w1), mix(p1[1], p2[1], w1), mix(q2[0], ax, w2), mix(q2[1], ay, w2)], i * 6);
    });
    m.uv = m.pts.map(([x, y]) => uv(x, y)); return m;
  }

  // Netz eines Arms: wie das Bein knickt er nur im Gelenk. Ober- und Unterarm dürfen sich der Länge nach verkürzen (Perspektive)
  function armnetz(N, q, u, uv, keep) {
    const [, , pw, ph, dx, dy] = q, G = 3, m = grid(dx / u - G, dy / u - G, (dx + pw) / u + G, (dy + ph) / u + G, 2.4, keep), [S, E, H] = N, nrm = (x, y) => { const d = Math.hypot(x, y) || 1; return [x / d, y / d]; };
    const d1 = nrm(E[0] - S[0], E[1] - S[1]), d2 = nrm(H[0] - E[0], H[1] - E[1]); let bs = nrm(d1[0] + d2[0], d1[1] + d2[1]); const k = d1[0] * d2[0] + d1[1] * d2[1], b = k < 0 ? 2.4 : 3.2; if (k < -0.8) { bs = nrm(-(d2[1] - d1[1]), d2[0] - d1[0]); if (bs[0] * d2[0] + bs[1] * d2[1] < 0) bs = [-bs[0], -bs[1]]; }
    m.arm = new Float32Array(m.pts.length * 6); m.d = [...d1, ...d2];
    m.pts.forEach(([x, y], i) => { const kx = x - E[0], ky = y - E[1], s1 = kx * d1[0] + ky * d1[1], s2 = kx * d2[0] + ky * d2[1]; m.arm.set([sm(-b, b, kx * bs[0] + ky * bs[1]), kx, ky, s1, s2, 1 - 0.22 * (1 - sm(-3, 7, (x - S[0]) * d1[0] + (y - S[1]) * d1[1]))], i * 6); });
    m.uv = m.pts.map(([x, y]) => uv(x, y)); return m;
  }

  // Bild + Ausschnitte laden, zu einer Textur zusammensetzen, Netze bauen
  const loading = new Map();
  function figure(id, src, rig, flip) { // dieselbe Figur nie zweimal gleichzeitig bauen
    if (figs.has(id)) return Promise.resolve(figs.get(id));
    if (!loading.has(id)) loading.set(id, build(id, src, rig, flip).finally(() => loading.delete(id)));
    return loading.get(id);
  }
  async function build(id, src, rig, flip) {
    const at = rig && rig.f ? load(`art/rig/${rig.f}.webp`) : null; if (at) at.catch(() => {}); const img = await load(src), pack = at && await at;
    if (!gl) throw new Error('kein WebGL');
    const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height, u = H / 100, M = Math.ceil(5 * u), p = (rig && rig.p) || [0, 0, 0], arm = p[1], shd = p[2];
    // Aufbau der Textur: Körper oben links, alle anderen Teile in Reihen rechts daneben
    const all = rig && rig.q ? [...p, ...rig.q, ...(rig.w || [])] : p, parts = all.map((q, i) => ({ q, i })).filter((e) => e.i && e.q).sort((a, b) => b.q[3] - a.q[3]), colW = Math.max(0, ...parts.map((e) => e.q[2]), parts.length > 2 ? Math.round(W * 0.75) : 0) + 2 * M, spot = []; let cx = 0, cy = 0, row = 0;
    for (const { q, i } of parts) { const pw = q[2] + 2 * M, ph = q[3] + 2 * M; if (cx + pw > colW) { cx = 0; cy += row; row = 0; } spot[i] = [W + 2 * M + cx + M, cy + M]; cx += pw; row = Math.max(row, ph); }
    const w = W + 2 * M + (parts.length ? colW : 0), h = Math.max(H + 2 * M, cy + row);
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h;
    // Bilder, die nach links schauen, gespiegelt ablegen: im Netz blicken alle nach rechts
    if (flip) { g.save(); g.translate(W + 2 * M, 0); g.scale(-1, 1); g.drawImage(img, M, M); g.restore(); } else g.drawImage(img, M, M);
    if (p[0]) { const [sx, sy, pw, ph, dx, dy] = p[0]; g.clearRect(M + dx, M + dy, pw, ph); g.drawImage(pack, sx, sy, pw, ph, M + dx, M + dy, pw, ph); }
    for (const { q, i } of parts) g.drawImage(pack, q[0], q[1], q[2], q[3], spot[i][0], spot[i][1], q[2], q[3]);
    const uvP = (i) => (x, y) => [(x * u - all[i][4] + spot[i][0]) / w, (y * u - all[i][5] + spot[i][1]) / h];
    // grobe Sichtbarkeitskarte des Rocks: nur dort liegt er über den Beinen
    const gw = Math.ceil(W / u), gh = 100, karte = (draw) => { const mc = document.createElement('canvas'), mg = mc.getContext('2d', { willReadFrequently: true }); mc.width = gw; mc.height = gh; draw(mg); return mg.getImageData(0, 0, gw, gh).data; };
    const sicht = (q, rand) => { const d = karte((mg) => mg.drawImage(pack, q[0], q[1], q[2], q[3], q[4] / u, q[5] / u, q[2] / u, q[3] / u)); return (x0, y0, x1, y1) => { for (let y = Math.max(0, Math.floor(y0 - rand)); y <= Math.min(gh - 1, y1 + rand); y++) for (let x = Math.max(0, Math.floor(x0 - rand)); x <= Math.min(gw - 1, x1 + rand); x++) if (d[(y * gw + x) * 4 + 3] > 8) return true; return false; }; };
    const starr = (q, i, G) => { const uv = uvP(i), m = grid(q[4] / u - G, q[5] / u - G, (q[4] + q[2]) / u + G, (q[5] + q[3]) / u + G, 6, sicht(q, 3)); m.uv = m.pts.map(([x, y]) => uv(x, y)); return m; }; // starres Teil ohne die leeren Ecken
    const vorn = all[3] ? sicht(all[3], 1) : null;
    // grobe Sichtbarkeitskarte des Körpers, 1 Feld = 1 Einheit
    const px = karte((mg) => mg.drawImage(c, M, M, gw * u, H, 0, 0, gw, gh)), mask = new Uint8Array(gw * gh); let left = gw, right = 0;
    for (let i = 0; i < mask.length; i++) if (px[i * 4 + 3] > 40) { mask[i] = 1; if (i > gw * 90 && !(rig && rig.q)) { left = Math.min(left, i % gw); right = Math.max(right, i % gw); } }
    const seen = (x0, y0, x1, y1) => { for (let y = Math.max(0, Math.floor(y0 - 3)); y <= Math.min(gh - 1, y1 + 3); y++) for (let x = Math.max(0, Math.floor(x0 - 3)); x <= Math.min(gw - 1, x1 + 3); x++) if (mask[y * gw + x]) return true; return false; };
    const f = { id, W: W / u, u, tw: w, th: h, M, foot: [left, right], rig: rig && rig.k ? P.prep(rig) : null, wild: rig && !rig.k ? rig : {} };
    const uvB = (x, y) => [(x * u + M) / w, (y * u + M) / h];
    const body = grid(-4, -4, f.W + 4, 104, 4, seen); f.body = body; body.uv = body.pts.map(([x, y]) => uvB(x, y));
    const r = f.rig;
    if (r) {
      const own = r.k === 'haende' || (r.k === 'koloss' && !arm) || r.nurhand, kol = r.k === 'koloss', toe = (l) => [l[2][0] + 3, l[2][1] + 4], hand = (q) => { const [, e, k] = q, d = Math.hypot(k[0] - e[0], k[1] - e[1]) || 1; return [k[0] + ((k[0] - e[0]) / d) * 4, k[1] + ((k[1] - e[1]) / d) * 4]; };
      if (r.q) f.foot = [Math.min(r.L[2][0], r.R[2][0]) - 4, Math.max(r.L[2][0], r.R[2][0]) + 7];
      const bones = [[B.pelvis, r.L[0], r.R[0], 5], [B.chest, r.ch, r.nk, 7], [B.chest, r.A[0], r.B[0], 3], [B.head, r.nk, r.hd, 6]];
      if (!r.q) bones.push([B.tl, r.L[0], r.L[1], 3], [B.sl, r.L[1], r.L[2], 3], [B.fl, r.L[2], toe(r.L), 2], [B.tr, r.R[0], r.R[1], 3], [B.sr, r.R[1], r.R[2], 3], [B.fr, r.R[2], toe(r.R), 2]);
      if (own) bones.push([B.ua, r.A[0], r.A[1], 2], [B.fa, r.A[1], r.A[2], 2], [B.wp, r.A[2], hand(r.A), 2]);
      if (own || !(r.two || kol)) bones.push([B.ub, r.B[0], r.B[1], 2], [B.fb, r.B[1], r.B[2], 2], [B.hb, r.B[2], hand(r.B), 2]);
      if (shd && r.sc && !r.fest) bones.push([B.sh, r.sc, r.sc, Math.min(shd[2], shd[3]) / u * 0.42]); // was hinter dem Schild liegt, wandert mit ihm
      Object.assign(body, weights(mask, gw, gh, bones, body.pts));
      if (r.q) {
        const hy = (r.L[0][1] + r.R[0][1]) / 2, xl = r.L[0][0], xr = Math.max(xl + 4, r.R[0][0]);
        // Unterhalb der Hüfte hängt der Stoff an beiden Oberschenkeln, links mehr am linken, rechts mehr am rechten
        body.pts.forEach(([x, y], i) => {
          const j = i * 4; let own2 = 0; for (let n = j; n < j + 4; n++) if (body.bi[n] <= B.chest) own2 += body.bw[n];
          const k = sm(hy, hy + 15, y) * 0.92 * own2; if (k < 0.02) return; const q = sm(xl - 3, xr + 3, x);
          for (let n = j; n < j + 2; n++) body.bw[n] *= 1 - k; const rest = body.bw[j] + body.bw[j + 1] || 1; for (let n = j; n < j + 2; n++) body.bw[n] *= (1 - k) / rest;
          body.bi[j + 2] = B.tl; body.bw[j + 2] = k * (1 - q); body.bi[j + 3] = B.tr; body.bw[j + 3] = k * q;
        });
        // Was am Rand des Schilds noch vom Schild stammt, hängt ganz an ihm
        if (shd && r.sc && !r.fest) {
          const d = karte((mg) => mg.drawImage(pack, shd[0], shd[1], shd[2], shd[3], shd[4] / u, shd[5] / u, shd[2] / u, shd[3] / u)), rand = (x, y) => { let m = 9; for (let j = Math.max(0, Math.floor(y - 5)); j <= Math.min(gh - 1, y + 5); j++) for (let i = Math.max(0, Math.floor(x - 5)); i <= Math.min(gw - 1, x + 5); i++) if (d[(j * gw + i) * 4 + 3] > 120) m = Math.min(m, Math.hypot(i + 0.5 - x, j + 0.5 - y)); return m; };
          body.pts.forEach(([x, y], i) => { const k = 1 - sm(2.5, 5, rand(x, y)), j = i * 4; if (k <= 0) return; let n = 0; for (let q = 1; q < 4; q++) if (body.bw[j + q] < body.bw[j + n]) n = q; for (let q = 0; q < 4; q++) body.bw[j + q] *= 1 - k; body.bi[j + n] = B.sh; body.bw[j + n] = k; let sum = 0; for (let q = 0; q < 4; q++) sum += body.bw[j + q]; for (let q = 0; q < 4; q++) body.bw[j + q] /= sum || 1; });
        }
        if (vorn) { const tri = []; for (let i = 0; i < body.tri.length; i += 6) { const a = body.pts[body.tri[i]], e = body.pts[body.tri[i + 5]], d = body.pts[body.tri[i + 4]]; if (vorn(a[0], a[1], d[0], d[1])) for (let n = 0; n < 6; n++) tri.push(body.tri[i + n]); } const uv = uvP(3); f.front = { pts: body.pts, tri, uv: body.pts.map(([x, y]) => uv(x, y)), wie: body }; }
        f.legs = r.bein.map((b) => beinnetz(b, all[4 + b.von], u, uvP(4 + b.von), sicht(all[4 + b.von], 3)));
      }
      if (arm && rig.w) { // Arme und Waffe einzeln
        f.glied = [[r.an || r.A, 1, 'AA'], [r.ab || r.B, 7, 'AB']].filter((g) => all[g[1]]).map(([n, i, w]) => { const m = armnetz(n, all[i], u, uvP(i), sicht(all[i], 3)); m.wer = w; return m; }).reverse(); f.weapon = starr(all[6], 6, 4);
        const kr = r.kr || Math.hypot(r.hd[0] - r.nk[0], r.hd[1] - r.nk[1]) * 1.2, [kx, ky] = uvB(...(r.kp || r.hd)); f.kopf = [kx, ky, (kr * 0.9 * u) / w, (kr * u) / h]; // Kopfoval im Bild
      } else if (arm) {
        const [, , pw, ph, dx, dy] = arm, uv = uvP(1), x0 = dx / u, y0 = dy / u, x1 = (dx + pw) / u, y1 = (dy + ph) / u;
        const seg = (x, y, a, b) => { const ex = b[0] - a[0], ey = b[1] - a[1], t = clamp(((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1), 0, 1); return Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t); };
        const lim = kol ? 24 : 13, limb = (q, bu, bf) => { const m = grid(x0, y0, x1, y1, 3, (a, b, c2, d) => { const x = (a + c2) / 2, y = (b + d) / 2; return Math.min(seg(x, y, q[0], q[1]), seg(x, y, q[1], q[2])) < lim; }); m.uv = m.pts.map(([x, y]) => uv(x, y)); m.bi = []; m.bw = []; m.loose = m.pts.map(() => 0); for (const [x, y] of m.pts) { const a = 1 / (seg(x, y, q[0], q[1]) + 0.8) ** 4, b = 1 / (seg(x, y, q[1], q[2]) + 0.8) ** 4; m.bi.push(bu, bf, 0, 0); m.bw.push(a / (a + b), b / (a + b), 0, 0); } return m; };
        if (!own) { f.armA = limb(r.A, B.ua, B.fa); if (r.two || kol) f.armB = limb(r.B, B.ub, B.fb); }
        const G = 4; // Rand fürs Leuchten
        if (!kol) f.weapon = starr(arm, 1, G);
        f.lines = [r.A[0], r.A[1], r.A[2], r.B[0], r.B[1], r.B[2], ...(r.wl || [r.u || r.A[2], r.t || r.A[2]])];
      }
      if (shd) f.shield = starr(shd, 2, 4);
    }
    for (const b of [img, pack]) if (b && b.close) b.close();
    f.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, f.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    const two = window.WebGL2RenderingContext && gl instanceof WebGL2RenderingContext;
    if (two) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, two ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // höchstens 26 Figuren im Grafikspeicher behalten
    if (figs.size >= 26) for (const [k, o] of figs) if (!cur || !cur.uses(o)) { gl.deleteTexture(o.tex); figs.delete(k); break; }
    figs.set(id, f); return f;
  }

  // ---------- Tiere und Bosse: biegen, stauchen und strecken statt Knochen ----------
  // Pose: lean (Neigung), head (Kopf vor), run (Laufphase −1…1), rear (aufbäumen), dazu mx, my, rr, sx, sy
  function beast(f, p, x, y, t, ph) {
    const cx = f.W / 2, w = f.W, fr = clamp((x - w * 0.42) / (w * 0.5), 0, 1), bk = 1 - clamp(x / (w * 0.4), 0, 1), up = clamp((92 - y) / 80, 0, 1), low = clamp((y - 62) / 34, 0, 1);
    const wd = f.wild, run = (p.run || 0) * (wd.run == null ? 1 : wd.run);
    let X = x + (p.lean || 0) * up * up + (p.head || 0) * fr * up, Y = y;
    X += run * low * low * (Math.sin(x * 0.16) > 0 ? 9 : -9); Y -= Math.max(0, run * (Math.sin(x * 0.16) > 0 ? 1 : -1)) * low * 6;
    const a = (p.rear || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), hx = cx - w * 0.22, hy = 92, dx = X - hx, dy = Y - hy, m = clamp(0.25 + fr * 0.4 + up, 0, 1); // aufbäumen um die Hinterbeine
    X = mix(X, hx + dx * c - dy * s, m); Y = mix(Y, hy + dx * s + dy * c, m);
    const side = Math.abs(x - cx);
    if (wd.wave) { const k = clamp((side - 6) / 30, 0, 1) + up * 0.35; X += Math.sin(t * 1.9 + y * 0.1 + ph) * wd.wave * k; Y += Math.cos(t * 1.6 + x * 0.09) * wd.wave * 0.7 * k; }
    if (wd.wing) Y += Math.sin(t * 2.6 + ph) * wd.wing * clamp((60 - y) / 40, 0, 1) * clamp((side - 14) / 30, 0, 1);
    X += Math.sin(t * 2.1 + ph - y * 0.05) * 1.2 * bk * up; Y += Math.sin(t * 1.9 + ph) * 0.7 * up; // Atmen, Schwanz
    return [X, Y];
  }

  const DAMPF = { cr: 0.35, hd: 0.5, px: 0.4, py: 0.4 };
  let cur = null; // die laufende Bühne
  FR.puppen = function (arena, units, seed) {
    if (!init()) return null;
    const list = new Map(), api = {}; let W = 1, H = 1, dpr = 1, raf = 0, last = 0, n = 0;
    if (cur) cur.stop();
    units.appendChild(cv);
    const measure = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1) * (FR.fein || 1); W = arena.clientWidth || 1; H = arena.clientHeight || 1;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      for (const s of list.values()) place(s);
    };
    function place(s) {
      const e = s.el, h = e.offsetHeight, w = e.offsetWidth; s.x = e.offsetLeft; s.y = e.offsetTop; s.h = h;
      s.k = Math.min(h / 100, (w * (s.boss ? 1.15 : 1.12)) / s.f.W);
    }
    const ro = window.ResizeObserver ? new ResizeObserver(() => measure()) : null;

    api.add = async (key, o) => { // o: el, id, src, rig, side, flip, boss, beast, glow, shadow
      const f = await figure(o.id, o.src, o.rig, o.flip);
      if (cur !== api) return;
      const s = Object.assign({ f, key, pose: P.zero(), clip: null, over: [], t: 0, uhr: 0, plan: P.stand(), ph: (n++ * 1.7) % 6.28, dir: o.side === 0 ? 1 : -1, face: o.side === 0 ? 1 : -1, alpha: 1, flash: -9, lag: 0, vx: 0, M: [] }, o);
      s.pose.lean = s.pose.head = s.pose.run = s.pose.rear = 0;
      list.set(key, s); place(s); s.el.classList.add('gl');
    };
    api.has = (k) => list.has(k);
    api.uses = (f) => [...list.values()].some((s) => s.f === f);
    api.rig = (k) => list.get(k) && list.get(k).f.rig;
    api.unit = (k) => list.get(k).k;
    // Reichweite von der Körpermitte bis zur Trefferstelle der Waffe, in Einheiten der Figur
    api.reach = (k, thrust) => {
      const { f } = list.get(k), r = f.rig; if (!r) return f.W * 0.38;
      const w = r.t && r.k !== 'haende' ? Math.hypot(r.t[0] - r.A[2][0], r.t[1] - r.A[2][1]) : 0;
      if (r.q) return Math.max(34, r.A[0][0] - f.W / 2 + r.al * 1.06 + w * (thrust ? 0.9 : 0.8) + 9); // mit dem vorderen Drittel der Klinge treffen, nicht mit dem Griff
      return r.A[0][0] - f.W / 2 + r.al * (thrust ? 1.05 : 0.92) + w * (thrust ? 0.85 : 0.62) + 8;
    };
    api.off = (k) => { const s = list.get(k); return s ? [s.dir * s.pose.mx * s.k, (s.pose.my + s.pose.mz) * s.k] : [0, 0]; };
    // Wo steht der Kämpfer gerade (Einheiten vom Heimatplatz), und wo wird er nach der laufenden Schrittfolge stehen (Pixel, wie auf der Bühne)
    const beine = (s) => !!(s && s.f.rig && s.f.rig.q);
    api.stand = (k) => { const s = list.get(k), q = P.lage(s.plan, s.uhr - s.plan.t0); q.X = s.plan.X; q.Y = s.plan.Y; return q; };
    api.ziel = (k) => { const s = list.get(k); return beine(s) ? [s.dir * s.plan.X * s.k, s.plan.Y * s.k] : [0, 0]; };
    const plane = (s, make, v) => { const q = P.lage(s.plan, s.uhr - s.plan.t0); q.X = s.plan.X; q.Y = s.plan.Y; const pl = make(q, v); pl.t0 = s.uhr; s.vor = s.plan; s.plan = pl; };
    // zurück auf den Heimatplatz, rückwärts und mit Blick zum Gegner; v = Zeitmaß
    api.heim = (k, v) => { const s = list.get(k); if (!beine(s) || s.dead) return; plane(s, (q) => P.gang(q, 0, 0, (0.26 + Math.hypot(q.x, q.y) * 0.0075) * v, { v }), v); };

    // Bewegung starten; d = Dauer in ms. Liefert die Zeit bis zum Treffer in ms.
    api.play = (k, clip, d, o) => { const s = list.get(k); if (!s || s.dead) return 0; s.from = beine(s) ? posed(s, 0, P.zero(), true) : Object.assign({}, s.pose); if (clip.weg && beine(s)) plane(s, clip.weg, d / clip.d); s.clip = clip; s.ct = 0; s.cd = d; s.opt = o || {}; return d * (clip.hit || 0.5); };
    api.over = (k, clip, d) => { const s = list.get(k); if (!s || s.dead) return; s.over = s.over.filter((q) => q.t < q.d * 0.5).slice(-1); s.over.push({ clip, t: 0, d }); if (clip.weg && beine(s) && !s.clip && s.uhr > s.plan.t0 + s.plan.d) plane(s, clip.weg, d / clip.d); };
    api.flash = (k, c, a = 0.7) => { const s = list.get(k); if (s) { s.flash = 1; s.fa = a; s.fc = c || [1, 1, 1]; } };
    api.freeze = (k, d) => { const s = list.get(k); if (s) s.stop = Math.max(s.stop || 0, d / 1000); };
    api.die = (k, clip, d) => { const s = list.get(k); if (!s || s.dead) return; api.play(k, clip, d); s.dead = true; s.over = []; };
    api.walk = (k, px, d) => {
      const s = list.get(k); if (!s) return; if (!beine(s)) { s.walk = { px, t: 0, d }; return; }
      const x = -px / s.k; s.plan = P.gang({ x, y: 0, l: [x, 0, 0], r: [x, 0, 0] }, 0, 0, d / 1000, { max: s.f.rig.robe >= 0.6 ? 44 : 66, an: 0.02, ab: 0.4 }); s.plan.t0 = s.uhr; s.vor = null;
    };
    // Millisekunden bis zum Treffer der laufenden Bewegung (0 = schon vorbei)
    api.toHit = (k) => { const s = list.get(k); return s && s.clip ? Math.max(0, s.cd * (s.clip.hit || 0) - s.ct * 1000) : 0; };
    let rate = 1, rateT = 0; // kurze Zeitlupe
    api.slow = (r, d) => { rate = r; rateT = d / 1000; };
    api.busy = (k) => { const s = list.get(k); return !!(s && s.clip); };
    // Ort der Waffenspitze (oder der Handfläche) in Bühnen-Pixeln
    api.tip = (k) => { const s = list.get(k), r = s && s.f.rig; if (!s) return null; if (!r) return toPx(s, app(root(s, s.pose), ...beast(s.f, s.pose, s.f.W * 0.8, 38, s.t, s.ph))); if (!s.R) return toPx(s, r.t || r.A[2]); const q = r.t || r.A[2]; return toPx(s, app(mul(s.R, s.M[B.wp]), q[0], q[1])); };
    api.root = (k) => { const s = list.get(k); return s ? [s.x + s.dir * (s.pose.mx || 0) * s.k, s.y + ((s.pose.my || 0) + s.pose.mz) * s.k] : null; };

    const toPx = (s, q) => [s.x + s.face * (q[0] - s.f.W / 2) * s.k, s.y + (q[1] - 100) * s.k];
    const root = (s, p) => { const px = s.f.rig ? s.f.rig.pv[0] : s.f.W / 2, m = s.face === s.dir ? 1 : -1; return turn(p.rr * m, px, 98, px + p.mx * m, 98 + p.my + (p.mz || 0), 1 + p.sx, 1 + p.sy); };

    // Pose eines Kämpfers zum Zeitpunkt dt Sekunden vor jetzt
    function posed(s, back, p, roh) { // roh: nur die Haltung aus dem Ablauf, ohne Schritte und Atmen
      for (const c in p) p[c] = 0;
      const t = s.t - back, r = s.f.rig, q = s.ph;
      let idle = s.dead ? 0 : 1;
      if (s.clip) {
        const k = clamp((s.ct - back) / (s.cd / 1000), 0, 1); P.sample(s.clip.tr, k, p);
        idle *= 1 - sm(0, 0.12, k) * (1 - sm(0.9, 1, s.clip.stay ? 0 : k)) * 0.8;
        const f = s.from ? 1 - sm(0, 0.11, s.ct - back) : 0;
        if (f > 0) for (const c in s.from) if (c !== 'mx' && c !== 'my') p[c] = mix(p[c] || 0, s.from[c], f);
        const f2 = s.from && !beine(s) ? 1 - sm(0, 0.42, k) : 0; if (f2 > 0) { p.mx = mix(p.mx, s.from.mx, f2); p.my = mix(p.my, s.from.my, f2); }
      }
      if (roh) return p;
      if (idle) {
        const b = Math.sin(t * 2.3 + q), b2 = Math.sin(t * 1.15 + q);
        if (r) { p.breath += 0.011 * b * idle; p.py += 0.55 * b * idle; p.cr += (0.9 * b2 + 0.4) * idle; p.hd += (0.8 * Math.sin(t * 1.3 + q + 1) - 0.9 * b2) * idle; p.ha += 1.6 * Math.sin(t * 2.3 + q - 0.7) * idle; p.wa += 1.4 * Math.sin(t * 2.3 + q - 1.1) * idle; p.ba += 1.6 * b * idle; p.gy += 0.5 * b * idle; p.gr += 0.6 * b2 * idle; }
        else { p.sy += 0.016 * b * idle; p.sx -= 0.01 * b * idle; p.head = (p.head || 0) + 1.4 * b2 * idle; }
      }
      for (const o of s.over) { const a = P.sample(o.clip.tr, clamp(o.t / (o.d / 1000), 0, 1), {}); const mitten = s.clip && s.clip.weg && s.clip !== o.clip; for (const c in a) p[c] = (p[c] || 0) + a[c] * (mitten ? DAMPF[c] || 0 : 1); } // wer gerade zuschlägt, zuckt nur kurz: sein Hieb läuft sauber weiter
      if (beine(s)) { const c = s.uhr - back, pl = c < s.plan.t0 && s.vor ? s.vor : s.plan; P.lauf(pl, c - pl.t0, p); }
      if (s.walk) { // Einmarsch
        const w = s.walk, k = clamp(w.t / (w.d / 1000), 0, 1), e = 1 - (1 - k) ** 1.7, go = 1 - sm(0.82, 1, k), a = w.t * 15 + q;
        p.mx -= (w.px / s.k) * (1 - e);
        if (r) { const st = Math.sin(a), c = Math.cos(a), l = 9 * go; p.lx += st * l; p.rx -= st * l; p.ly -= Math.max(0, c) * 7 * go; p.ry -= Math.max(0, -c) * 7 * go; p.cr += (5 + st * 2) * go; p.ba -= st * 9 * go; } else { p.run = Math.sin(a) * go; p.my -= Math.abs(Math.cos(a)) * 6 * go; p.lean = 5 * go; }
      }
      return p;
    }

    // Eckpunkte eines Netzes verformen und zeichnen. nr: laufende Nummer der gezeichneten Figur, damit Leuchtrand und Bild dieselbe Verformung nutzen
    let nr = 0;
    function skin(s, m, mode, pt, R, M, o) {
      const f = s.f, k = s.k, fx = s.face * k, ox = s.x - s.face * (f.W / 2) * k, oy = s.y - 100 * k, X = m.wie ? m.wie.X : m.X || (m.X = new Float32Array(m.pts.length * 2)), t = s.t;
      const T = o.rigid ? mul(R, o.rigid) : null;
      if (!m.wie && m.nr !== nr) for (let i = 0; i < m.pts.length; i++) {
        const [x, y] = m.pts[i]; let a, b;
        if (T) { a = T[0] * x + T[2] * y + T[4]; b = T[1] * x + T[3] * y + T[5]; } else {
          let u, v;
          if (!m.bi) { const q = beast(f, s.pose, x, y, t, s.ph); u = q[0]; v = q[1]; } else {
            u = v = 0;
            for (let j = i * 4; j < i * 4 + 4; j++) { const w = m.bw[j]; if (w < 0.003) continue; const q = M[m.bi[j]]; u += w * (q[0] * x + q[2] * y + q[4]); v += w * (q[1] * x + q[3] * y + q[5]); }
            const l = m.loose[i]; if (l > 0.01) { u += l * (Math.sin(t * 1.7 + s.ph + y * 0.11) * 1.3 - s.lag * (s.face === s.dir ? 1 : -1)); v += l * (Math.sin(t * 2.2 + x * 0.13) * 0.5 - Math.abs(s.lag) * 0.35); }
          }
          a = R[0] * u + R[2] * v + R[4]; b = R[1] * u + R[3] * v + R[5];
        }
        X[i * 2] = ox + a * fx; X[i * 2 + 1] = oy + b * k;
      }
      m.nr = nr; raus(m, X, mode, pt);
    }
    // Ein Bein: Oberschenkel und Unterschenkel starr, nur im Knie und im Knöchel gebogen
    function bein(s, m, q, mode, R) {
      const f = s.f, k = s.k, fx = s.face * k, ox = s.x - s.face * (f.W / 2) * k, oy = s.y - 100 * k, X = m.X || (m.X = new Float32Array(m.pts.length * 2)), g = m.leg, rad = Math.PI / 180, [kx, ky] = q.K;
      if (m.nr !== nr) for (let i = 0, j = 0; i < m.pts.length; i++, j += 6) {
        const w1 = g[j], w2 = g[j + 1], an = (w2 > 0 ? mix(q.s, q.f, w2) : mix(q.t, q.s, w1)) * rad, c = Math.cos(an), n2 = Math.sin(an), x = w2 > 0 ? g[j + 4] : g[j + 2], y = w2 > 0 ? g[j + 5] : g[j + 3], a = (w2 > 0 ? q.x : kx) + c * x - n2 * y, b = (w2 > 0 ? q.y : ky) + n2 * x + c * y;
        X[i * 2] = ox + (R[0] * a + R[2] * b + R[4]) * fx; X[i * 2 + 1] = oy + (R[1] * a + R[3] * b + R[5]) * k;
      }
      m.nr = nr; raus(m, X, mode, 0);
    }
    function glied(s, m, q, mode, R, Tc) {
      const f = s.f, k = s.k, fx = s.face * k, ox = s.x - s.face * (f.W / 2) * k, oy = s.y - 100 * k, X = m.X || (m.X = new Float32Array(m.pts.length * 2)), g = m.arm, rad = Math.PI / 180, T = mul(R, Tc), [d0, d1, d2, d3] = m.d, [kx, ky] = q.K, k1 = q.k1 - 1, k2 = q.k2 - 1;
      if (m.nr !== nr) for (let i = 0, j = 0; i < m.pts.length; i++, j += 6) {
        const w = g[j], px = g[j + 1] + mix(d0 * g[j + 3] * k1, d2 * g[j + 4] * k2, w), py = g[j + 2] + mix(d1 * g[j + 3] * k1, d3 * g[j + 4] * k2, w), an = mix(q.t, q.s, w) * rad, sch = g[j + 5]; let c = Math.cos(an), n = Math.sin(an), a = kx + c * px - n * py, b = ky + n * px + c * py;
        if (sch < 1) { const S = q.S, h = -q.t * (1 - sch) * rad; c = Math.cos(h); n = Math.sin(h); const x = a - S[0], y = b - S[1]; a = S[0] + c * x - n * y; b = S[1] + n * x + c * y; } // die Schulterplatte dreht sich nicht ganz mit
        X[i * 2] = ox + (T[0] * a + T[2] * b + T[4]) * fx; X[i * 2 + 1] = oy + (T[1] * a + T[3] * b + T[5]) * k;
      }
      m.nr = nr; raus(m, X, mode, 0);
    }
    function raus(m, X, mode, pt) {
      const cnt = m.tri.length; if (cnt * N > data.length) data = new Float32Array(cnt * N * 2);
      let d = 0;
      for (let i = 0; i < cnt; i++) { const j = m.tri[i]; data[d++] = X[j * 2]; data[d++] = X[j * 2 + 1]; data[d++] = m.uv[j][0]; data[d++] = m.uv[j][1]; data[d++] = m.pts[j][0]; data[d++] = m.pts[j][1]; }
      gl.uniform1f(U.mode, mode); gl.uniform1f(U.pt, pt); send(cnt, gl.TRIANGLES);
    }
    const send = (cnt, kind) => { gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, cnt * N), gl.DYNAMIC_DRAW); gl.drawArrays(kind, 0, cnt); };

    // Farbige Spur hinter der Klinge: Haltung der letzten Augenblicke noch einmal ausrechnen
    const tmp = P.zero(), TM = [];
    function trail(s) {
      const c = s.clip, r = s.f.rig; if (!c || !c.cut || !r || !r.t || r.k === 'haende') return;
      const k = s.ct / (s.cd / 1000), [a, b] = c.cut, fade = 0.09; if (k < a || k > b + fade) return;
      const len = c.thrust ? 0.05 : 0.085, k1 = Math.min(k, b), k0 = Math.max(a, k1 - len), S = 30, al = (k > b ? 1 - (k - b) / fade : 1) * (s.opt.trail || 0.6), q = r.t, h = r.A[2], w0 = c.thrust ? 0.75 : 0.5; let d = 0;
      for (let i = 0; i <= S; i++) {
        const v = mix(k0, k1, i / S); posed(s, s.ct - v * (s.cd / 1000), tmp); P.solve(r, tmp, TM); const T = mul(root(s, tmp), TM[B.wp]);
        const wi = mix(0.94, w0, i / S), e = toPx(s, app(T, mix(h[0], q[0], wi), mix(h[1], q[1], wi))), g = toPx(s, app(T, mix(h[0], q[0], 1.04), mix(h[1], q[1], 1.04)));
        data.set([e[0], e[1], 0, 0, i / S, 0, g[0], g[1], 0, 0, i / S, 1], d); d += 12;
      }
      gl.uniform1f(U.mode, 5); gl.uniform1f(U.al, al); gl.uniform4fv(U.tint, [...(s.opt.color || [1, 0.9, 0.6]), 0]); send((S + 1) * 2, gl.TRIANGLE_STRIP);
    }

    function figureDraw(s, R, M, al, tint, glow) {
      const f = s.f, r = f.rig; nr++; gl.bindTexture(gl.TEXTURE_2D, f.tex);
      if (f.lines) { ['a0', 'a1', 'a2', 'b0', 'b1', 'b2', 'w0', 'w1'].forEach((n2, i) => gl.uniform2fv(U[n2], f.lines[i])); gl.uniform1f(U.two, r.k === 'koloss' ? 2 : r.two && !r.nurhand ? 1 : 0); gl.uniform1f(U.sr, r.k === 'stich' && !r.two ? 1.9 : 0); } // Lanze läuft dicht am Arm entlang: nur der Schaft selbst gehört zur Waffe
      const k = s.clip ? s.ct / (s.cd / 1000) : 0, fr = s.clip && s.clip.front, behind = r && r.back && (f.glied ? !s.dead && Math.abs(P.near(s.pose.wa, 0)) < 38 && Math.abs(P.near(s.pose.ha, 0)) < 45 : r.immerback || !fr || k < fr[0] || k > fr[1]), gone = s.pose.hide > 0.5;
      const pass = (mode) => {
        const g = mode === 6; gl.uniform1f(U.al, al * (g ? glow[3] : 1)); // auch der Leuchtrand ist in Arm und Waffe geteilt
        const arms = () => { if (f.glied) { for (const m of f.glied) glied(s, m, M[m.wer], mode, R, M[B.chest]); return; } if (!f.weapon && !f.armB || g && behind) return; if (f.armB) skin(s, f.armB, mode, 2, R, M, {}); if (!gone && f.weapon) skin(s, f.weapon, mode, f.armA ? 3 : 0, R, M, { rigid: M[B.wp] }); if (f.armA) skin(s, f.armA, mode, 1, R, M, {}); };
        const waffe = () => { if (f.glied && !gone && !(g && behind)) skin(s, f.weapon, mode, 0, R, M, { rigid: M[B.wp] }); };
        const hint = f.glied && r.hinten; if (behind || hint) { waffe(); if (!f.glied || hint) arms(); }
        skin(s, f.body, mode, 0, R, M, {});
        if (f.legs) { // hinteres Bein im Schatten, vorderes Bein, dann Rock und Gürtel darüber
          if (!g && !tint[3]) gl.uniform4fv(U.tint, [0.02, 0.02, 0.07, 0.24]); bein(s, f.legs[1], M.F[1], mode, R); if (!g && !tint[3]) gl.uniform4fv(U.tint, tint);
          bein(s, f.legs[0], M.F[0], mode, R); if (f.front && !g) skin(s, f.front, mode, 0, R, M, {});
        }
        if (f.shield) skin(s, f.shield, mode, 0, R, M, { rigid: M[B.sh] });
        if (!hint) { if (!behind || f.glied) arms(); if (!behind) waffe(); }
      };
      if (glow) { gl.uniform4fv(U.tint, [glow[0], glow[1], glow[2], 0]); gl.uniform2f(U.rad, (glow[4] / s.k) * f.u / f.tw, (glow[4] / s.k) * f.u / f.th); pass(6); }
      gl.uniform4fv(U.tint, tint); pass(0);
      if (f.glied && !s.dead && f.kopf) { // schwingt der Arm über die Schulter, geht er am Kopf vorbei: das Gesicht bleibt immer frei
        const h = (((r.a0 + s.pose.ha) % 360) + 360) % 360, st = r.kopfvorn ? 1 : clamp(Math.min((h - 236) / 10, (354 - h) / 8), 0, 1);
        if (st > 0.02) { gl.uniform4fv(U.kp, f.kopf); gl.uniform1f(U.al, al * st); skin(s, f.body, 0, 0, R, M, {}); gl.uniform4f(U.kp, 0, 0, 0, 0); }
      }
    }

    function shadow(s) {
      const p = s.pose, g = s.ground || 0, q = beine(s), up = q ? p.mz : p.my, weit = q ? Math.abs(p.rx - p.lx) * 0.36 : 0, lieg = q ? Math.max(0, Math.sin(-p.rr * Math.PI / 180)) : 0, // liegt er, wandert der Schatten unter den Körper
        w = (Math.max(14, (s.f.foot[1] - s.f.foot[0]) * 0.72 + 10) + weit) * s.k * (1 + up * 0.004) * (s.dead ? 1.3 : 1) * (1 + 0.5 * lieg), h = Math.min(w * 0.2, 9 * s.k), x = s.x + s.dir * (p.mx - lieg * 40 + (q ? (p.lx + p.rx) * 0.5 : 0) + (s.f.rig ? s.face * s.dir * ((s.f.foot[0] + s.f.foot[1]) / 2 - s.f.W / 2) : 0)) * s.k, y = s.y - 1.5 * s.k + g * s.k;
      const c = s.shadow || [0, 0, 0, 0]; data.set([x - w, y - h, 0, 0, -1, -1, x + w, y - h, 0, 0, 1, -1, x - w, y + h, 0, 0, -1, 1, x + w, y + h, 0, 0, 1, 1]);
      gl.uniform1f(U.mode, 4); gl.uniform1f(U.al, 0.6 * s.alpha * clamp(1 + up * 0.006, 0.3, 1)); gl.uniform4fv(U.tint, [c[0], c[1], c[2], s.dead ? 0 : c[3] * (0.75 + 0.25 * Math.sin(s.t * 3.6 + s.ph))]); send(4, gl.TRIANGLE_STRIP);
    }

    function step(dt) {
      for (const s of list.values()) {
        const hold = s.stop > 0; if (hold) s.stop -= dt; const e = hold ? 0 : dt;
        s.t += dt; s.uhr += e; if (s.walk) { s.walk.t += dt; if (s.walk.t > s.walk.d / 1000) s.walk = null; }
        if (s.clip) { s.ct += e; if (s.ct * 1000 >= s.cd && !s.clip.stay) { s.clip = null; s.from = null; } }
        for (const o of s.over) o.t += e; s.over = s.over.filter((o) => o.t * 1000 < o.d);
        const x0 = s.pose.mx; posed(s, 0, s.pose);
        const v = dt > 0 ? clamp((s.pose.mx - x0) / dt, -900, 900) : 0; s.lag += (clamp(v * 0.022, -11, 11) - s.lag) * Math.min(1, dt * 11);
        s.flash = Math.max(-1, s.flash - dt * 7); if (s.dead) s.alpha = mix(1, 0.5, sm(0.7, 1.4, s.ct));
        const dy = s.opt && s.opt.dy, dx = s.opt && s.opt.dx; s.ground = beine(s) ? s.pose.my : s.clip && dx ? dy * clamp(s.pose.mx / dx, 0, 1) : 0;
        // Lebensleiste und Schutzblase laufen mit
        const X = Math.round(s.dir * s.pose.mx * s.k), Y = Math.round((s.pose.my + s.pose.mz) * s.k), tr = X || Y ? `translate(${X}px,${Y}px)` : ''; if (tr !== s.tr) { s.tr = tr; s.mv.style.transform = tr; }
      }
    }
    function paint() {
      gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform2f(U.res, W, H);
      // Zeichenreihenfolge nach Tiefe; wer zuschlägt, kommt nach vorn. Ein Boss steht sonst hinter allen, damit er niemanden verdeckt
      const deep = (s) => s.y + (s.ground || 0) * s.k + (s.clip && s.opt.dx ? 3 : s.boss ? -H * 0.25 : 0);
      const o = [...list.values()].sort((a, b) => (a.dead !== b.dead ? (a.dead ? -1 : 1) : deep(a) - deep(b)));
      for (const s of o) shadow(s);
      for (const s of o) {
        const r = s.f.rig; s.R = root(s, s.pose); if (r) P.solve(r, s.pose, s.M);
        // Nachbilder beim Vorstürmen
        if (s.clip && s.opt.ghost && Math.abs(s.lag) > 3) for (const [b, a] of [[0.1, 0.16], [0.055, 0.28]]) { const keep = s.pose; s.pose = posed(s, b, Object.assign({}, tmp)); if (r) P.solve(r, s.pose, TM); figureDraw(s, root(s, s.pose), TM, a, [...s.opt.ghost, 0.75], null); s.pose = keep; }
        figureDraw(s, s.R, s.M, s.alpha, s.flash > 0 ? [...s.fc, s.fa * Math.min(1, s.flash * 1.25)] : s.dead ? [0.05, 0.05, 0.1, 0.35 * sm(0.4, 1, s.ct)] : [0, 0, 0, 0], s.glow && !s.dead ? s.glow : null);
        trail(s);
      }
    }
    let slow = 0, seen = 0;
    function frame(t) {
      if (cur !== api) return;
      if (!arena.isConnected) { api.stop(); return; }
      if (api.lazy && t - last < api.lazy) { raf = requestAnimationFrame(frame); return; } // verdeckt (Auftritt, Ergebnis): seltener zeichnen
      // Stockt es über 40 Bilder hinweg (unter 30 pro Sekunde), die Auflösung der Kampf-Ebenen senken und dabei bleiben
      if (last && !api.lazy && t - last < 400) { slow += t - last; if (++seen > 40) { if (slow / seen > 34 && (FR.fein || 1) > 0.5) { FR.fein = (FR.fein || 1) - 0.25; measure(); } slow = seen = 0; } }
      const dt = Math.min(0.06, (t - (last || t)) / 1000); last = t;
      if (rateT > 0) { rateT -= dt; if (rateT <= 0) rate = 1; }
      if (gl) { step(dt * rate); paint(); }
      raf = requestAnimationFrame(frame);
    }
    api.stop = () => { cancelAnimationFrame(raf); if (ro) ro.disconnect(); if (cur === api) cur = null; cv.remove(); };
    api.lost = () => { for (const s of list.values()) { s.el.classList.remove('gl'); s.mv.style.transform = ''; } list.clear(); };
    // Für Tests: Zeit von Hand weiterdrehen
    api.debug = { step: (ms) => { for (let i = 0; i < ms; i += 8) step(0.008); paint(); }, hold: () => cancelAnimationFrame(raf), get: (k) => list.get(k), cv };
    cur = api; measure(); if (ro) ro.observe(arena); raf = requestAnimationFrame(frame);
    return api;
  };
  FR.puppenLaden = (id, src, rig, flip) => (init() ? figure(id, src, rig, flip) : Promise.reject(new Error('kein WebGL')));
}
