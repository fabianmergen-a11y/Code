// Fünf Reiche – Spieldaten (Stufen, Nationen, Rollen, Helden, Gebäude, Truhen, Shop)
(function (G) {
  const FR = (G.FR = G.FR || {});

  // Stufen von schwach nach stark. "E" ist die Elite SS+ (genau eine pro Reich).
  FR.TIERS = [
    { id: 'C',   name: 'C',         mult: 1.00, color: '#8d939c', cost: 1.0 },
    { id: 'B',   name: 'B',         mult: 1.45, color: '#4fae5a', cost: 1.2 },
    { id: 'A',   name: 'A',         mult: 2.10, color: '#3d8fe0', cost: 1.45 },
    { id: 'S',   name: 'S',         mult: 3.40, color: '#9b5de5', cost: 1.75 },
    { id: 'SS',  name: 'SS',        mult: 6.80, color: '#f0a020', cost: 2.1 },
    { id: 'SS+', name: 'SS+',       mult: 17.0, color: '#e8453c', cost: 2.5 },
    { id: 'E',   name: 'Elite SS+', mult: 34.0, color: '#ffd23f', cost: 3.0 },
  ];
  FR.tierIdx = (id) => FR.TIERS.findIndex((t) => t.id === id);
  FR.tier = (id) => FR.TIERS[FR.tierIdx(id)];

  // Rollen: Grundwerte auf Stufe C, Level 1, 1 Stern
  FR.ROLES = {
    tank:     { name: 'Tank',     front: true,  hp: 300, atk: 14, spd: 0.75, crit: 0.05, dodge: 0.02, dr: 0.10 },
    krieger:  { name: 'Krieger',  front: true,  hp: 215, atk: 22, spd: 0.95, crit: 0.08, dodge: 0.04, dr: 0.04 },
    schuetze: { name: 'Schütze',  front: false, hp: 140, atk: 27, spd: 1.10, crit: 0.12, dodge: 0.06, dr: 0.00 },
    magier:   { name: 'Magier',   front: false, hp: 130, atk: 25, spd: 0.80, crit: 0.06, dodge: 0.03, dr: 0.00 },
    heiler:   { name: 'Heiler',   front: false, hp: 150, atk: 13, spd: 0.85, crit: 0.04, dodge: 0.04, dr: 0.02 },
  };

  // Nationsbonus: gilt die höchste erreichte Schwelle (2/3/4/5 Helden derselben Nation im Team)
  FR.NATIONS = {
    eisen: {
      name: 'Eisenmark', style: 'Ritter und Schildträger', color: '#8fa3b8', dark: '#3c4a5a', light: '#dfe8f0',
      bonusText: 'Leben und Schadensreduktion',
      tiers: { 2: { hp: 0.12 }, 3: { hp: 0.22, dr: 0.06 }, 4: { hp: 0.32, dr: 0.10 }, 5: { hp: 0.45, dr: 0.15 } },
      special: 'Bollwerk: Fällt ein Held unter 30 % Leben, heilt das ganze Team einmalig 30 %.',
    },
    glut: {
      name: 'Glutwüste', style: 'Feuermagier und Wüstenkrieger', color: '#ef7d32', dark: '#6b2a12', light: '#ffd9b0',
      bonusText: 'Angriff',
      tiers: { 2: { atk: 0.12 }, 3: { atk: 0.22 }, 4: { atk: 0.32 }, 5: { atk: 0.45 } },
      special: 'Inferno: Angriffe explodieren mit 15 % Chance und treffen alle Gegner.',
    },
    nebel: {
      name: 'Nebelwald', style: 'Waldläufer und Assassinen', color: '#4fa37a', dark: '#1d4a36', light: '#c9f0d8',
      bonusText: 'Kritische Treffer und Ausweichen',
      tiers: { 2: { crit: 0.10, dodge: 0.04 }, 3: { crit: 0.18, dodge: 0.08 }, 4: { crit: 0.26, dodge: 0.12 }, 5: { crit: 0.35, dodge: 0.16 } },
      special: 'Schattenstoß: Kritische Treffer verursachen 250 % statt 150 % Schaden.',
    },
    frost: {
      name: 'Frostklan', style: 'Nordkrieger und Runenkundige', color: '#6cc6e8', dark: '#1d4d66', light: '#d8f3ff',
      bonusText: 'Lebensraub',
      tiers: { 2: { ls: 0.08 }, 3: { ls: 0.15 }, 4: { ls: 0.22 }, 5: { ls: 0.30 } },
      special: 'Raserei: Helden unter 50 % Leben erhalten +40 % Angriff.',
    },
    sturm: {
      name: 'Sturmküste', style: 'Piraten und Kanoniere', color: '#3f6fd8', dark: '#182c5c', light: '#cfdcff',
      bonusText: 'Angriffstempo',
      tiers: { 2: { spd: 0.10 }, 3: { spd: 0.20 }, 4: { spd: 0.30 }, 5: { spd: 0.40 } },
      special: 'Breitseite: Jeder 4. Angriff eines Helden trifft doppelt.',
    },
  };
  FR.NATION_IDS = Object.keys(FR.NATIONS);

  // Helden: pro Nation einer je Stufe, die Elite SS+ gibt es nur einmal pro Reich.
  const H = (id, nation, tier, role, name, title, skin) => ({ id, nation, tier, role, name, title, skin });
  FR.HEROES = [
    H('wendel',  'eisen', 'C',   'krieger',  'Wendel',   'Knappe', '#f1c9a5'),
    H('bruno',   'eisen', 'B',   'tank',     'Bruno',    'Torwächter', '#e8b896'),
    H('ida',     'eisen', 'A',   'schuetze', 'Ida',      'Armbrustschützin', '#f3d0b0'),
    H('anselm',  'eisen', 'S',   'heiler',   'Anselm',   'Feldscher', '#e9bf9c'),
    H('hedda',   'eisen', 'SS',  'tank',     'Hedda',    'Schildmaid', '#f5d2b8'),
    H('konrad',  'eisen', 'SS+', 'krieger',  'Konrad',   'Ordensritter', '#e3b08c'),
    H('mathilda','eisen', 'E',   'tank',     'Mathilda', 'Die Unbeugsame', '#f6d6bd'),

    H('amir',    'glut',  'C',   'magier',   'Amir',     'Funkenträger', '#c98b5e'),
    H('zaid',    'glut',  'B',   'krieger',  'Zaid',     'Dünenläufer', '#b97a4f'),
    H('layla',   'glut',  'A',   'schuetze', 'Layla',    'Sandschützin', '#d39a6c'),
    H('nour',    'glut',  'S',   'heiler',   'Nour',     'Glutpriesterin', '#c88e62'),
    H('tarek',   'glut',  'SS',  'tank',     'Tarek',    'Aschenwächter', '#a96f47'),
    H('samira',  'glut',  'SS+', 'magier',   'Samira',   'Flammenweberin', '#cf946a'),
    H('ifrit',   'glut',  'E',   'magier',   'Ifrit',    'Der Sonnenbrand', '#b5734a'),

    H('fenn',    'nebel', 'C',   'schuetze', 'Fenn',     'Pfadfinder', '#eec7a2'),
    H('brumm',   'nebel', 'B',   'tank',     'Brumm',    'Moosbär', '#c9a27e'),
    H('sila',    'nebel', 'A',   'krieger',  'Sila',     'Dornenklinge', '#e6bf9a'),
    H('elva',    'nebel', 'S',   'heiler',   'Elva',     'Kräuterfrau', '#f0cfae'),
    H('lior',    'nebel', 'SS',  'schuetze', 'Lior',     'Schattenpfeil', '#dcb38e'),
    H('morwen',  'nebel', 'SS+', 'magier',   'Morwen',   'Nebelhexe', '#e9d2c0'),
    H('sylvara', 'nebel', 'E',   'schuetze', 'Sylvara',  'Waldkönigin', '#f2dcc8'),

    H('ulf',     'frost', 'C',   'krieger',  'Ulf',      'Schneejunge', '#f6dcc8'),
    H('bjarn',   'frost', 'B',   'tank',     'Bjarn',    'Bärenreiter', '#efcdb4'),
    H('rika',    'frost', 'A',   'schuetze', 'Rika',     'Speerwerferin', '#f8e0cc'),
    H('thyra',   'frost', 'S',   'heiler',   'Thyra',    'Runenseherin', '#f4d8c4'),
    H('grim',    'frost', 'SS',  'krieger',  'Grim',     'Berserker', '#e8c2a8'),
    H('ylva',    'frost', 'SS+', 'magier',   'Ylva',     'Frosthexe', '#f9e6d8'),
    H('ragnar',  'frost', 'E',   'krieger',  'Ragnar',   'Jarl Eisherz', '#eccab0'),

    H('pip',     'sturm', 'C',   'schuetze', 'Pip',      'Schiffsjunge', '#f0c6a0'),
    H('klaas',   'sturm', 'B',   'tank',     'Klaas',    'Bootsmann', '#dcae88'),
    H('maren',   'sturm', 'A',   'krieger',  'Maren',    'Säbelfechterin', '#eabd98'),
    H('odette',  'sturm', 'S',   'heiler',   'Odette',   'Schiffsärztin', '#f2cfb0'),
    H('brack',   'sturm', 'SS',  'schuetze', 'Brack',    'Kanonier', '#c99a74'),
    H('tamsin',  'sturm', 'SS+', 'magier',   'Tamsin',   'Sturmruferin', '#eed3bc'),
    H('corva',   'sturm', 'E',   'schuetze', 'Corva',    'Admiralin Sturmauge', '#e2b892'),
  ];
  FR.HERO = Object.fromEntries(FR.HEROES.map((h) => [h.id, h]));

  // Fähigkeiten (bei 100 Energie). Elite-Helden haben eigene, stärkere Fähigkeiten.
  FR.ABILITIES = {
    tank:     { name: 'Schildwall',  text: 'Schild in Höhe von 30 % des eigenen Lebens.' },
    krieger:  { name: 'Wuchtschlag', text: '200 % Schaden am vordersten Gegner.' },
    schuetze: { name: 'Pfeilsalve',  text: '3 Schüsse mit je 80 % Schaden auf zufällige Gegner.' },
    magier:   { name: 'Feuersturm',  text: '100 % Schaden an allen Gegnern.' },
    heiler:   { name: 'Segen',       text: 'Heilt alle Verbündeten um 150 % Angriff.' },
    mathilda: { name: 'Eiserne Krone',       text: 'Schild für das ganze Team: 25 % ihres Lebens.' },
    ifrit:    { name: 'Sonnensturm',         text: '200 % Schaden an allen Gegnern.' },
    sylvara:  { name: 'Sternenregen',        text: '7 Pfeile mit je 90 % Schaden.' },
    ragnar:   { name: 'Blutsturm',           text: '280 % Schaden, heilt sich um die Hälfte davon.' },
    corva:    { name: 'Breitseite der Admiralin', text: 'Zwei Salven mit je 120 % Schaden an allen Gegnern.' },
  };

  // Festung: Gebäude mit steigenden Bauzeiten
  FR.BUILDINGS = {
    mine:     { name: 'Goldmine',     max: Infinity, costBase: 60,  costGrow: 1.5,  timeMul: 1.0,  text: 'Produziert Gold, auch wenn du offline bist.' },
    kaserne:  { name: 'Kaserne',      max: Infinity, costBase: 90,  costGrow: 1.55, timeMul: 1.1,  text: 'Erhöht die maximale Heldenstufe.' },
    schmiede: { name: 'Schmiede',     max: Infinity, costBase: 120, costGrow: 1.58, timeMul: 1.2,  text: 'Bessere Waffen: +1,7 % Angriff und Leben pro Stufe für alle Helden.' },
    schatz:   { name: 'Schatzkammer', max: 8,  costBase: 100, costGrow: 2.2,  timeMul: 1.35, text: 'Die Goldmine speichert länger, wenn du offline bist.' },
  };

  // Truhen. "kampf" wird nur erspielt (nie gekauft). Kronen-Truhen garantieren eine Stufe.
  // Alle Truhen können jeden Helden von C bis Elite enthalten, nur die Chancen unterscheiden sich.
  // cur: 'frei' = erspielt, 'gold' = Spielgold (Preis wächst mit der Kampagne), 'kronen' = Kronen.
  // pity: spätestens bei der n-ten Öffnung ohne Treffer kommt mindestens Stufe min (Zähler pro Truhe).
  const NORMAL = (FR.NORMAL_ODDS = { C: 52, B: 29, A: 12.4, S: 4.5, SS: 1.0, 'SS+': 0.6, E: 0.5 });
  FR.CHESTS = {
    kampf: { name: 'Kampftruhe', cur: 'frei', odds: NORMAL, pity: { n: 40, min: 'SS' }, color: '#c08a4a',
             text: 'Wird erspielt: Kampagne, Aufgaben, alle 12 Std gratis. Gleiche Chancen wie die Goldtruhe.' },
    gold:  { name: 'Goldtruhe', art: 'gA', cur: 'gold', odds: NORMAL, pity: { n: 40, min: 'SS' }, color: '#f1c75b',
             text: 'Für Spielgold. Alle Helden von C bis Elite möglich.' },
    gS:    { name: 'Heldentruhe', cur: 'kronen', price: 600, odds: { B: 24, A: 34, S: 26, SS: 11, 'SS+': 3.5, E: 1.5 }, pity: { n: 20, min: 'SS' }, color: '#9b5de5',
             text: 'Keine C-Helden, deutlich mehr S und SS.' },
    gSS:   { name: 'Legendentruhe', cur: 'kronen', price: 2500, odds: { A: 18, S: 34, SS: 30, 'SS+': 12, E: 6 }, pity: { n: 10, min: 'SS+' }, color: '#f0a020',
             text: 'Ab Stufe A, fast jede dritte ist SS.' },
    gSSp:  { name: 'Mythentruhe', cur: 'kronen', price: 7000, odds: { S: 20, SS: 36, 'SS+': 32, E: 12 }, pity: { n: 12, min: 'E' }, color: '#e8453c',
             text: 'Ab Stufe S, jede dritte ist SS+.' },
    elite: { name: 'Elite-Truhe', cur: 'kronen', price: 14000, odds: { SS: 35, 'SS+': 40, E: 25 }, pity: { n: 6, min: 'E' }, color: '#ffd23f',
             text: 'Nur SS, SS+ und Elite. Jede vierte ist Elite.' },
  };
  FR.DUPE_SHARDS = 10; // Doppelter Held wird zu Splittern für Sterne
  FR.STAR_COST = [0, 10, 20, 40, 80]; // Splitter für Stern 2..5

  // Kronen-Pakete (simuliert). Preise in Reddit-Gold.
  FR.PACKS = [
    { id: 'p1', name: 'Handvoll Kronen', kronen: 60,   gold: 50 },
    { id: 'p2', name: 'Beutel Kronen',   kronen: 330,  gold: 250 },
    { id: 'p3', name: 'Kiste Kronen',    kronen: 700,  gold: 500 },
    { id: 'p4', name: 'Schatz Kronen',   kronen: 1500, gold: 1000 },
    { id: 'p5', name: 'Königsschatz',    kronen: 4000, gold: 2500 },
  ];
  FR.STARTER = { id: 'starter', name: 'Starterpaket', gold: 250, kronen: 500, chest: 'gS', builder: true,
                 text: '500 Kronen, eine Truhe der Helden und ein zweiter Baumeister. Nur einmal.' };
  FR.BUILDER_PRICE = 400; // 2. Baumeister für Kronen

  FR.QUESTS = [
    { id: 'win',   text: 'Gewinne 3 Kampagnen-Kämpfe', goal: 3, kronen: 10 },
    { id: 'level', text: 'Verbessere Helden 3-mal',     goal: 3, kronen: 10 },
    { id: 'build', text: 'Starte einen Ausbau',          goal: 1, kronen: 10, needs: 'festung' },
    { id: 'chest', text: 'Öffne eine Truhe',             goal: 1, kronen: 10 },
    { id: 'boss',  text: 'Greife den Bündnis-Boss an',   goal: 1, kronen: 15, needs: 'buendnis' },
    { id: 'arena', text: 'Kämpfe 2-mal in der Arena',    goal: 2, kronen: 10, needs: 'arena' },
  ];
  FR.QUEST_BONUS = { kronen: 20, chest: 'kampf' };
  FR.LOGIN_REWARDS = [20, 25, 30, 40, 50, 60, 120];

  FR.ALLIANCES = [
    { id: 'raben',   name: 'Die Eisernen Raben', tag: 'RABE', motto: 'Gemeinsam bis zum letzten Schild.', size: 18, activity: 0.9 },
    { id: 'phoenix', name: 'Phönixgarde',        tag: 'PHX',  motto: 'Aktiv jeden Tag, Boss jede Woche.', size: 24, activity: 1.15 },
    { id: 'chill',   name: 'Gemütliche Klingen', tag: 'GMK',  motto: 'Entspannt spielen, trotzdem gewinnen.', size: 11, activity: 0.6 },
  ];
  FR.NPC_NAMES = ['KlingenKai', 'Nordlicht88', 'Schildbär', 'FeuerFee', 'MoosMaus', 'Sturmkralle', 'RunenRolf',
    'Pfeilpaula', 'Ankerjan', 'Glutfuchs', 'Eiswolf_', 'TaktikTina', 'Brummbart', 'Sandsturm7', 'Kronenjäger',
    'Wellenreiter', 'Nebelkatze', 'Hammerhilde', 'Dünenprinz', 'Frostbeule', 'Kanonenkarl', 'Blattläufer',
    'Schmiedin_Uta', 'Mitternachtsfalke', 'Tapferer_Tom'];
  FR.BOSSES = [
    { name: 'Weltenschlange Ormr', nation: 'frost' },
    { name: 'Aschedrache Vulkor', nation: 'glut' },
    { name: 'Kraken der Tiefe', nation: 'sturm' },
    { name: 'Eisengolem Prime', nation: 'eisen' },
    { name: 'Uralter Hain-Geist', nation: 'nebel' },
  ];
})(typeof window !== 'undefined' ? window : globalThis);
