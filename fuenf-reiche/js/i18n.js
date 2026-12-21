// Fünf Reiche: Sprachumschalter (Deutsch / Englisch).
// Das Spiel schreibt seine Texte auf Deutsch. Ist Englisch gewählt, übersetzt diese Schicht jeden
// Text im Fenster, sobald er erscheint: erst als ganzer Satz, dann als Vorlage, in der Zahlen und
// Eigennamen (Reiche, Tiere, Seltenheiten …) Platzhalter sind. Wörterbuch: js/lang_en.js.
(function (root) {
  const FR = root.FR;
  const KEY = 'fuenfReiche.lang';
  let stored = null;
  try { stored = localStorage.getItem(KEY); } catch (e) { /* ohne Speicher Deutsch */ }
  FR.lang = stored === 'en' ? 'en' : 'de';
  FR.setLang = function (l) {
    try { localStorage.setItem(KEY, l); } catch (e) { /* egal */ }
    location.reload();
  };

  const D = FR.LANG_EN || {}, T = FR.TERMS_EN || {};
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const terms = Object.keys(T).sort((a, b) => b.length - a.length).map(esc).join('|');
  // Zahl (deutsch geschrieben) oder Eigenname, Eigennamen nur als ganze Wörter
  const TOK = new RegExp((terms ? `(?<![\\p{L}])(?:${terms})(?![\\p{L}])|` : '') + '\\d+(?:[.,]\\d+)*(?:k| Mio| Mrd| Bio)?(?![\\p{L}])|\\d+(?:[.,]\\d+)*', 'gu');
  const isNum = (x) => /^\d/.test(x);
  // 1.234,5 -> 1,234.5
  const num = (x) => x.replace(/[.,]/g, (c) => (c === '.' ? ',' : '.')).replace(/ Mio$/, 'M').replace(/ Mrd$/, 'B').replace(/ Bio$/, 'T');
  const conv = (x) => (isNum(x) ? num(x) : T[x] != null ? T[x] : x);
  FR.I18N_MISS = new Map();

  function core(s) {
    if (D[s] != null) return D[s];
    const vals = [];
    const key = s.replace(TOK, (x) => { vals.push(x); return '{' + (vals.length - 1) + '}'; });
    if (!vals.length) { miss(s, s); return null; }
    if (D[key] != null) return D[key].replace(/\{(\d+)\}/g, (_, i) => conv(vals[+i]));
    // nur Zahlen und Eigennamen, Satzzeichen und Zeichen wie + × / %
    if (!/[\p{L}]/u.test(key.replace(/\{\d+\}/g, ''))) return key.replace(/\{(\d+)\}/g, (_, i) => conv(vals[+i]));
    miss(key, s);
    return null;
  }
  function miss(key, s) { if (/\p{L}/u.test(key.replace(/\{\d+\}/g, '')) && !FR.I18N_MISS.has(key)) FR.I18N_MISS.set(key, s); }
  // ganzer Text mit Leerraum an den Rändern
  FR.tr = function (s) {
    if (FR.lang !== 'en' || !s) return s;
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
    if (!m[2]) return s;
    let out = core(m[2]);
    if (out == null && /\n/.test(m[2])) out = m[2].split(/\n/).map((l) => FR.tr(l)).join('\n');
    return out == null ? s : m[1] + out + m[3];
  };
  if (FR.lang !== 'en') return;

  document.documentElement.lang = 'en';
  const done = new WeakMap();
  const ATTRS = ['aria-label', 'title', 'placeholder'];
  const SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1 };
  function text(n) {
    const v = n.data;
    if (done.get(n) === v) return;
    const p = n.parentNode;
    if (p && (SKIP[p.nodeName] || (p.closest && p.closest('[data-notr]')))) return;
    const o = FR.tr(v);
    done.set(n, o);
    if (o !== v) n.data = o;
  }
  const doneA = new WeakMap();
  function attr(el, a) {
    const v = el.getAttribute(a);
    if (!v) return;
    const m = doneA.get(el) || {};
    if (m[a] === v) return;
    const o = FR.tr(v);
    m[a] = o; doneA.set(el, m);
    if (o !== v) el.setAttribute(a, o);
  }
  function attrs(el) { for (const a of ATTRS) attr(el, a); }
  function walk(node) {
    if (node.nodeType === 3) return text(node);
    if (node.nodeType !== 1 || SKIP[node.nodeName]) return;
    attrs(node);
    const w = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) text(n); else attrs(n); }
  }
  const obs = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') text(m.target);
      else if (m.type === 'attributes') attr(m.target, m.attributeName);
      else m.addedNodes.forEach(walk);
    }
  });
  const start = () => {
    document.title = FR.tr(document.title);
    walk(document.body);
    obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})(typeof window !== 'undefined' ? window : globalThis);
