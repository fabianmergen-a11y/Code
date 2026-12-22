// Sicherheit und Datenschutz: keine fremden Server, eingegebener Text bleibt Text
const BAD = '<img src=x onerror="window.HACK=1">';

exports['Datenschutz: das Spiel ruft keinen fremden Server auf'] = async ({ open, ok }) => {
  const g = await open(), out = new Set(); g.p.on('request', (r) => { const u = r.url(); if (!u.startsWith(new URL(g.url).origin) && !/^(data|blob):/.test(u)) out.add(u); });
  await g.start((S) => { S.stage = 60; }); await g.fight(); await g.tap('#bclose'); await g.tab('truhen');
  ok(!out.size, 'fremde Aufrufe: ' + [...out].slice(0, 3).join(' '));
  ok(await g.p.evaluate(async () => { await document.fonts.ready; return ['Cinzel', 'Nunito'].every((f) => [...document.fonts].some((x) => x.family.replace(/"/g, '') === f && x.status === 'loaded')); }), 'eigene Schriften geladen');
};

exports['Sicherheit: Schadcode in Name, Motto und Chat wird nur als Text gezeigt'] = async ({ open, ok }) => {
  const g = await open(); await g.start((S) => { S.stage = 300; S.kronen = 1e6; });
  await g.tab('gemeinschaft', 'buendnis');
  const put = (sel, v) => g.p.$eval(sel, (e, v) => { e.removeAttribute('maxlength'); e.value = v; }, v);
  await put('#afname', '<img src=x>'); await put('#aftag', 'TB'); await put('#afmotto', BAD); await g.tap('[data-act=found]'); await g.p.waitForSelector('#chatin');
  await put('#chatin', BAD); await g.tap('[data-act=chat]'); await g.wait(400);
  ok(await g.p.evaluate((b) => document.querySelector('.chat').textContent.includes(b), BAD), 'Chat zeigt den Text');
  ok(!(await g.p.evaluate(() => window.HACK || document.querySelector('.chat img, .alli h3 img, .alli p img'))), 'nichts wird ausgeführt');
};
