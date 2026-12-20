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
- **Truhen:** Die Kampftruhe gibt es nur durch Spielen, sie ist nicht kaufbar. Kronen-Truhen garantieren eine Stufe (A, S, SS, SS+ oder Elite SS+). Alle Chancen stehen im Spiel unter „Inhalt und Chancen“. Doppelte Helden werden zu Splittern für Sterne.
- **Bündnis:** Wochenboss mit Meilenstein-Belohnungen, Bauhilfe, Spenden und Rangliste. Im Prototyp sind die Mitglieder Computer-Spieler.
- **Arena:** 5 Kämpfe pro Tag gegen Computer-Teams, mit Wertung und Rang.
- **Täglich:** Login-Serie über 7 Tage, 6 Aufgaben, alle 6 Stunden eine Gratis-Kampftruhe.
- **Shop (simuliert):** Kronen-Pakete in Reddit-Gold, ein Starterpaket, ein Goldsack und ein zweiter Baumeister.

## Freischaltungen

Am Anfang gibt es nur **Kampf, Team und Truhen**. Weitere Bereiche kommen mit dem Fortschritt dazu (Werte in `FR.UNLOCKS`, `js/engine.js`):

| Bereich | Freigeschaltet nach |
|---|---|
| Festung | Stufe 20 (etwa nach 10 Minuten) |
| Arena | Stufe 50 (etwa am ersten Tag) |
| Bündnis | Stufe 80 (etwa nach zwei Wochen) |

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

`node sim/balance.js` spielt einen Gratis-Spieler und einen Zahler (Starterpaket + 1000 Reddit-Gold pro Woche) über 90 Tage. Beide sammeln regelmäßig ein, verbessern ihre Helden, bauen aus und kämpfen.

| Zeitpunkt | Gratis | Zahler |
|---|---|---|
| 15 Min | Stufe ~38 | ~43 |
| 1 Std | ~49 | ~49 |
| Tag 1 | ~49 | ~49 |
| Tag 7 | ~69 | ~69 |
| Tag 30 | ~86 | ~89 |
| Tag 90 | ~104 | ~119 |

Am Anfang geht es sehr schnell, danach immer langsamer, aber man kommt nie ganz zum Stehen. Wer zahlt, erreicht dieselben Stufen etwa doppelt so schnell. Alle Stellschrauben stehen zentral in `FR.BAL` in `js/engine.js`.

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
