// Fünf Reiche – Begleiter: Ei-Truhen (wie die Helden-Truhen), Eier verkaufen, wilde Eier und das Begleiter-Buch
(function (G) {
  const FR = G.FR;

  // Ei-Truhen. Jede zeigt ihre Chancen offen, hat eine Garantie und liefert ein Ei (Seltenheit + Tierart).
  // Das Ei kommt danach in den Stall und wird dort ausgebrütet oder verkauft.
  FR.NESTS = {
    ei:      { name: 'Kampf-Ei',      cur: 'frei',   color: '#c08a4a', pity: { n: 30, min: 'S' },
               text: 'Aus Kämpfen und Anführer-Stufen. Ein besserer Stall verbessert die Chancen.' },
    gold:    { name: 'Goldnest',      cur: 'gold',   color: '#e3b341', odds: { C: 38, B: 32, A: 19, S: 8.5, SS: 2.5 }, pity: { n: 25, min: 'S' },
               text: 'Für Gold. Wird mit der Kampagne teurer.' },
    selten:  { name: 'Seltenes Ei',   cur: 'kronen', price: 150, color: '#3d8fe0', odds: { B: 28, A: 36, S: 25, SS: 9, 'SS+': 2 }, pity: { n: 15, min: 'SS' },
               text: 'Mindestens B. Jedes 15. spätestens SS.' },
    legende: { name: 'Legenden-Ei',   cur: 'kronen', price: 1200, color: '#e8453c', odds: { S: 42, SS: 38, 'SS+': 17, E: 3 }, pity: { n: 10, min: 'SS+' },
               text: 'Mindestens S. Jedes 10. spätestens SS+.' },
    elite:   { name: 'Elite-Ei',      cur: 'kronen', price: 6000, color: '#ffd23f', odds: { SS: 45, 'SS+': 40, E: 15 }, pity: { n: 8, min: 'E' },
               text: 'Nur SS, SS+ und Elite. Jedes 8. ist Elite.' },
  };
  // immer alle Stufen angeben (fehlende = 0), sonst würfelt FR.rollTier falsch
  FR.nestOdds = (S, id) => { const o = id === 'ei' ? FR.eggOdds(S) : FR.NESTS[id].odds; const r = {}; FR.TIERS.forEach((t) => (r[t.id] = o[t.id] || 0)); return r; };
  FR.nestPrice = (S, id) => {
    const n = FR.NESTS[id];
    if (n.cur === 'gold') return Math.round(FR.stageReward(Math.max(1, S.stage)).gold * FR.BAL.goldChestMul * 0.6);
    return n.price || 0;
  };
  FR.eggTokens = (S) => (S.chests && S.chests.ei) || 0;
  FR.canOpenNest = (S, id) => {
    const n = FR.NESTS[id];
    if (!FR.isUnlocked(S, 'stall')) return false;
    return n.cur === 'frei' ? FR.eggTokens(S) > 0 : n.cur === 'gold' ? S.gold >= FR.nestPrice(S, id) : S.kronen >= n.price;
  };
  FR.nestPityLeft = (S, id) => { const n = FR.NESTS[id]; return n.pity ? n.pity.n - ((S.pity && S.pity['n_' + id]) || 0) : null; };
  FR.openNest = function (S, id, rand) {
    const n = FR.NESTS[id];
    if (!FR.canOpenNest(S, id)) return null;
    if (n.cur === 'frei') S.chests.ei--;
    else if (n.cur === 'gold') S.gold -= FR.nestPrice(S, id);
    else S.kronen -= n.price;
    rand = rand || Math.random;
    const odds = FR.nestOdds(S, id);
    let tier = FR.rollTier(odds, rand);
    S.pity = S.pity || {};
    let pity = false;
    const min = FR.tierIdx(n.pity.min), cnt = (S.pity['n_' + id] || 0) + 1;
    if (cnt >= n.pity.n && FR.tierIdx(tier) < min) {
      const up = {}; let sum = 0;
      FR.TIERS.forEach((t) => (up[t.id] = 0));
      FR.TIERS.forEach((t, i) => { if (i >= min && odds[t.id]) { up[t.id] = odds[t.id]; sum += odds[t.id]; } });
      if (!sum) up[n.pity.min] = sum = 1;
      Object.keys(up).forEach((k) => (up[k] = (up[k] / sum) * 100));
      tier = FR.rollTier(up, rand); pity = true;
    }
    S.pity['n_' + id] = FR.tierIdx(tier) >= min ? 0 : cnt;
    const egg = { tier, species: FR.NATION_IDS[Math.floor(rand() * 5)] };
    S.eggs.push(egg);
    FR.quest(S, 'chest');
    return { egg, nest: id, pity, isNew: !FR.petBook(S)[egg.species + ':' + tier] };
  };

  // Eier verkaufen: Gold je nach Seltenheit
  FR.eggValue = (S, tier) => Math.round(FR.stageReward(Math.max(1, S.stage)).gold * 0.35 * Math.pow(FR.tierIdx(tier) + 1, 1.6));
  FR.sellEgg = function (S, i) {
    const e = S.eggs[i];
    if (!e) return 0;
    S.eggs.splice(i, 1);
    const g = FR.eggValue(S, e.tier);
    S.gold += g;
    return g;
  };
  // alle Eier bis einschließlich einer Seltenheit verkaufen
  FR.sellEggsUpTo = function (S, tier) {
    const max = FR.tierIdx(tier);
    let g = 0, n = 0;
    for (let i = S.eggs.length - 1; i >= 0; i--) if (FR.tierIdx(S.eggs[i].tier) <= max) { g += FR.sellEgg(S, i); n++; }
    return { gold: g, n };
  };

  // Begleiter-Buch: jede Tierart in jeder Seltenheit einmal. Jeder Eintrag stärkt den Champion dauerhaft.
  FR.PETBOOK_BONUS = 0.002; // × (Seltenheit + 1) auf Leben und Angriff
  FR.petBook = function (S) {
    S.petBook = S.petBook || {};
    (S.pets || []).forEach((p) => (S.petBook[p.species + ':' + p.tier] = true));
    return S.petBook;
  };
  FR.petBookBonus = (S) => Object.keys(FR.petBook(S)).reduce((a, k) => a + FR.PETBOOK_BONUS * (FR.tierIdx(k.split(':')[1]) + 1), 0);
  FR.heroCollectionBonus = FR.collectionBonus;
  FR.collectionBonus = (S) => FR.heroCollectionBonus(S) + FR.petBookBonus(S);
  const hatchDone = FR.hatchDone;
  FR.hatchDone = function (S) {
    const isNew = S.hatch && !FR.petBook(S)[S.hatch.species + ':' + S.hatch.tier];
    const p = hatchDone(S);
    FR.petBook(S)[p.species + ':' + p.tier] = true;
    p.isNew = isNew;
    return p;
  };

  // Wilde Eier: Nach einem Sieg folgt dir manchmal ein Tier. Anführer-Stufen geben weiterhin feste Eier.
  FR.WILD_EGG = 0.1;
  const resolveStage = FR.resolveStage;
  FR.resolveStage = function (S, battle, rand) {
    const r = resolveStage(S, battle);
    if (r.win && FR.isUnlocked(S, 'stall') && (rand || Math.random)() < FR.WILD_EGG) { S.chests.ei = FR.eggTokens(S) + 1; r.wildEgg = true; }
    return r;
  };
})(typeof window !== 'undefined' ? window : globalThis);
