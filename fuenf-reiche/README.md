# Fünf Reiche – spielbarer Prototyp

Auto-Kampf-Spiel für den Browser und später für Reddit (Devvit). Man stellt ein Team aus bis zu 5 Helden aus 5 Nationen zusammen, kämpft sich durch eine endlose Kampagne, baut eine Festung aus, öffnet Truhen und kämpft im Bündnis gegen einen Wochenboss.

Starten: `index.html` im Browser öffnen, oder `python3 -m http.server` im Ordner und `http://localhost:8000` aufrufen.

## Spielprinzip

- **Nationen:** Eisenmark, Glutwüste, Nebelwald, Frostklan, Sturmküste. Ab 2/3/4/5 Helden derselben Nation im Team gibt es einen steigenden Bonus. Mit 5 kommt ein Spezialeffekt dazu.
- **Stufen:** C → B → A → S → SS → SS+ → Elite SS+ (genau ein Elite-Held pro Reich, 35 Helden insgesamt).
- **Rollen:** Tank, Krieger, Schütze, Magier, Heiler. Jede Rolle hat eine eigene Fähigkeit, Elite-Helden haben stärkere eigene.
- **Kampagne:** endlos. Jede 10. Stufe ist ein Anführer mit einer Eigenschaft und einem passenden Konter:

| Eigenschaft | Wirkung | Konter |
|---|---|---|
| Regeneration | Gegner heilen 8 %/s | Kritische Treffer stoppen die Heilung (Nebelwald, Schützen) |
| Gepanzert | +55 % Rüstung | Krieger und Magier durchschlagen Rüstung |
| Flink | +50 % Ausweichen | Schützen treffen trotzdem |
| Dornen | Nahkämpfer erleiden 60 % Rückschaden | Fernkämpfer (Schützen, Magier) |

  Nach einer Niederlage zeigt das Spiel bis zu 3 konkrete Tipps, zum Beispiel den passenden Konter, einen ungenutzten Nationsbonus oder die Kaserne als Engpass.
- **Festung:** Goldmine, Kaserne (Heldenstufen-Grenze), Schmiede (+5 % Werte pro Stufe), Schatzkammer (Offline-Speicher). Die Bauzeiten steigen von Sekunden auf bis zu 48 Stunden und lassen sich mit Kronen verkürzen. Unter 30 Sekunden ist das gratis.
- **Truhen:** Jede Truhe ist zufällig, keine garantiert eine bestimmte Stufe. Kampftruhe (erspielt) und Goldtruhe (für Spielgold) haben dieselben Chancen von C bis Elite. Kronen-Truhen werden teurer und dafür besser. Jede Truhe hat eine sichtbare Garantie (Zähler). Alle Chancen und alle Helden stehen auf der Truhenkarte. Doppelte Helden werden zu Splittern für Sterne.
- **Bündnis:** Wochenboss mit Meilenstein-Belohnungen, Bauhilfe, Spenden und Rangliste. Im Prototyp sind die Mitglieder Computer-Spieler.
- **Arena:** 5 Kämpfe pro Tag gegen Computer-Teams, mit Wertung und Rang.
- **Täglich:** Login-Serie über 7 Tage, 6 Aufgaben, alle 12 Stunden eine Gratis-Kampftruhe.
- **Shop (simuliert):** Kronen-Pakete in Reddit-Gold, ein Starterpaket, ein Goldsack und ein zweiter Baumeister.

## Freischaltungen

Am Anfang gibt es nur **Kampf, Team und Truhen**. Weitere Bereiche kommen mit dem Fortschritt dazu (Werte in `FR.UNLOCKS`, `js/engine.js`):

| Bereich | Freigeschaltet nach |
|---|---|
| Festung | Stufe 20 (wenige Minuten; früher geht nicht, weil die Kaserne die Level-Grenze anhebt) |
| Arena | Stufe 50 (gratis etwa Tag 2, Zahler ähnlich) |
| Bündnis | Stufe 80 (gratis etwa 3 Wochen, Zahler mit 1000 Gold/Woche etwa 6 Tage) |

Im Menü ist immer nur der nächste gesperrte Bereich mit Schloss zu sehen. Nach dem Sieg, der etwas freischaltet, zeigt das Ergebnis den neuen Bereich mit direktem Sprung dorthin. Aufgaben für gesperrte Bereiche sind ausgeblendet.

