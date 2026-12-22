// Fünf Reiche – Auto-Kampf (reine Logik, läuft im Browser und in Node)
(function (G) {
  const FR = (G.FR = G.FR || {});

  FR.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // units: [{name, role, nation, tier, heroId, maxHp, atk, spd, crit, dodge, ls, dr, isBoss}]
  // specials: {bollwerk, inferno, schatten, raserei, breitseite} pro Seite
  FR.RAGE_START = 30;
  FR.RAGE_RATE = 0.1;

  class Battle {
    constructor(sideA, sideB, opts = {}) {
      this.rand = FR.rng(opts.seed || 1);
      this.bossMode = !!opts.bossMode; // Bündnis-Boss: zählt nur Schaden
      // Normale Kämpfe laufen ohne Zeitlimit, bis eine Seite fällt. Nur der Bündnis-Boss hat eine feste Dauer.
      this.maxTime = this.bossMode ? (opts.maxTime || 30) : Infinity;
      this.time = 0;
      this.events = [];
      this.done = false;
      this.winner = null;
      this.damageDealt = [0, 0];
      this.specials = [sideA.specials || {}, sideB.specials || {}];
      this.bollwerkUsed = [false, false];
      this.sides = [sideA.units, sideB.units].map((list, side) =>
        list.map((u, i) => ({
          ...u,
          key: side + ':' + i,
          side,
          slot: i,
          hp: u.maxHp,
          shield: 0,
          energy: u.isBoss ? 0 : 20,
          cd: 0.3 + i * 0.12 + this.rand() * 0.2,
          attacks: 0,
          alive: true,
        }))
      );
    }

    all() { return this.sides[0].concat(this.sides[1]); }
    alive(side) { return this.sides[side].filter((u) => u.alive); }

    target(attacker) {
      const foes = this.alive(1 - attacker.side);
      if (!foes.length) return null;
      const front = foes.filter((u) => FR.ROLES[u.role] && FR.ROLES[u.role].front);
      return (front.length ? front : foes)[0];
    }

    atkOf(u) {
      let a = u.atk;
      if (this.specials[u.side].raserei && u.hp < u.maxHp * 0.5) a *= 1.4;
      if (u.isBoss && u.hp < u.maxHp * 0.3) a *= 1.3;
      return a;
    }

    hit(src, tgt, mult, label) {
      if (!tgt || !tgt.alive) return 0;
      // Konter: Schützen treffen flinke Gegner leichter, Magier durchdringen Rüstung
      const dodge = src.role === 'schuetze' ? tgt.dodge * 0.25 : tgt.dodge;
      const dr = src.role === 'magier' || src.role === 'krieger' ? tgt.dr * 0.3 : tgt.dr;
      if (this.rand() < dodge) {
        this.events.push({ type: 'miss', target: tgt.key, src: src.key });
        return 0;
      }
      let dmg = this.atkOf(src) * mult * (0.9 + this.rand() * 0.2) * this.rage();
      let crit = false;
      if (this.rand() < src.crit) {
        crit = true;
        dmg *= this.specials[src.side].schatten ? 2.5 : 1.5;
      }
      if (crit && tgt.regen) tgt.noRegenUntil = this.time + 3; // Krit stoppt Regeneration
      dmg *= 1 - Math.min(0.6, dr);
      dmg = Math.max(1, Math.round(dmg));
      let toHp = dmg;
      if (tgt.shield > 0) {
        const absorbed = Math.min(tgt.shield, toHp);
        tgt.shield -= absorbed;
        toHp -= absorbed;
      }
      tgt.hp -= toHp;
      tgt.energy = Math.min(100, tgt.energy + 6);
      this.damageDealt[src.side] += dmg;
      this.events.push({ type: 'dmg', target: tgt.key, src: src.key, amount: dmg, crit, label });
      if (src.ls > 0) this.heal(src, src, dmg * src.ls, true);
      if (tgt.thorns && src.alive && FR.ROLES[src.role] && FR.ROLES[src.role].front) {
        // Dornen: Rückschaden am Angreifer
        src.hp -= dmg * tgt.thorns;
        if (src.hp <= 0) { src.hp = 0; src.alive = false; this.events.push({ type: 'down', target: src.key }); }
      }
      if (tgt.hp <= 0) {
        if (this.bossMode && tgt.isBoss) {
          tgt.hp = 1; // Boss stirbt im Bündnis-Kampf nicht, nur Schaden zählt
        } else {
          tgt.hp = 0;
          tgt.alive = false;
          this.events.push({ type: 'down', target: tgt.key });
        }
      }
      this.checkBollwerk(tgt.side);
      return dmg;
    }

    heal(src, tgt, amount, quiet) {
      if (!tgt.alive) return;
      const before = tgt.hp;
      tgt.hp = Math.min(tgt.maxHp, tgt.hp + amount);
      const healed = Math.round(tgt.hp - before);
      if (healed > 0 && !quiet) this.events.push({ type: 'heal', target: tgt.key, src: src.key, amount: healed });
    }

    checkBollwerk(side) {
      if (!this.specials[side].bollwerk || this.bollwerkUsed[side]) return;
      const team = this.alive(side);
      if (team.some((u) => u.hp < u.maxHp * 0.3)) {
        this.bollwerkUsed[side] = true;
        this.events.push({ type: 'special', side, text: 'Bollwerk!' });
        team.forEach((u) => this.heal(u, u, u.maxHp * 0.3));
      }
    }

    randomFoe(u) {
      const foes = this.alive(1 - u.side);
      return foes.length ? foes[Math.floor(this.rand() * foes.length)] : null;
    }

    ability(u) {
      const key = FR.ABILITIES[u.heroId] ? u.heroId : u.role;
      const ab = FR.ABILITIES[key];
      this.events.push({ type: 'cast', src: u.key, text: ab ? ab.name : 'Fähigkeit' });
      const foes = () => this.alive(1 - u.side);
      const allies = () => this.alive(u.side);
      switch (key) {
        case 'tank': u.shield += u.maxHp * 0.3; this.events.push({ type: 'shield', target: u.key }); break;
        case 'krieger': this.hit(u, this.target(u), 2.0); break;
        case 'schuetze': for (let i = 0; i < 3; i++) this.hit(u, this.randomFoe(u), 0.8); break;
        case 'magier': foes().forEach((f) => this.hit(u, f, 1.0)); break;
        case 'heiler': allies().forEach((a) => this.heal(u, a, this.atkOf(u) * 1.5 + a.maxHp * 0.05)); break;
        case 'mathilda': allies().forEach((a) => { a.shield += u.maxHp * 0.25; this.events.push({ type: 'shield', target: a.key }); }); break;
        case 'ifrit': foes().forEach((f) => this.hit(u, f, 2.0)); break;
        case 'sylvara': for (let i = 0; i < 7; i++) this.hit(u, this.randomFoe(u), 0.9); break;
        case 'ragnar': { const d = this.hit(u, this.target(u), 2.8); this.heal(u, u, d * 0.5); break; }
        case 'corva': for (let r = 0; r < 2; r++) foes().forEach((f) => this.hit(u, f, 1.2)); break;
        // Begleiter-Fähigkeiten, Stärke nach Seltenheit t = 0 (C) … 6 (Elite)
        case 'pet_eisen': { const t = Math.max(0, FR.tierIdx(u.tier)), mates = allies().filter((a) => a !== u), c = mates[0] || u;
          c.shield += c.maxHp * (0.10 + 0.04 * t); this.events.push({ type: 'shield', target: c.key }); break; }
        case 'pet_glut': { const t = Math.max(0, FR.tierIdx(u.tier)); foes().forEach((f) => this.hit(u, f, 0.8 + 0.15 * t)); break; }
        case 'pet_nebel': { const t = Math.max(0, FR.tierIdx(u.tier)); allies().forEach((a) => this.heal(u, a, a.maxHp * (0.05 + 0.02 * t))); break; }
        case 'pet_frost': { const t = Math.max(0, FR.tierIdx(u.tier)), tg = this.target(u); this.hit(u, tg, 1.5 + 0.25 * t); if (tg && tg.alive) tg.cd += 0.5 + 0.1 * t; break; }
        case 'pet_sturm': { const t = Math.max(0, FR.tierIdx(u.tier)); for (let i = 0; i < 2 + Math.floor(t / 2); i++) this.hit(u, this.randomFoe(u), 0.7); break; }
        default: this.hit(u, this.target(u), 1.5);
      }
    }

    act(u) {
      if (u.isBoss) {
        u.attacks++;
        if (u.attacks % 3 === 0) {
          this.events.push({ type: 'cast', src: u.key, text: 'Verheerung' });
          this.alive(1 - u.side).forEach((f) => this.hit(u, f, 0.7));
        } else this.hit(u, this.target(u), 1.0);
        return;
      }
      if (u.energy >= 100) {
        u.energy = 0;
        this.ability(u);
        return;
      }
      u.attacks++;
      const t = this.target(u);
      this.hit(u, t, 1.0);
      if (this.specials[u.side].breitseite && u.attacks % 4 === 0) this.hit(u, this.target(u), 1.0, 'Breitseite');
      if (this.specials[u.side].inferno && this.rand() < 0.15) {
        this.events.push({ type: 'special', side: u.side, text: 'Inferno!' });
        this.alive(1 - u.side).forEach((f) => f !== t && this.hit(u, f, 0.5));
      }
      u.energy = Math.min(100, u.energy + 25);
    }

    step(dt) {
      if (this.done) return;
      this.time += dt;
      for (const u of this.all()) {
        if (!u.alive || this.done) continue;
        if (u.regen && !(u.noRegenUntil > this.time)) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * u.regen * dt);
        u.cd -= dt;
        if (u.cd <= 0) {
          this.act(u);
          u.cd += 1 / u.spd;
          if (!this.alive(0).length || !this.alive(1).length) break;
        }
      }
      if (!this.alive(1).length) this.finish(0);
      else if (!this.alive(0).length) this.finish(1);
      else if (this.time >= this.maxTime) this.finish(0); // Bündnis-Boss: Zeit vorbei, Schaden zählt
      else if (this.time >= 600) { // Notbremse, praktisch unerreichbar: Wer mehr Leben übrig hat, gewinnt
        const share = (sd) => this.alive(sd).reduce((a, u) => a + u.hp / u.maxHp, 0) / this.sides[sd].length;
        this.finish(share(0) >= share(1) ? 0 : 1);
      }
    }

    // Raserei: ab 30 s steigt der Schaden beider Seiten um 10 % pro Sekunde, damit jeder Kampf ein Ende findet
    rage() {
      return this.bossMode || this.time <= FR.RAGE_START ? 1 : 1 + FR.RAGE_RATE * (this.time - FR.RAGE_START);
    }

    finish(w) {
      this.done = true;
      this.winner = w;
      this.events.push({ type: 'end', winner: w });
    }

    runToEnd() {
      let guard = 0;
      while (!this.done && guard++ < 100000) this.step(0.05);
      return this;
    }
  }
  FR.Battle = Battle;
})(typeof window !== 'undefined' ? window : globalThis);
