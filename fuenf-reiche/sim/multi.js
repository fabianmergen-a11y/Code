// Mehrfach-Auswertung: jedes Profil mit mehreren Zufallsstartwerten, Median der Stunden bis Kampagnenstufe
// Aufruf: node sim/multi.js [Anzahl Durchläufe]   (BAL='{"…":…}' überschreibt Balance-Werte)
const { execFile } = require('child_process');
const path = require('path');
const N = +process.argv[2] || 7;
const PROFILES = ['free', 'klein', 'mittel', 'gross'];
const STAGES = [20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150];
const runOne = (profile, seed) => new Promise((res) => execFile(process.execPath, [path.join(__dirname, 'balance.js')], { env: { ...process.env, PROFILE: profile, SEED: String(seed) }, maxBuffer: 1e7 }, (e, out) => res(e ? null : JSON.parse(out.trim().split('\n').pop()))));
const median = (a) => { const v = a.slice().sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : undefined; };
const fmtH = (h) => (h === undefined ? '-' : h < 1 ? Math.round(h * 60) + ' min' : h < 48 ? h.toFixed(1) + ' h' : (h / 24).toFixed(1) + ' T');
(async () => {
  const jobs = [];
  for (const p of PROFILES) for (let s = 1; s <= N; s++) jobs.push(runOne(p, s * 1013).then((r) => ({ p, r })));
  const all = await Promise.all(jobs);
  const rows = STAGES.map((n) => {
    const row = { stufe: n };
    for (const p of PROFILES) {
      const hs = all.filter((x) => x.p === p && x.r).map((x) => x.r.stageAt[n]);
      // nicht erreicht zählt als „über 90 Tage“, Median nur, wenn mehr als die Hälfte es schafft
      const reached = hs.filter((h) => h !== undefined);
      row[p] = reached.length > hs.length / 2 ? fmtH(median(hs.map((h) => (h === undefined ? 1e9 : h)))) : '-';
    }
    const f = median(all.filter((x) => x.p === 'free' && x.r).map((x) => x.r.stageAt[n] ?? 1e9));
    const m = median(all.filter((x) => x.p === 'mittel' && x.r).map((x) => x.r.stageAt[n] ?? 1e9));
    row['gratis/mittel'] = f < 1e9 && m < 1e9 && m > 0 ? (f / m).toFixed(1) + '×' : '-';
    return row;
  });
  console.log(`Median aus ${N} Durchläufen je Profil (Stunden bzw. Tage bis Kampagnenstufe geschafft)`);
  console.table(rows);
  const spent = {};
  for (const p of PROFILES) spent[p] = median(all.filter((x) => x.p === p && x.r).map((x) => x.r.spent || 0));
  console.log('Reddit-Gold in 90 Tagen (Median):', spent);
})();
