// Fünf Reiche – gezeichnete Figuren und Symbole (SVG)
(function (G) {
  const FR = (G.FR = G.FR || {});
  let uid = 0;

  // Kleidung je Nation: Rüstung/Stoff, Schatten, Akzent
  const OUTFIT = {
    eisen: { main: '#b8c4d0', shade: '#6d7c8c', acc: '#2f5fa8', trim: '#e9eef3' },
    glut:  { main: '#d9632b', shade: '#8f3415', acc: '#f2c14e', trim: '#f6e3c2' },
    nebel: { main: '#3f8a5c', shade: '#1f4d33', acc: '#8a5a32', trim: '#a9d98a' },
    frost: { main: '#dfe8ee', shade: '#8ea4b3', acc: '#2d6f9a', trim: '#ffffff' },
    sturm: { main: '#27427c', shade: '#111f40', acc: '#c8312f', trim: '#e8c66a' },
  };

  function headgear(n, o, skin) {
    switch (n) {
      case 'eisen': // Topfhelm mit Sehschlitz und Federbusch
        return `<path d="M36 30 Q50 14 64 30 L64 44 Q50 48 36 44 Z" fill="${o.main}"/>
          <path d="M50 18 Q64 22 64 30 L64 44 Q57 46 50 47 Z" fill="${o.shade}" opacity=".55"/>
          <rect x="38" y="33" width="24" height="3.5" rx="1.5" fill="#1d2630"/>
          <path d="M50 18 Q47 6 56 4 Q52 10 54 18 Z" fill="${o.acc}"/>
          <path d="M37 31 Q42 22 49 19" stroke="${o.trim}" stroke-width="2" fill="none" opacity=".8"/>`;
      case 'glut': // Turban mit Edelstein
        return `<circle cx="50" cy="36" r="11" fill="${skin}"/>
          <path d="M37 33 Q38 18 50 18 Q63 18 63 33 Q50 28 37 33 Z" fill="${o.trim}"/>
          <path d="M50 18 Q63 18 63 33 Q57 30 50 29 Z" fill="#d8c29c"/>
          <path d="M38 30 Q50 22 62 30" stroke="#c9ad80" stroke-width="2" fill="none"/>
          <circle cx="50" cy="26" r="3" fill="${o.acc}"/><circle cx="49" cy="25" r="1" fill="#fff"/>
          <circle cx="46" cy="37" r="1.4" fill="#2a1a10"/><circle cx="54" cy="37" r="1.4" fill="#2a1a10"/>`;
      case 'nebel': // Blätterkapuze
        return `<path d="M33 44 Q31 20 50 15 Q69 20 67 44 Q60 36 50 36 Q40 36 33 44 Z" fill="${o.main}"/>
          <path d="M50 15 Q69 20 67 44 Q62 38 56 36 Z" fill="${o.shade}" opacity=".6"/>
          <ellipse cx="50" cy="38" rx="9.5" ry="9" fill="${skin}"/>
          <path d="M41 33 Q50 28 59 33" stroke="${o.shade}" stroke-width="3" fill="none"/>
          <circle cx="46" cy="39" r="1.4" fill="#1a2a1a"/><circle cx="54" cy="39" r="1.4" fill="#1a2a1a"/>
          <path d="M57 16 Q64 8 70 12 Q64 15 60 19 Z" fill="${o.trim}"/>`;
      case 'frost': // Hörnerhelm
        return `<circle cx="50" cy="38" r="11" fill="${skin}"/>
          <path d="M38 34 Q38 20 50 20 Q62 20 62 34 Z" fill="#9fb0bd"/>
          <path d="M50 20 Q62 20 62 34 L56 34 Z" fill="#6f8290"/>
          <path d="M39 29 Q28 26 26 14 Q33 22 40 24 Z" fill="${o.trim}"/>
          <path d="M61 29 Q72 26 74 14 Q67 22 60 24 Z" fill="#d6dde3"/>
          <rect x="38" y="32" width="24" height="3" fill="#5d6f7c"/>
          <circle cx="46" cy="39" r="1.4" fill="#1b2630"/><circle cx="54" cy="39" r="1.4" fill="#1b2630"/>
          <path d="M42 44 Q50 52 58 44 Q56 50 50 51 Q44 50 42 44 Z" fill="#c98b4e"/>`;
      case 'sturm': // Dreispitz
        return `<circle cx="50" cy="38" r="11" fill="${skin}"/>
          <path d="M30 30 Q50 14 70 30 Q60 26 50 27 Q40 26 30 30 Z" fill="#1a1a22"/>
          <path d="M38 28 Q50 10 62 28 Z" fill="#23232d"/>
          <path d="M32 29 Q50 22 68 29" stroke="${o.trim}" stroke-width="1.6" fill="none"/>
          <circle cx="46" cy="39" r="1.4" fill="#1a1a22"/><path d="M52 37 h5 v3 h-5 Z" fill="#1a1a22"/>`;
    }
    return '';
  }

  function weapon(role, n, o) {
    switch (role) {
      case 'tank':
        return `<path d="M18 52 Q18 46 31 45 Q44 46 44 52 L44 66 Q44 78 31 84 Q18 78 18 66 Z" fill="${o.acc}" stroke="${o.trim}" stroke-width="2.2"/>
          <path d="M31 45 Q44 46 44 52 L44 66 Q44 78 31 84 Z" fill="#000" opacity=".18"/>
          <path d="M31 52 v24 M23 62 h16" stroke="${o.trim}" stroke-width="2.6"/>`;
      case 'krieger':
        return `<path d="M72 18 L76 20 L66 64 L62 63 Z" fill="#dfe6ec"/><path d="M74 19 L76 20 L66 64 L64 63.5 Z" fill="#8d9aa6"/>
          <rect x="57" y="62" width="15" height="4" rx="2" fill="${o.acc}"/><rect x="62" y="66" width="4" height="9" rx="1.5" fill="#5a3a22"/>`;
      case 'schuetze':
        return n === 'sturm'
          ? `<rect x="58" y="40" width="30" height="5" rx="2" transform="rotate(-25 58 42)" fill="#4b3524"/><rect x="70" y="30" width="20" height="3" transform="rotate(-25 70 31)" fill="#9aa4ad"/>`
          : `<path d="M74 24 Q90 50 74 78" stroke="#6b4423" stroke-width="3.5" fill="none"/><path d="M74 24 L74 78" stroke="#eee" stroke-width="1"/>
             <path d="M60 51 L84 51" stroke="#8a6a44" stroke-width="2"/><path d="M84 51 l-5 -3 v6 Z" fill="#cfd6dc"/>`;
      case 'magier':
        return `<rect x="70" y="30" width="4" height="54" rx="2" fill="#5a3a22"/>
          <circle cx="72" cy="26" r="7.5" fill="${n === 'frost' ? '#9fe3ff' : n === 'nebel' ? '#b7f59a' : n === 'sturm' ? '#9fc0ff' : '#ffb347'}"/>
          <circle cx="70" cy="24" r="2.6" fill="#fff" opacity=".85"/>`;
      case 'heiler':
        return `<rect x="70" y="32" width="4" height="52" rx="2" fill="#e8d6a8"/>
          <path d="M72 18 Q80 26 72 34 Q64 26 72 18 Z" fill="#7ee08a"/><path d="M72 22 v8 M68 26 h8" stroke="#fff" stroke-width="2"/>`;
    }
    return '';
  }

  // Heldenfigur. opts: {size, enemy, mono}
  FR.heroSvg = function (heroId, opts = {}) {
    const h = FR.HERO[heroId];
    if (!h) return FR.bossSvg(opts);
    const o = OUTFIT[h.nation], nat = FR.NATIONS[h.nation], id = 'g' + uid++;
    const elite = h.tier === 'E';
    const skin = h.skin;
    const bg = opts.enemy ? ['#5a1d24', '#2a0c10'] : [nat.color, nat.dark];
    const body = h.nation === 'frost'
      ? `<path d="M30 92 Q30 56 50 52 Q70 56 70 92 Z" fill="${o.shade}"/><path d="M28 60 Q50 48 72 60 Q66 66 50 64 Q34 66 28 60 Z" fill="${o.main}"/>`
      : `<path d="M30 92 Q30 56 50 52 Q70 56 70 92 Z" fill="${o.main}"/>`;
    return `<svg viewBox="0 0 100 100" class="sprite${opts.mono ? ' mono' : ''}" aria-hidden="true">
      <defs><radialGradient id="${id}" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="${bg[0]}"/><stop offset="1" stop-color="${bg[1]}"/></radialGradient></defs>
      <rect width="100" height="100" fill="url(#${id})"/>
      ${elite ? '<circle cx="50" cy="46" r="40" fill="none" stroke="#ffd23f" stroke-width="3" opacity=".7"/><circle cx="50" cy="46" r="34" fill="#fff3b0" opacity=".18"/>' : ''}
      <ellipse cx="50" cy="94" rx="30" ry="6" fill="#000" opacity=".3"/>
      ${body}
      <path d="M50 52 Q70 56 70 92 L56 92 Q58 66 50 52 Z" fill="#000" opacity=".22"/>
      <path d="M42 54 L50 66 L58 54" fill="none" stroke="${o.acc}" stroke-width="3"/>
      <rect x="31" y="74" width="38" height="5" fill="${o.acc}" opacity=".9"/>
      ${headgear(h.nation, o, skin)}
      ${weapon(h.role, h.nation, o)}
      ${elite ? '<path d="M38 16 L41 6 L46 12 L50 3 L54 12 L59 6 L62 16 Z" fill="#ffd23f" stroke="#a87b00" stroke-width="1"/><circle cx="50" cy="10" r="1.8" fill="#e8453c"/>' : ''}
    </svg>`;
  };

  FR.bossSvg = function (opts = {}) {
    const nation = opts.nation || 'glut';
    const c = FR.NATIONS[nation], id = 'b' + uid++;
    return `<svg viewBox="0 0 200 160" class="boss-art" aria-hidden="true">
      <defs><radialGradient id="${id}" cx="50%" cy="40%" r="70%"><stop offset="0" stop-color="${c.color}"/><stop offset="1" stop-color="${c.dark}"/></radialGradient></defs>
      <ellipse cx="100" cy="150" rx="80" ry="9" fill="#000" opacity=".35"/>
      <path d="M40 150 Q20 90 60 60 Q100 30 140 60 Q180 90 160 150 Z" fill="url(#${id})"/>
      <path d="M100 38 Q140 50 150 90 Q160 130 160 150 L120 150 Q130 90 100 38 Z" fill="#000" opacity=".2"/>
      <path d="M62 62 Q40 30 52 8 Q60 36 78 52 Z" fill="#f2ead8"/><path d="M138 62 Q160 30 148 8 Q140 36 122 52 Z" fill="#d9cfb8"/>
      <path d="M70 84 Q82 74 94 86 Q82 92 70 84 Z" fill="#ffe14d"/><path d="M106 86 Q118 74 130 84 Q118 92 106 86 Z" fill="#ffe14d"/>
      <circle cx="83" cy="84" r="3" fill="#200"/><circle cx="117" cy="84" r="3" fill="#200"/>
      <path d="M70 112 Q100 132 130 112 Q118 124 100 125 Q82 124 70 112 Z" fill="#2a0a0a"/>
      <path d="M78 114 l5 8 l4 -7 l5 8 l4 -8 l5 8 l4 -8 l5 8 l4 -7" fill="none" stroke="#fff" stroke-width="2.2"/>
      <path d="M58 70 Q80 58 98 66" stroke="#fff" stroke-width="3" fill="none" opacity=".25"/>
    </svg>`;
  };

  // Gebäude der Festung
  FR.buildingSvg = function (b) {
    const roof = { mine: '#8a5a32', kaserne: '#9b2f2f', schmiede: '#4a4f58', schatz: '#c99a1d' }[b];
    const extra = {
      mine: '<path d="M30 70 L50 46 L70 70 Z" fill="#3b2a1e"/><rect x="44" y="58" width="12" height="12" fill="#120c08"/><circle cx="72" cy="74" r="5" fill="#ffd23f"/><circle cx="80" cy="76" r="4" fill="#f2c14e"/>',
      kaserne: '<rect x="44" y="18" width="2" height="18" fill="#5a3a22"/><path d="M46 18 L60 22 L46 26 Z" fill="#e8453c"/>',
      schmiede: '<rect x="66" y="26" width="8" height="18" fill="#3a3f47"/><circle cx="72" cy="22" r="4" fill="#ccc" opacity=".5"/><circle cx="76" cy="15" r="5" fill="#ccc" opacity=".35"/><rect x="40" y="62" width="20" height="5" rx="2" fill="#2a2d33"/>',
      schatz: '<rect x="38" y="60" width="24" height="14" rx="2" fill="#7a4b1d"/><rect x="38" y="60" width="24" height="5" fill="#a06628"/><rect x="48" y="63" width="4" height="5" fill="#ffd23f"/>',
    }[b];
    return `<svg viewBox="0 0 100 90" class="bld" aria-hidden="true">
      <ellipse cx="50" cy="84" rx="42" ry="5" fill="#000" opacity=".25"/>
      ${b === 'mine' ? '' : `<rect x="22" y="42" width="56" height="40" fill="#d8cbb0"/><rect x="50" y="42" width="28" height="40" fill="#000" opacity=".12"/>
      <path d="M16 44 L50 22 L84 44 Z" fill="${roof}"/><path d="M50 22 L84 44 L50 44 Z" fill="#000" opacity=".18"/>
      <rect x="44" y="62" width="12" height="20" rx="5" fill="#3b2a1e"/>`}
      ${b === 'mine' ? '<path d="M14 82 Q30 36 52 34 Q78 36 88 82 Z" fill="#7d6a58"/><path d="M52 34 Q78 36 88 82 L62 82 Z" fill="#000" opacity=".18"/>' : ''}
      ${extra}
    </svg>`;
  };

  // Truhe (Farbe nach garantierter Stufe)
  FR.chestSvg = function (color, shine) {
    return `<svg viewBox="0 0 100 84" class="chest-art" aria-hidden="true">
      <ellipse cx="50" cy="78" rx="38" ry="5" fill="#000" opacity=".3"/>
      ${shine ? `<circle cx="50" cy="40" r="38" fill="${color}" opacity=".22"/>` : ''}
      <rect x="16" y="38" width="68" height="38" rx="4" fill="#7a4b1d"/>
      <path d="M16 38 Q16 14 50 14 Q84 14 84 38 Z" fill="#9a5f25"/>
      <path d="M50 14 Q84 14 84 38 L84 76 L56 76 L56 38 Q56 20 50 14 Z" fill="#000" opacity=".16"/>
      <rect x="16" y="36" width="68" height="6" fill="${color}"/>
      <rect x="30" y="14" width="6" height="62" fill="${color}" opacity=".9"/><rect x="64" y="14" width="6" height="62" fill="${color}" opacity=".9"/>
      <rect x="44" y="40" width="12" height="14" rx="2" fill="${color}"/><circle cx="50" cy="46" r="2.2" fill="#2a1a08"/>
      <path d="M20 22 Q30 16 40 16" stroke="#fff" stroke-width="2" opacity=".35" fill="none"/>
    </svg>`;
  };

  // Kleine Symbole
  const I = {
    gold: '<circle cx="12" cy="12" r="9" fill="#f2c14e"/><circle cx="12" cy="12" r="6.3" fill="none" stroke="#b07d12" stroke-width="1.6"/><path d="M9 8 Q12 6 15 8" stroke="#fff6c8" stroke-width="1.6" fill="none"/>',
    krone: '<path d="M3 18 L5 7 L9.5 12 L12 4 L14.5 12 L19 7 L21 18 Z" fill="#ffd23f" stroke="#a87b00" stroke-width="1.2" stroke-linejoin="round"/><rect x="3" y="18" width="18" height="3" rx="1" fill="#e0a800"/><circle cx="12" cy="13" r="1.6" fill="#e8453c"/>',
    splitter: '<path d="M12 2 L19 10 L12 22 L5 10 Z" fill="#9b5de5"/><path d="M12 2 L19 10 L12 12 Z" fill="#c9a6ff"/>',
    kampf: '<path d="M4 20 L16 8 M14 4 L20 4 L20 10 M8 16 l-3 -3" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M20 20 L8 8 M4 4 L10 4 M4 4 L4 10 M16 16 l3 -3" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
    team: '<circle cx="8" cy="8" r="3.5" fill="currentColor"/><circle cx="16.5" cy="8" r="3.5" fill="currentColor"/><path d="M1.5 20 Q2 13 8 13 Q14 13 14.5 20 Z M10 20 Q10.5 13 16.5 13 Q22.5 13 22.5 20 Z" fill="currentColor"/>',
    festung: '<path d="M3 21 V9 H6 V11 H8.5 V9 H11 V5 H13 V9 H15.5 V11 H18 V9 H21 V21 Z" fill="currentColor"/><rect x="10" y="15" width="4" height="6" rx="2" fill="var(--nav)"/>',
    truhe: '<rect x="3" y="10" width="18" height="10" rx="1.5" fill="currentColor"/><path d="M3 10 Q3 4 12 4 Q21 4 21 10 Z" fill="currentColor" opacity=".75"/><rect x="10.5" y="9" width="3" height="5" fill="var(--nav)"/>',
    buendnis: '<path d="M6 3 V22" stroke="currentColor" stroke-width="2"/><path d="M7 4 H19 L16 8.5 L19 13 H7 Z" fill="currentColor"/>',
    arena: '<path d="M7 3 H17 V8 Q17 14 12 14 Q7 14 7 8 Z" fill="currentColor"/><path d="M7 5 H3 Q3 10 7 10 M17 5 H21 Q21 10 17 10" stroke="currentColor" stroke-width="1.8" fill="none"/><rect x="10.5" y="14" width="3" height="4" fill="currentColor"/><rect x="7" y="18" width="10" height="3" rx="1" fill="currentColor"/>',
    aufgaben: '<rect x="5" y="3" width="14" height="18" rx="2" fill="currentColor"/><path d="M8.5 9 l2 2 l4 -4 M8.5 15 h7" stroke="var(--nav)" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
    zahnrad: '<circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2 v3 M12 19 v3 M2 12 h3 M19 12 h3 M4.9 4.9 l2.1 2.1 M17 17 l2.1 2.1 M4.9 19.1 l2.1 -2.1 M17 7 l2.1 -2.1" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    stern: '<path d="M12 2.5 L14.8 8.6 L21.4 9.3 L16.4 13.7 L17.9 20.3 L12 16.9 L6.1 20.3 L7.6 13.7 L2.6 9.3 L9.2 8.6 Z" fill="currentColor"/>',
    uhr: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7 V12 L15.5 14" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>',
    schwert: '<path d="M18 3 L21 3 L21 6 L10 17 L7 14 Z" fill="currentColor"/><path d="M5 13 L11 19 M4 20 L7 17" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    herz: '<path d="M12 20 Q3 13 3 8.5 Q3 4 7.5 4 Q10.5 4 12 7 Q13.5 4 16.5 4 Q21 4 21 8.5 Q21 13 12 20 Z" fill="currentColor"/>',
    ton: '<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5q2.2 3.5 0 7M18.5 6q4 6 0 12" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
    stumm: '<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
    schloss: '<rect x="5" y="10.5" width="14" height="10.5" rx="2" fill="currentColor"/><path d="M8 10.5 V8 Q8 3.5 12 3.5 Q16 3.5 16 8 V10.5" stroke="currentColor" stroke-width="2.2" fill="none"/>',
    plus: '<path d="M12 5 V19 M5 12 H19" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
    schliessen: '<path d="M6 6 L18 18 M18 6 L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
  };
  I.hammer = '<path d="M4 7.5 9.5 2l3 3-1.6 1.6 1.4 1.4-1.4 1.4-1.4-1.4L7.9 9.6z" fill="#c9ced6"/><path d="M10.2 9.4 20.6 19.8a1.6 1.6 0 0 1-2.3 2.3L7.9 11.7z" fill="#b07a42"/>';
  I.ei = '<path d="M12 2.5c3.9 0 6.7 5.6 6.7 10.2 0 4.4-3 7.8-6.7 7.8s-6.7-3.4-6.7-7.8C5.3 8.1 8.1 2.5 12 2.5z" fill="#f3e2c0" stroke="#b08a52" stroke-width="1.2"/><circle cx="9.6" cy="10" r="1.2" fill="#c9a26a"/><circle cx="14" cy="14.4" r="1.5" fill="#c9a26a"/>';
  I.held = '<circle cx="12" cy="7.3" r="4.2" fill="currentColor"/><path d="M3.8 21.5Q4.3 13 12 13t8.2 8.5Z" fill="currentColor"/><path d="M17.5 2.5l1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3z" fill="#ffd23f"/>';
  FR.icon = (name, cls) => `<svg viewBox="0 0 24 24" class="ic ${cls || ''}" aria-hidden="true">${I[name] || ''}</svg>`;

  // Gemalte Truhen und Gebäude (mit gezeichneter Ersatzgrafik, falls ein Bild fehlt)
  FR.chestImg = (cid, color, cls) => `<img class="chest-art${cls ? ' ' + cls : ''}" src="art/chests/${(FR.CHESTS && FR.CHESTS[cid] && FR.CHESTS[cid].art) || cid}.webp" alt="" onerror="this.outerHTML=FR.chestSvg('${color || '#c08a4a'}')">`;
  FR.buildingImg = (b) => `<img class="bld" src="art/buildings/${b}.webp" alt="" onerror="this.outerHTML=FR.buildingSvg('${b}')">`;

  // Gemalte Splash-Art (art/heroes/<id>.webp) über der SVG-Figur. Fehlt das Bild, bleibt die SVG sichtbar.
  // Ausrüstungs-Looks: gemalte Varianten eines Helden (art/heroes/<id>_g<n>.webp), sonst das Grundbild
  // Vorhandene Looks je Held (1 = B … 6 = Elite). Fehlt ein Look, gilt der nächstniedrigere vorhandene.
  FR.LOOKS = {};
  ['wendel', 'hedda', 'konrad', 'mathilda', 'tarek', 'samira', 'ifrit', 'lior', 'morwen', 'sylvara', 'grim', 'ylva', 'ragnar', 'brack', 'tamsin', 'corva'].forEach((id) => (FR.LOOKS[id] = [1, 2, 3, 4, 5, 6]));
  FR.lookId = (id, look) => {
    const have = look && FR.LOOKS[id];
    if (!have) return id;
    const k = Math.max(0, ...have.filter((x) => x <= look));
    return k ? id + '_g' + k : id;
  };
  FR.itemImg = (it, cls) => `<span class="item t${FR.tierIdx(it.tier)}${cls ? ' ' + cls : ''}" style="--tc:${FR.tier(it.tier).color}"><img src="art/items/${it.slot}_${FR.tierIdx(it.tier)}.webp" alt="" draggable="false"></span>`;
  // Begleiter: eigenes Bild je Seltenheit (pet_<art>_<stufe>.webp), sonst das Grundbild
  FR.petSrc = (species, tier) => `art/sprites/pet_${species}${tier && FR.tierIdx(tier) >= 0 ? '_' + FR.tierIdx(tier) : ''}.webp`;
  FR.petFallback = (species) => `this.onerror=null;this.src='art/sprites/pet_${species}.webp'`;
  FR.petImg = (species, tier, cls) => `<span class="petimg${cls ? ' ' + cls : ''}" style="--tc:${FR.tier(tier).color};--nc:${FR.NATIONS[species].color}"><img src="${FR.petSrc(species, tier)}" onerror="${FR.petFallback(species)}" alt="" draggable="false"></span>`;
  // Set-Siegel und Ereignis-Bilder
  FR.sealImg = (n, cls) => `<img class="seal${cls ? ' ' + cls : ''}" src="art/ui/seal_${n}.webp" alt="" draggable="false">`;
  const svgFigure = FR.heroSvg;
  // Grundbilder gibt es klein für Listen (art/thumbs); Rüstungs-Looks trägt nur der Champion, dafür reicht das große Bild
  FR.heroImg = (id, look, big) => { const l = FR.lookId(id, look); return `art/${big || l !== id ? 'heroes' : 'thumbs'}/${l}.webp`; };
  FR.heroFigure = (id) => svgFigure(id); // gezeichneter Ersatz, falls ein Bild fehlt
  FR.heroSvg = function (heroId, opts = {}) {
    if (String(heroId).startsWith('pet_')) { const sp = String(heroId).slice(4); return `<span class="sprite art pet"><img src="${FR.petSrc(sp, opts.tier)}" onerror="${FR.petFallback(sp)}" alt="" loading="lazy"></span>`; }
    const h = FR.HERO[heroId];
    if (!h) return svgFigure(heroId, opts);
    const cls = 'sprite art' + (opts.enemy ? ' foe' : '') + (opts.mono ? ' mono' : '') + (h.tier === 'E' ? ' elite' : '');
    return `<span class="${cls}" style="--nc:${FR.NATIONS[h.nation].color}"><img src="${FR.heroImg(heroId, opts.look, opts.big)}" alt="" loading="lazy" decoding="async" onerror="this.outerHTML=FR.heroFigure('${heroId}')"></span>`;
  };

  // Reichs-Abzeichen: Wappenschild in der Reichsfarbe mit Element-Symbol
  const NATION_SYMBOL = {
    eisen: '<path d="M12 5.5l4.5 1.6v3.6c0 3-1.9 5.2-4.5 6.3-2.6-1.1-4.5-3.3-4.5-6.3V7.1z" fill="#fff"/><path d="M12 7.3v8.2M9.2 10.3h5.6" stroke="#3c4a5a" stroke-width="1.5"/>',
    glut: '<path d="M12 4.8c.6 2.6 3.9 4 3.9 7.6a3.9 3.9 0 0 1-7.8 0c0-1.7.9-2.7 1.8-3.5 0 1.3.6 2.1 1.4 2.4-.5-2.3.2-4.6.7-6.5z" fill="#fff"/>',
    nebel: '<path d="M16.8 5.6C10 5.4 6.6 9.4 7.3 15.6c5.6.4 9.8-2.9 9.5-10z" fill="#fff"/><path d="M8.4 15.4l6-6.5" stroke="#1f5a2e" stroke-width="1.1"/>',
    frost: '<g stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none"><path d="M12 4.6v11.8M6.9 7.5l10.2 5.9M6.9 13.4l10.2-5.9"/><path d="M10.4 5.6 12 7l1.6-1.4M10.4 15.4 12 14l1.6 1.4"/></g>',
    sturm: '<path d="M13.6 4.4 8.4 11.6h3.2l-1.4 6 5.4-7.6h-3.3z" fill="#fff"/>',
  };
  FR.nationBadge = function (nation, cls = '') {
    const n = FR.NATIONS[nation];
    if (!n) return '';
    return `<span class="nbadge ${cls}" title="${n.name}" style="--nc:${n.color};--nd:${n.dark}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5 21.5 5v7.2c0 5.4-4 9.2-9.5 10.8C6.5 21.4 2.5 17.6 2.5 12.2V5z" fill="var(--nd)" stroke="var(--nc)" stroke-width="1.6"/>${NATION_SYMBOL[nation] || ''}</svg></span>`;
  };
})(typeof window !== 'undefined' ? window : globalThis);
