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

## Fortschritt (Balance-Simulation)

`node sim/balance.js` spielt einen Gratis-Spieler und einen Zahler (Starterpaket + 1000 Reddit-Gold pro Woche) über 90 Tage. Beide sammeln regelmäßig ein, verbessern ihre Helden, bauen aus und kämpfen.

| Zeitpunkt | Gratis | Zahler |
|---|---|---|
| 15 Min | Stufe ~30 | ~45 |
| Tag 1 | ~49 | ~49 |
| Tag 7 | ~69 | ~74 |
| Tag 30 | ~87 | ~95 |
| Tag 90 | ~108 | ~123 |

Am Anfang geht es sehr schnell, danach immer langsamer, aber man kommt nie ganz zum Stehen. Wer zahlt, erreicht dieselben Stufen etwa doppelt so schnell. Alle Stellschrauben stehen zentral in `FR.BAL` in `js/engine.js`.

## Dateien

- `js/data.js` – Nationen, Helden, Gebäude, Truhen, Shop, Aufgaben
- `js/battle.js` – Kampfsystem (reine Logik, läuft auch in Node)
- `js/engine.js` – Wirtschaft, Fortschritt, Bündnis, Arena, Speichern
- `js/art.js` – gezeichnete Figuren und Symbole (SVG)
- `js/ui.js`, `style.css`, `index.html` – Oberfläche
- `sim/balance.js` – Balance-Simulation

## Nächste Schritte für Reddit

1. Reddit-Entwickler-Account anlegen und das Devvit-Payments-Template (`reddit/devvit-template-payments`) als Grundlage nehmen.
2. Den Spielstand von `localStorage` in Devvits Redis-Speicher verschieben. Bündnisse, Arena und Ranglisten werden dann echte Spieler pro Subreddit.
3. Shop-Pakete als Devvit-Produkte in `products.json` anlegen und Reddit zur Prüfung vorlegen.
4. Vor dem Start klären: Zulässigkeit von Truhen mit Zufallsinhalt in den Zielländern (zum Beispiel Belgien) und Reddits Regeln dazu.