Hinweise in der unteren Leiste erscheinen nur für Neues: Team bei neuen Helden oder einem neu möglichen Stern (neue Helden tragen ein „Neu“-Schild), Festung bei fertigem Ausbau, Truhen bei ungeöffneten Truhen, Arena und Bündnis einmal pro Tag bei neuen Tickets bzw. Angriffen und jeder Bereich direkt nach der Freischaltung. Was gesehen wurde, steht in `S.seen`.

## Kampfbühne

`js/stage.js` zeigt jeden Kampf animiert: Beide Teams marschieren von links und rechts ein, Tanks und Krieger stürmen zum Gegner und schlagen zu, Schützen schießen Pfeile (Sturmküste: Kugeln), Magier und Heiler werfen Zauber in ihrer Reichsfarbe, Fähigkeiten zeigen ihren Namen und einen Lichtring, Schilde erscheinen als Blase, besiegte Helden fallen um. Die Kampflogik (`js/battle.js`) bleibt davon unberührt.

### Effekte nach Stufe und Element (`js/vfx.js`)

Ein Partikel-Canvas über der Bühne. Jede Nation hat ein Element: Eisen = goldene Klinge vom Himmel, Glut = Flammensäule, Nebel = Dornen und Blätterwirbel, Frost = Eisstacheln aus dem Boden, Sturm = Blitze. Die Pracht wächst mit der Stufe:

| Stufe | Normale Treffer | Fähigkeit |
|---|---|---|
| C/B | Hieb, Geschoss | Element-Einschlag, Lichtring |
| A | + Funken | + Zauberkreis am Boden |
| S | + Leuchtspur, leichte Aura | + Lichtsäule |
| SS | + Lichtball am Ziel | + Bühne dunkelt ab, Einblendung mit Heldenbild und Zeitlupe |
| SS+ | + Schockwelle bei Nahkampf | + zweite Schockwelle |
| Elite | starke Aura, Element-Einschlag bei Kritisch | + Mehrfach-Blitze, Lichtblitz über die Bühne |

Bei 2× und 4× wird die Partikelmenge reduziert, bei 4× entfallen Einblendung und Zeitlupe.

### Ton, Titel, Beschwörung

`js/audio.js` erzeugt alle Klänge im Browser (Web Audio, keine Dateien): Hiebe, Pfeile, Zauber, Heilung, eine eigene Sieges-Fanfare und Truhen-Klänge. Ton lässt sich im Kampf und in den Einstellungen abschalten. Beim Start erscheint ein Titelbildschirm mit den fünf Kristallen; Truhen werden als Beschwörung mit Lichtsäule in der Farbe der gezogenen Stufe geöffnet. Nach dem Kampf zeigt der Siegerbildschirm den besten Kämpfer und den Schaden jedes Helden.

## Heldenstufen

Der Stufenfaktor multipliziert Leben und Angriff eines Helden (vor Level, Sternen und Schmiede):

| C | B | A | S | SS | SS+ | Elite SS+ |
|---|---|---|---|---|---|---|
| 1,0 | 1,45 | 2,1 | 3,4 | 6,8 (2× S) | 17 (5× S) | 34 (10× S) |

Die Stufe ist der große Hebel, Level, Sterne und Schmiede sind feiner abgestuft: Gegner werden ab Stufe 20 nur noch 5 % pro Kampagnenstufe stärker, ein Heldenlevel bringt +3,1 %, ein Stern +7 %, eine Schmiede-Stufe +1,7 %. Gemessen (`sim`-Kampftest, sonst gleiches Team aus C/B/A-Helden): ein Elite-Held statt eines C-Helden bringt +34 bis +41 Kampagnenstufen, SS+ etwa +24, SS etwa +11. Anführer-Stufen (jede 10.) bremsen zusätzlich, bis das Team zur Eigenschaft passt.

Jede Heldenkarte trägt das Wappen ihres Reichs (Eisenmark Schild, Glutwüste Flamme, Nebelwald Blatt, Frostklan Schneeflocke, Sturmküste Blitz).

## Fortschritt (Balance-Simulation)

`node sim/balance.js` spielt einen Gratis-Spieler und einen Zahler über 90 Tage (Einsammeln, Leveln, Ausbauen, Kämpfen, Team umstellen an Anführer-Stufen). Weil Truhen-Glück stark streut, wertet `node sim/multi.js [n]` jedes Profil mit n Zufallsstartwerten aus und zeigt den Median. Profile: **gratis**, **klein** (nur Starterpaket, 250 Gold), **mittel** (+1000 Gold pro Woche), **groß** (+5000 Gold pro Woche). Zahler sparen auf die beste Truhe, die zu ihrem Wochenbudget passt.

Median aus 9 Durchläufen, Zeit bis Kampagnenstufe:

