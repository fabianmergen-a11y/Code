// Fünf Reiche – Umschmieden: Zusatzwerte eines angelegten Gegenstands neu würfeln.
// Platz, Seltenheit, Stufe und Hauptwert bleiben. Ein Zusatzwert kann gegen Kronen festgehalten werden.
// Das Ergebnis wird erst übernommen, wenn der Spieler zustimmt; sonst bleibt das alte Teil.
(function (G) {
  const FR = G.FR;

  FR.REROLL_HAMMERS = [0, 20, 30, 50, 80, 140, 300]; // C..Elite
  FR.LOCK_KRONEN = [0, 10, 15, 25, 40, 60, 100];

  // Einzelne Würfe statt zusammengefasster Werte, damit sich ein Wurf festhalten lässt
  FR.rollSub = function (ti, rand) {
    const keys = Object.keys(FR.SUBSTATS);
    const k = keys[Math.floor(rand() * keys.length)];
    return { k, v: +(FR.SUBSTATS[k].per * (ti + 1) * (0.8 + rand() * 0.4)).toFixed(4) };
  };
  FR.subsOf = (rolls) => rolls.reduce((o, r) => ((o[r.k] = +((o[r.k] || 0) + r.v).toFixed(4)), o), {});
  // ältere Gegenstände kennen nur die Summe je Wert: jede Summe zählt dann als ein Wurf
  // (liegt eine Summe über dem größten Einzelwurf, waren es mehrere Würfe: dann gleichmäßig aufteilen)
  FR.itemRolls = function (it) {
    if (it.rolls) return it.rolls.map((r) => ({ ...r }));
    const ti = FR.tierIdx(it.tier), out = [];
    for (const [k, v] of Object.entries(it.subs || {})) {
      const n = Math.max(1, Math.ceil(v / (FR.SUBSTATS[k].per * (ti + 1) * 1.2) - 1e-9));
      for (let i = 0; i < n; i++) out.push({ k, v: +(v / n).toFixed(4) });
    }
    return out;
  };

  FR.makeItem = function (S, rand, slot, tier) {
    rand = rand || Math.random;
    slot = slot || FR.SLOTS[Math.floor(rand() * FR.SLOTS.length)].id;
    tier = tier || FR.rollTier(FR.anvilOdds(S.anvil.lvl), rand);
    const [lo, hi] = FR.itemLevelRange(S);
    const lvl = lo + Math.floor(rand() * (hi - lo + 1));
    const ti = FR.tierIdx(tier);
    const rolls = Array.from({ length: FR.ITEM_SUBS[ti] }, () => FR.rollSub(ti, rand));
    return { slot, tier, lvl, rolls, subs: FR.subsOf(rolls) };
  };

  FR.canReroll = (it) => !!it && FR.ITEM_SUBS[FR.tierIdx(it.tier)] > 0;
  FR.canLock = (it) => !!it && FR.ITEM_SUBS[FR.tierIdx(it.tier)] > 1;
  FR.rerollCost = (it, lock) => { const ti = FR.tierIdx(it.tier); return { hammers: FR.REROLL_HAMMERS[ti], kronen: lock != null ? FR.LOCK_KRONEN[ti] : 0 }; };

  // lock: Index des festgehaltenen Wurfs oder null
  FR.reroll = function (S, slot, lock, rand) {
    const it = S.gear[slot];
    if (!FR.canReroll(it)) return 'Dieses Teil hat keine Zusatzwerte.';
    if (lock != null && !FR.canLock(it)) lock = null;
    const old = FR.itemRolls(it);
    if (lock != null && !old[lock]) lock = null;
    const c = FR.rerollCost(it, lock);
    if (S.hammers < c.hammers) return 'Nicht genug Hämmer.';
    if (S.kronen < c.kronen) return 'Nicht genug Kronen.';
    S.hammers -= c.hammers; S.kronen -= c.kronen;
    rand = rand || Math.random;
    const ti = FR.tierIdx(it.tier), n = FR.ITEM_SUBS[ti];
    const rolls = [];
    if (lock != null) rolls.push({ ...old[lock], locked: true });
    while (rolls.length < n) rolls.push(FR.rollSub(ti, rand));
    S.reroll = { slot, rolls, lock };
    FR.quest(S, 'forge', 1);
    return true;
  };
  FR.rerollItem = (S) => { const r = S.reroll, it = r && S.gear[r.slot]; if (!it) return null; const rolls = r.rolls.map(({ k, v }) => ({ k, v })); return { ...it, rolls, subs: FR.subsOf(rolls) }; };
  FR.rerollDelta = (S) => { const ni = FR.rerollItem(S); return ni ? FR.itemDelta(S, ni) : 0; };
  FR.rerollAccept = function (S) {
    const ni = FR.rerollItem(S);
    if (!ni) return false;
    S.gear[ni.slot] = ni;
    S.reroll = null;
    return true;
  };
  FR.rerollDiscard = function (S) { S.reroll = null; };
})(typeof window !== 'undefined' ? window : globalThis);
