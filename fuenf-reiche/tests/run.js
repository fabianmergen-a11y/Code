// Alle Tests: node tests/run.js [Namensteil | 1/2 | 2/2]
// Startet einen kleinen Webserver und einen Browser und lässt die Tests nebeneinander laufen.
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const PARALLEL = 4;

(async () => {
  const only = process.argv[2];
  const srv = http.createServer((q, r) => {
    const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise((z) => srv.listen(0, z));
  const url = `http://localhost:${srv.address().port}/index.html`;
  const tests = fs.readdirSync(__dirname).filter((f) => f.endsWith('.test.js')).flatMap((f) => Object.entries(require(path.join(__dirname, f))).map(([n, fn]) => ({ name: f.replace('.test.js', '') + ': ' + n, fn }))).filter((t, i) => { const m = /^(\d+)\/(\d+)$/.exec(only || ''); return m ? i % +m[2] === m[1] - 1 : !only || t.name.toLowerCase().includes(only.toLowerCase()); });
  const browser = await chromium.launch();
  let bad = 0, checks = 0;
  const one = async (t) => {
    const log = [], fails = [], t0 = Date.now(), pages = [];
    const ok = (c, m) => { checks++; if (!c) fails.push(m); return !!c; };
    const open = async (o) => { const g = await require('./lib').game(browser, url, o); pages.push(g); return g; };
    try { await t.fn({ open, ok, note: (x) => log.push(x) }); } catch (e) { fails.push('Abbruch: ' + e.message.split('\n').slice(0, 14).join(' ')); }
    for (const g of pages) { g.errs.forEach((e) => fails.push('Seitenfehler: ' + e)); await g.ctx.close(); }
    if (fails.length) bad++;
    console.log(`${fails.length ? '✗' : '✓'} ${t.name} (${((Date.now() - t0) / 1000).toFixed(1)} s)${log.length ? ' – ' + log.join(' · ') : ''}${fails.map((f) => '\n    ' + f).join('')}`);
  };
  const queue = tests.slice();
  await Promise.all(Array.from({ length: PARALLEL }, async () => { while (queue.length) await one(queue.shift()); }));
  await browser.close(); srv.close();
  console.log(`\n${tests.length - bad} von ${tests.length} Tests bestanden, ${checks} Prüfungen.`);
  process.exit(bad ? 1 : 0);
})();