| Stufe | Gratis | Klein | Mittel | Groß | Gratis ÷ Mittel |
|---|---|---|---|---|---|
| 40 | 32 min | 16 min | 18 min | 18 min | 1,8× |
| 50 | 3,3 T | 2,5 T | 2,6 T | 2,6 T | 1,3× |
| 60 | 7,6 T | 4,5 T | 3,1 T | 5,3 T | 2,5× |
| 70 | 10,6 T | 5,1 T | 3,6 T | 6,1 T | 3,0× |
| 80 | 10,6 T | 5,3 T | 6,1 T | 6,2 T | 1,7× |
| 90 | 12,3 T | 10,5 T | 9,1 T | 11,2 T | 1,4× |
| 100 | 34 T | 20 T | 10 T | 21 T | 3,4× |
| 120 | – | 27 T | 21 T | 28 T | |
| 130 | – | 85 T | – | 55 T | |

Mittlere Zahler sind etwa 1,3- bis 3,4-mal so schnell. Weil jeder SS+- oder Elite-Treffer riesig ist, streut das Ergebnis stark: Ein Gratis-Spieler mit Glück kann einen Zahler überholen. Ab Stufe 100 wachsen die Gegner schneller (`enemyGrowLate`), dann reicht auch viel Geld nur noch für kleine Schritte.

### Truhen (`FR.CHESTS`, `js/data.js`)

| Truhe | Preis | C | B | A | S | SS | SS+ | Elite | Garantie |
|---|---|---|---|---|---|---|---|---|---|
| Kampftruhe | erspielt | 52 | 29 | 12,4 | 4,5 | 1 | 0,6 | 0,5 | SS bei 40 |
| Goldtruhe | 6 Kampagnensiege an Gold | 52 | 29 | 12,4 | 4,5 | 1 | 0,6 | 0,5 | SS bei 40 |
| Heldentruhe | 600 Kronen | – | 24 | 34 | 26 | 11 | 3,5 | 1,5 | SS bei 20 |
| Legendentruhe | 2500 Kronen | – | – | 18 | 34 | 30 | 12 | 6 | SS+ bei 10 |
| Mythentruhe | 7000 Kronen | – | – | – | 20 | 36 | 32 | 12 | Elite bei 12 |
| Elite-Truhe | 14000 Kronen | – | – | – | – | 35 | 40 | 25 | Elite bei 6 |

Angaben in Prozent. 1500 Kronen ≈ 1000 Reddit-Gold. Im Shop gibt es Spielgold für Kronen: Goldsack (60 Kronen, eine Goldtruhe) und Goldkiste (500 Kronen, zehn Goldtruhen). Der Goldpreis wächst mit der Kampagnenstufe.

Anführer jeder 10. Stufe: ×1,3 Leben, ×1,05 Angriff plus Eigenschaft (Rüstung +35 %, Ausweichen +30 %, Dornen 35 %, Regeneration 5 %/s). Alle Stellschrauben stehen in `FR.BAL` (`js/engine.js`) und `FR.CHESTS` (`js/data.js`).

## Dateien

- `js/data.js` – Nationen, Helden, Gebäude, Truhen, Shop, Aufgaben
- `js/battle.js` – Kampfsystem (reine Logik, läuft auch in Node)
- `js/engine.js` – Wirtschaft, Fortschritt, Bündnis, Arena, Speichern
- `js/art.js` – Symbole, Bild-Einbindung und gezeichnete Ersatzgrafiken
- `js/stage.js` – animierte Kampfbühne
- `js/ui.js`, `style.css`, `index.html` – Oberfläche
- `art/heroes/` – Heldenbilder (Ganzkörper), `art/sprites/` – freigestellte Helden für den Kampf
- `art/bg/` – Kampfschauplätze je Kapitel und Titelbild, `art/bosses/`, `art/chests/`, `art/buildings/`
- `sim/balance.js` – Balance-Simulation

## Nächste Schritte für Reddit

1. Reddit-Entwickler-Account anlegen und das Devvit-Payments-Template (`reddit/devvit-template-payments`) als Grundlage nehmen.
2. Den Spielstand von `localStorage` in Devvits Redis-Speicher verschieben. Bündnisse, Arena und Ranglisten werden dann echte Spieler pro Subreddit.
3. Shop-Pakete als Devvit-Produkte in `products.json` anlegen und Reddit zur Prüfung vorlegen.
4. Vor dem Start klären: Zulässigkeit von Truhen mit Zufallsinhalt in den Zielländern (zum Beispiel Belgien) und Reddits Regeln dazu.
