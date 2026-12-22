# Fünf Reiche – spielbarer Prototyp

Auto-Kampf-Spiel für den Browser und später für Reddit (Devvit). Man kämpft mit **einem Champion**, schmiedet am Amboss Ausrüstung für ihn, sammelt Helden aus 5 Reichen, brütet Begleiter-Tiere aus, kämpft sich durch eine endlose Kampagne, baut eine Festung aus und kämpft im Bündnis gegen einen Wochenboss.

Starten: `index.html` im Browser öffnen, oder `python3 -m http.server` im Ordner und `http://localhost:8000` aufrufen.

## Spielprinzip

- **Champion:** Man kämpft mit einem Helden. Jeder gesammelte Held kann Champion werden („Als Champion wählen“), die Ausrüstung bleibt beim Wechsel erhalten.
- **Reich-Bonus:** Ab 2/3/4/5 gesammelten Helden aus dem Reich des Champions gibt es einen steigenden Bonus, mit 5 kommt ein Spezialeffekt dazu. Reiche: Eisenmark, Glutwüste, Nebelwald, Frostklan, Sturmküste.
- **Sammlung:** Jeder gesammelte Held gibt dauerhaft +0,5 % × (Stufe + 1) Leben und Angriff (C +0,5 %, Elite +3,5 %).
- **Amboss und Ausrüstung:** 8 Plätze (Waffe, Helm, Rüstung, Handschuhe, Stiefel, Gürtel, Amulett, Ring). Jeder Hammerschlag schmiedet einen zufälligen Gegenstand; man legt ihn an oder verkauft ihn für Gold. „Auto“ schmiedet fortlaufend (etwa 2,5 Hämmer pro Sekunde), legt bessere Teile selbst an und verkauft schwächere; es hält an, wenn die Hämmer leer sind oder ein Teil ab der gewählten Seltenheit kommt (einstellbar im Amboss: A, S, SS, SS+, Elite oder nie, Standard SS). Hämmer gibt es für jeden Sieg (30, Anführer 150), alle 5 Minuten einen bis 50 und im Shop. Die Amboss-Stufe (1 bis 40, Gold und Wartezeit) bestimmt die Seltenheit, die Gegenstandsstufe folgt der Kampagne. Seltenere Teile haben mehr Hauptwert (×1 bis ×10,5, Elite ×34) und bis zu 3 Zusatzwerte (Krit, Ausweichen, Lebensraub, Tempo, Rüstung).
- **Begleiter:** Der Stall (ab Stufe 30) brütet Eier aus. Eier gibt es bei jedem Anführer und im Shop. Ein Tier kämpft mit 10 % (C) bis 55 % (Elite) der Werte des Champions und gibt einen Bonus; stammt es aus dem Reich des Champions, zählt der Bonus 1,5-fach.
- **Stufen:** C → B → A → S → SS → SS+ → Elite SS+ (genau ein Elite-Held pro Reich, 35 Helden insgesamt).
- **Rollen:** Tank, Krieger, Schütze, Magier, Heiler. Jede Rolle hat eine eigene Fähigkeit, Elite-Helden haben stärkere eigene. Die Rolle des Champions entscheidet, welche Anführer-Eigenschaft ihm liegt.
- **Kampfende:** Ein Kampf hat kein Zeitlimit und läuft, bis eine Seite besiegt ist. Ab 30 Sekunden Kampfzeit setzt Raserei ein: Der Schaden beider Seiten steigt um 10 % pro Sekunde (die Uhr zeigt z. B. „0:47 · Raserei ×2,7“), damit auch zähe Kämpfe zwischen Tanks und Heilern ein Ende finden. In Tests mit allen Helden auf Stufe 5 bis 100 dauerte der längste Kampf etwa 50 Sekunden. Nur der Bündnis-Boss hat feste 30 Sekunden, dort zählt der Schaden.
- **Auto-Kampf:** Der Knopf „Auto“ neben „Kämpfen“ startet nach jedem Sieg nach kurzer Ergebnisanzeige die nächste Stufe. Er stoppt bei einer Niederlage, bei einer neuen Freischaltung oder per „Stopp“. Die gewählte Kampfgeschwindigkeit (1×, 2×, 4×) bleibt erhalten.
- **Kampagne:** endlos. Jede 10. Stufe ist ein Anführer mit einer Eigenschaft und einem passenden Konter:

| Eigenschaft | Wirkung | Konter |
|---|---|---|
| Regeneration | Gegner heilen 8 %/s | Kritische Treffer stoppen die Heilung (Nebelwald, Schützen) |
| Gepanzert | +55 % Rüstung | Krieger und Magier durchschlagen Rüstung |
| Flink | +50 % Ausweichen | Schützen treffen trotzdem |
| Dornen | Nahkämpfer erleiden 60 % Rückschaden | Fernkämpfer (Schützen, Magier) |

  Nach einer Niederlage zeigt das Spiel bis zu 3 konkrete Tipps, zum Beispiel den passenden Konter, leere Ausrüstungsplätze, den Amboss oder die Kaserne als Engpass.
- **Festung:** Goldmine, Kaserne (Heldenstufen-Grenze), Stall (Brutzeit und bessere Eier, ab Stufe 30), Schatzkammer (Offline-Speicher). Die Bauzeiten steigen von Sekunden auf bis zu 48 Stunden und lassen sich mit Kronen verkürzen. Unter 30 Sekunden ist das gratis.
- **Truhen:** Jede Truhe ist zufällig, keine garantiert eine bestimmte Stufe. Kampftruhe (erspielt) und Goldtruhe (für Spielgold) haben dieselben Chancen von C bis Elite. Kronen-Truhen werden teurer und dafür besser. Jede Truhe hat eine sichtbare Garantie (Zähler). Alle Chancen stehen auf der Truhenkarte, die Chance jedes einzelnen Helden unter „Alle Helden einzeln“. Doppelte Helden werden zu Splittern für Sterne.
- **Umschmieden (`js/reroll.js`):** Ein angelegtes Teil ab B antippen → „Umschmieden“. Die Zusatzwerte werden neu gewürfelt (Art und Höhe), Platz, Seltenheit, Stufe und Hauptwert bleiben. Kosten in Hämmern: B 20, A 30, S 50, SS 80, SS+ 140, Elite 300. Einen Zusatzwert festhalten kostet zusätzlich Kronen (B 10 bis Elite 100; ab zwei Zusatzwerten). Das Ergebnis erscheint neben dem alten Teil mit Kampfkraft-Vergleich und wird erst mit „Übernehmen“ wirksam.
- **Ausrüstungs-Sets (`js/season.js`):** Jedes geschmiedete Teil gehört zu einem Reich (farbiger Punkt am Platz, Schild auf der Karte). Mehrere Teile desselben Reichs geben einen Bonus, es gilt die höchste Schwelle (2/4/6/8 Teile, `FR.SET_BONUS`), zum Beispiel Glutwüste +5/+10/+16/+24 % Angriff. Zwei Sets gleichzeitig sind möglich. Der Set-Bonus zählt im Kampfkraft-Vergleich und beim Auto-Schmieden mit. Ältere Teile bekommen beim ersten Laden einmalig ein zufälliges Reich.
- **Begleiter verschmelzen:** Gleiche Tierart in gleicher Seltenheit: 3 werden zu einem Tier eine Stufe höher (C bis SS), Elite nur aus 5 SS+. Ist der aktive Begleiter dabei, wird das neue Tier Begleiter. Neue Seltenheiten zählen im Begleiter-Buch.
- **Wochen-Ereignis (ab Stufe 10):** Jede Woche ein Reich der Woche (Champions daraus +15 % Leben und Angriff, 30 % der geschmiedeten Teile gehören zu seinem Set) und eine Besonderheit im Wechsel: Tierwoche (doppelte Chance auf wilde Eier), Goldrausch (+50 % Kampagnen-Gold), Schmiedewoche (Umschmieden halbe Hämmer), Ruhmeswoche (+50 % Saison-Punkte). Dazu vier Ereignis-Aufgaben (40 Siege, 20 Siege mit Champion aus dem Reich der Woche, 300 Teile schmieden, 10 Truhen) und ein Seltenes Ei plus 50 Kronen für alle vier.
- **Saison-Pass (ab Stufe 5):** 30 Tage, 30 Stufen à 300 Punkte. Punkte: Sieg 15, Truhe 15, Arena 15, Ausbau 20, Bündnis-Boss 25, Boss des Tages 20, Champion verbessern 5, je 2 geschmiedete Teile 1; höchstens 450 pro Tag (Ruhmeswoche 675), also frühestens nach 20 Tagen durch. Gratis-Spur: Hämmer, Kronen, Kampf-Eier, Kampftruhen. Königs-Spur (500 Reddit-Gold, simuliert, rückwirkend abholbar): mehr Kronen und Hämmer, zwei Legenden-Eier, SS-Champion auf Stufe 15, SS+-Champion auf Stufe 30. Nicht abgeholte Belohnungen verfallen mit der Saison.
- **Begleiter-Eier wie Helden-Truhen (`js/nests.js`):** Im Truhen-Tab gibt es ab dem Stall fünf Ei-Truhen mit offenen Chancen und Garantie: Kampf-Ei (gratis, aus Anführer-Stufen und als wildes Ei nach 10 % der Siege; ein besserer Stall verbessert die Chancen), Goldnest (Gold, wächst mit der Kampagne), Seltenes Ei (150 Kronen, ab B), Legenden-Ei (1.200 Kronen, ab S, Elite 3 %), Elite-Ei (6.000 Kronen, SS bis Elite, Elite 15 %, jedes 8. Elite). Jede Tierart ist gleich wahrscheinlich. Das Ei kommt in den Stall: ausbrüten oder für Gold verkaufen (auch alle C- und B-Eier auf einmal).
- **Begleiter-Fähigkeiten:** Jede Tierart hat eine eigene Fähigkeit, die mit der Seltenheit (t = 0 für C bis 6 für Elite) wächst: Eisenkeiler „Eisenwall“ (Schild für den Champion, 10 % + 4 % × t seines Lebens), Glutsalamander „Glutatem“ (80 % + 15 % × t Schaden an allen Gegnern), Moosfuchs „Moosheilung“ (heilt alle Verbündeten um 5 % + 2 % × t), Schneewolf „Frostbiss“ (150 % + 25 % × t Schaden am vordersten Gegner, verlangsamt um 0,5 + 0,1 × t Sekunden), Sturmgreif „Sturmböe“ (2 + t/2 Windstöße mit je 70 % auf zufällige Gegner). Im Tier-Dialog steht die Fähigkeit mit dem Wert der nächsten Seltenheit.
- **Boss des Tages (ab Stufe 15, `js/daily.js`):** Jeden Tag ein Boss für das ganze Subreddit (wechselt täglich) und eine Schwäche des Tages: Champion und Begleiter aus diesem Reich machen +30 % Schaden. 3 Versuche à 30 Sekunden, es zählt der beste. Rangliste mit 40 simulierten Spielern, deren Schaden sich an der eigenen Stärke (ohne Schwäche-Bonus) ausrichtet. Am nächsten Tag gibt es die Belohnung für den Platz: Platz 1 80 Kronen und 2 Kampftruhen, Top 3 50 Kronen und 1 Truhe, Top 10 30 Kronen und 1 Truhe, obere 25 % 20 Kronen, obere Hälfte 12, sonst 6. Für Reddit: ein täglicher Post, Schaden pro Spieler in der sortierten Menge `lb:daily:{Tag}`.
- **Erfolge:** 12 dauerhafte Ziele mit 4 bis 6 Stufen (Stufen geschafft, Siege, geschmiedete Teile, Truhen, Helden im Besitz, Rüstungs-Look, Begleiter-Buch, Verschmelzen, Amboss-Stufe, Arena-Siege, Boss-Angriffe, Login-Serie). Jede Stufe gibt einmal Kronen (10, 20, 40, 70, 120, 200). Zähler in `S.stats`; Erfolge für gesperrte Bereiche sind ausgeblendet.
- **Teilen:** Neben Heldenzügen, Stufen und Ranglistenplätzen lassen sich jetzt auch das Ergebnis beim Boss des Tages, erreichte Erfolge und Begleiter ab SS teilen. In der Reddit-Version wird daraus ein Kommentar unter dem Spiel-Post.
- **Sprache:** In den Einstellungen umschaltbar zwischen Deutsch und Englisch (`js/i18n.js`, Wörterbuch `js/lang_en.js`). Das Spiel schreibt seine Texte auf Deutsch; im englischen Modus übersetzt eine Schicht jeden Text beim Erscheinen, erst als ganzen Satz, dann als Vorlage mit Platzhaltern für Zahlen und Eigennamen (Reiche, Tiere, Gegenstände …). Zahlen werden englisch geschrieben (1,234.5). Standard ist Deutsch; für Reddit kann die Browsersprache entscheiden.
- **Begleiter-Buch:** jede Tierart in jeder Seltenheit (5 × 7 = 35 Einträge). Jeder neue Eintrag gibt dauerhaft +0,2 % × (Seltenheit + 1) auf Leben und Angriff, auch wenn das Tier später freigelassen wird. Zählt zur Sammlung.
- **Gemeinschaft (Tab, ab Stufe 10, Logik in `js/community.js`):**
  - *Ziel:* Wochenziel für das ganze Subreddit (z. B. „Der Weltenfresser“, 2 Mio. Punkte). Jeder sammelt Punkte durch normales Spielen (Sieg 10, Bündnis-Boss 10, Arena 10, Truhe 5, Bauen 5, Hammerschlag 1, Heldenstufe 1). Bei 25/50/75/100 % bekommen alle Belohnungen, die mindestens 60 Punkte beigetragen haben.
  - *Freunde:* bis 20 Freunde. Täglich kostenlos Geschenke senden (5 Hämmer), Geschenke abholen (bis 10 am Tag), einmal am Tag den Champion eines Freundes für einen Kampagnenkampf leihen (kämpft mit etwa 45 % deiner Kampfkraft mit).
  - *Neues:* Erfolge teilen (gute Ziehungen ab SS, Anführer-Stufen, Platz in der Rangliste, eigener Fortschritt). In der Reddit-Version wird das ein Kommentar unter dem Spiel-Post; andere können reagieren.
  - *Bündnis (ab Stufe 80):* beitreten oder selbst gründen (500 Kronen, Name, Kürzel, Motto). Ränge: Anführer (alles, Führung übergeben, Motto), Offizier (max. 3; Bewerbungen annehmen, bis Veteran befördern, Rekruten entfernen), Veteran, Mitglied, Rekrut (wird nach einem Tag Mitglied). Dazu Bewerbungen, Freunde einladen, Bündnis-Chat, anderen beim Bauen helfen (1 Hammer pro Hilfe, 10 am Tag), Wochenboss mit Meilensteinen, Bauhilfe, Spenden. Der Anführer kann erst gehen, wenn er die Führung übergeben hat. Im Prototyp sind die anderen Spieler simuliert.
- **Arena:** 5 Kämpfe pro Tag gegen Computer-Champions (mit Begleiter), mit Wertung und Rang.
- **Rangliste (`js/profil.js`):** Alle Spieler in einer Liste, geordnet nach der aktuellen Kampfkraft (die Zahl oben links): Wer stärker wird als ein anderer, steht vor ihm. Ein Tipp auf das eigene Profilbild oben links öffnet sie: eigener Platz und Abstand zum nächsten, Siegertreppe, danach alle übrigen. Platz 1, 2 und 3 tragen überall im Spiel einen goldenen, silbernen oder bronzenen Rahmen (`art/ui/rahmen_1.svg` bis `_3.svg`). Im Prototyp spielen 99 simulierte Spieler mit, die sich mit der Zeit nach der Kurve aus `sim/multi.js` entwickeln. Im Arena-Tab steht zusätzlich die Arena-Wertung.
- **Profilbild:** jeder eigene Champion oder jeder Begleiter aus dem Begleiter-Buch; „Auto“ zeigt immer den aktuellen Champion. Die Bilder erscheinen in Rangliste, Arena, Boss des Tages, Freunden, Neuigkeiten und Bündnis.
- **Willkommen zurück:** Nach mindestens 10 Minuten Pause zeigt ein Fenster, was Goldmine und Hämmer gebracht haben und was fertig geworden ist; ein Knopf sammelt Gold und Gratis-Truhe ein. Solange das Spiel im Hintergrund ist, ruht es und holt beim Zurückkommen alles nach.
- **Alles abholen:** Liegen mindestens zwei Belohnungen bereit, erscheint rechts eine grüne Kugel (auch als Knopf in Aufgaben und Erfolgen). Sie holt Login-Serie, Aufgaben, Erfolge, Saison-Pass, Ereignis und Boss des Tages auf einmal ab, zeigt die Summe je Quelle und deckt neue Champions nacheinander auf.
- **Täglich:** Login-Serie über 14 Tage (jeden Tag Kronen, Tag 3 und 10 eine Kampftruhe, Tag 7 ein garantierter SS-Champion, Tag 14 ein garantierter SS+-Champion, bevorzugt einer, den man noch nicht hat; ein ausgelassener Tag setzt auf Tag 1 zurück), 6 Aufgaben, alle 12 Stunden eine Gratis-Kampftruhe.
- **Shop (simuliert):** Kronen-Pakete in Reddit-Gold, ein Starterpaket (mit 200 Hämmern), Goldsack und Goldkiste, Hammerbündel (60 Kronen, 60 Hämmer) und Hammerkiste (500 Kronen, 600 Hämmer), ein Ei (150 Kronen, ab Stall) und ein zweiter Baumeister.

## Aufbau der Oberfläche

Das Spiel ist für Handys im Hochformat gebaut und liegt auf jedem Bildschirm in einer höchstens 520 px breiten Spalte. Die Hauptknöpfe sind ohne Scrollen erreichbar (geprüft von 360×560 bis 412×915 und am Desktop).

- **Kampf:** alles auf einem Bildschirm. Oben die Szene mit Champion, Begleiter und Gegnern, an den Rändern runde Knöpfe mit Fortschrittsring (Pass, Ereignis, Boss | Aufgaben, Erfolge, Goldmine), unten Hinweis, Ausrüstung mit Amboss, „Kämpfen“ und „Auto“. Auf Anführer-Stufen steht statt des Hinweises die Eigenschaft samt Konter (antippen für mehr).
- **Held:** Unterseiten Champion (mit Verbessern im Daumenbereich), Helden, Begleiter.
- **Truhen:** Unterseiten Helden, Eier, Shop. Eine große Truhe pro Seite, zum Wischen; Chancen und Garantie stehen auf der Karte, „Alle Helden einzeln“ zeigt jede einzelne Chance.
- **Fenster** kommen von unten, lassen sich nach unten wegwischen (oder ×, Hintergrund, Escape) und behalten beim Abholen von Belohnungen ihren Scrollstand.
- **Spielgefühl (`js/feel.js`):** Belohnungen fliegen zur Anzeige, Zahlen zählen hoch, Änderungen der Kampfkraft leuchten auf, kurze Vibration auf Android (abschaltbar), nur Geändertes wird neu gezeichnet (`FR.morph`). Wer im Gerät „Bewegung reduzieren“ einstellt, bekommt das Spiel ohne diese Animationen.

## Freischaltungen

Am Anfang gibt es nur **Kampf (mit Amboss), Held und Truhen**. Weitere Bereiche kommen mit dem Fortschritt dazu (Werte in `FR.UNLOCKS`, `js/engine.js`):

| Bereich | Freigeschaltet nach |
|---|---|
| Saison-Pass | Stufe 5 |
| Wochen-Ereignis | Stufe 10 |
| Gemeinschaft | Stufe 10 (Ziel, Freunde, Neues; Bündnisse darin ab Stufe 80) |
| Boss des Tages | Stufe 15 |
| Festung | Stufe 20 (wenige Minuten; früher geht nicht, weil die Kaserne die Level-Grenze anhebt) |
| Stall (Begleiter) | Stufe 30 (etwa 10 Minuten) |
| Arena | Stufe 50 (gratis etwa Tag 2, Zahler mit 1000 Gold/Woche etwa Tag 1) |
| Bündnis | Stufe 80 (gratis etwa 12 Tage, Zahler mit 1000 Gold/Woche etwa 8 Tage) |

Zu sehen ist immer nur die nächste Freischaltung mit Schloss: Bereiche mit eigenem Reiter unten im Menü, die übrigen als gesperrte Kugel auf der Kampfseite; Antippen zeigt, was kommt und wie weit es noch ist. Nach dem Sieg, der etwas freischaltet, zeigt das Ergebnis den neuen Bereich mit direktem Sprung dorthin. Aufgaben für gesperrte Bereiche sind ausgeblendet.

Hinweise in der unteren Leiste erscheinen nur für Neues: Held bei neuen Helden, einem neu möglichen Stern oder einem Ei, das ausgebrütet werden kann (neue Helden tragen ein „Neu“-Schild), Festung bei fertigem Ausbau, Truhen bei ungeöffneten Truhen, Arena und Bündnis einmal pro Tag bei neuen Tickets bzw. Angriffen und jeder Bereich direkt nach der Freischaltung. Was gesehen wurde, steht in `S.seen`.

## Kampfbühne

`js/stage.js` inszeniert jeden Kampf: Beide Seiten marschieren ein, Tanks und Krieger rennen zum Gegner, holen aus, schlagen zu und springen zurück. Schützen spannen, zielen und schießen mit Rückstoß, Magier laden den Zauber in der Hand auf und schleudern ihn, Heiler heben den Stab, Tanks gehen in Deckung. Getroffene zucken zurück, Ausweicher springen weg, Besiegte brechen zusammen, Sieger jubeln. Das Leben sinkt erst in dem Augenblick, in dem der Schlag oder das Geschoss ankommt. Die Kampflogik (`js/battle.js`) bleibt davon unberührt.

### Bewegliche Figuren (`js/puppe.js`, `js/puppengl.js`, `js/rigs.js`)

Die Bewegungen entstehen aus den vorhandenen Einzelbildern, es gibt keine zusätzlichen Bildfolgen:

- **Gelenke (`js/rigs.js`, erzeugt):** Für jeden Helden, jeden Look und jeden Anführer stehen Schultern, Ellbogen, Hände, Hüften, Knie, Knöchel, Waffenspitze und Waffenende in 1/100 der Bildhöhe. `k` ist die Kampfart (`hieb`, `stich`, `bogen`, `armbrust`, `stab`, `haende` …).
- **Ausschnitte (`art/rig/*.webp`):** Oberarm, Unterarm und die Hand mit der Waffe liegen als eigene Ebenen vor, ebenso der Schild, dazu der Körper mit aufgefüllter Stelle dahinter. Hebt eine Figur den Arm vor das Gesicht, wird der Kopf noch einmal darüber gezeichnet (`kopfvorn`). So kann ein Schwert wirklich ausholen, ohne dass der Körper mitgezogen wird. Jede Figur mit Beinen hat außerdem zwei eigene Bein-Ebenen und Rock, Gürtel oder Schurz als vordere Lage (`q`). Je Reich ein Atlas für die Grundbilder, je Champion einer für seine sechs Looks, einer für die beiden Koloss-Bosse.
- **Bewegungen (`js/puppe.js`):** Haltungen aus Winkeln und Verschiebungen mit weichen Übergängen, für jede Figur an ihre Maße angepasst: `hieb` (von oben, von unten, im Sprung), `stich`, `schuss`, `zauber`, `block`, `treffer`, `ausweichen`, `sturz`, `jubel`. Bosse und Tiere ohne Gelenke werden gebogen und gestaucht (`biss`, `speien`), Kolosse stampfen mit beiden Armen.
- **Gehen und Stehen:** Oberschenkel und Unterschenkel sind starr und immer gleich lang, das Knie knickt nur nach vorn, der Fuß rollt über Ferse und Ballen ab. Ein Schrittplan (`gang`, `folge`, `lage`) setzt jeden Fuß fest auf den Boden; die Hüfte folgt den Füßen, nicht umgekehrt. Beim Schlag kommt die Kraft aus Beinen und Hüfte: Gewicht nach hinten, Ausfallschritt, Klinge zuletzt. Ober- und Unterarm behalten ihre Länge, der Ellbogen knickt nur in die natürliche Richtung. Nahkämpfer gehen zum Gegner, bleiben dort stehen und gehen rückwärts zurück, wenn sie nicht mehr zuschlagen (`blow` in `js/stage.js`).
- **Zeichnen (`js/puppengl.js`):** Eine einzige WebGL-Fläche zeichnet alle Kämpfer als verformte Netze, mit Schwungspur der Klinge, Aufblitzen, Leuchtrand, Schatten und kurzem Stillstand beim Treffer. Die Figuren des nächsten Kampfs werden im Menü vorgeladen (`FR.puppenVor`).
- **Tempo:** Bilder werden abseits des Hauptfadens entpackt, das Zeichenprogramm wird beim Vorladen übersetzt, verdeckte Kämpfer (Auftritt, Ergebnis) werden seltener gezeichnet. Fällt die Bildrate unter 30, sinkt die Auflösung der Kampf-Ebenen in zwei Schritten (`FR.fein`).
- **Rückfall:** Ohne WebGL, bei „weniger Bewegung“ oder solange ein Bild noch lädt, laufen die einfachen Bilder wie früher.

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

### Musik

`js/musik.js` enthält eigens geschriebene Musik, die der Browser selbst erzeugt (keine Dateien): ein ruhiges Stück im Menü, ein treibendes im Kampf und ein schnelleres, dunkleres für Anführer und Bosse. Jedes Reich hat im Kampf eigenen Grundton, Tonleiter und Akkorde. Jeder Ton wird nur einmal berechnet und danach als Aufnahme abgespielt; das senkt die Rechenlast im Kampf von rund 13 bis 16 % auf 3 bis 4 % eines Prozessorkerns. In den Einstellungen einzeln abschaltbar, „Ton aus“ schaltet Klänge und Musik ab. Im Hintergrund ist das Spiel still.

### Auftritt der Anführer

Jedes Kapitel endet mit einem eigenen Anführer (`FR.LEADERS` in `js/data.js`, Bilder `art/sprites/chef_1.webp` bis `chef_10.webp`): Gorwin, Rashida, Harduin, Ysolde, Morvan, Valeria, Khoram, Eibhild, Eskil und Isabeau, zwei je Reich. Ab Kapitel 11 beginnt die Reihe von vorn. Anführer sind reine Gegner und nicht sammelbar.

Vor jeder 10. Stufe erscheint der Anführer groß mit Name, Titel, Reich, Eigenschaft und Konter (2,3 Sekunden, bei 2× kürzer, im Auto-Kampf und bei 4× eine Sekunde). Antippen überspringt ihn.

### Ton, Titel, Beschwörung

`js/audio.js` erzeugt alle Klänge im Browser (Web Audio, keine Dateien): Hiebe, Pfeile, Zauber, Heilung, eine eigene Sieges-Fanfare und Truhen-Klänge. Ton lässt sich im Kampf und in den Einstellungen abschalten. Beim Start erscheint ein Titelbildschirm mit den fünf Kristallen; Truhen werden als Beschwörung geöffnet: Die Truhe lädt sich auf, das Licht wechselt zur Farbe der gezogenen Stufe, dann bricht sie auf (je seltener der Fund, desto länger; Antippen überspringt). Beim Titelbild lädt das Spiel die Bilder der ersten Seite vor. Nach dem Kampf zeigt der Siegerbildschirm den besten Kämpfer und den Schaden jedes Helden.

## Ausrüstung am Helden sichtbar

Angelegte Ausrüstung verändert das Aussehen des Champions, ohne neue Bilder pro Held zu brauchen:

- Die 8 Plätze liegen auf der Kampfseite links und rechts vom Amboss. Jeder Platz trägt Rahmen und Leuchten seiner Seltenheit; ab S leuchtet er, ab SS pulsiert er, Elite hat einen umlaufenden Lichtkranz.
- Der Durchschnitt der Seltenheit aller 8 Plätze (leer zählt −1) ergibt den Look 0 bis 6 (`FR.gearLook`: 0 = Grundbild, 1 = B … 6 = Elite, gerundet ab ,75). Daraus folgt die Stärke der Leucht-Effekte 0 bis 3 (`FR.lookFx`: ab Look 2, 4 und 6): Aura (violett, orange, gold), leuchtende Figur im Kampf und aufsteigende Funken.
- Die Waffe färbt im Kampf die Hiebe und Treffer in ihrer Seltenheitsfarbe, ab S mit Leuchtball und Ring.
- Beim Anlegen blitzt der Champion in der Farbe des neuen Teils auf.
- 16 Helden haben sechs gemalte Rüstungs-Looks, einen je Seltenheit (`art/heroes/<held>_g1..6`, `art/sprites/<held>_g1..6`): Wendel und alle SS-, SS+- und Elite-Helden. Look 1 dunkles Eisen (grün), 2 poliertes Stahl (blau), 3 Silber-Filigran (violette Runen), 4 Gold und Bernstein, 5 Drachenschuppen (dunkelrot), 6 Weißgold und Kristall mit Heiligenschein. Gesicht, Pose und Waffe bleiben gleich. Welche Looks es gibt, steht in `FR.LOOKS` (`js/art.js`); fehlt ein Look, gilt der nächstniedrigere. Die übrigen Helden nutzen nur die Effekte oben.

Alle 56 Gegenstandsbilder (`art/items/<platz>_<0..6>.webp`) werden mit der Seltenheit prächtiger: von rostig über Eisen, Stahl, filigran und Runen bis zu Drachen- und Kristall-Teilen.

### Amboss-Chancen (`FR.anvilOdds`)

| Amboss | C | B | A | S | SS | SS+ | Elite |
|---|---|---|---|---|---|---|---|
| 1 | 88,6 | 10,6 | 0,8 | < 0,1 | < 0,1 | < 0,1 | < 0,1 |
| 10 | 23,2 | 49,2 | 25,0 | 2,4 | 0,1 | < 0,1 | < 0,1 |
| 20 | 5,3 | 11,2 | 23,7 | 50,1 | 9,0 | 0,7 | < 0,1 |
| 30 | 1,6 | 3,3 | 7,1 | 14,9 | 31,6 | 37,5 | 4,0 |
| 40 | 0,6 | 1,2 | 2,6 | 5,6 | 11,8 | 25,1 | 53,0 |

Angaben in Prozent. Ein Amboss-Ausbau kostet 150 Gold × 2,5 je Stufe und dauert 1 Minute × 1,6 je Stufe, höchstens 24 Stunden.

## Heldenstufen

Der Stufenfaktor multipliziert Leben und Angriff eines Helden. Er gilt für die Grundwerte des Helden, nicht für die Ausrüstung. Heldenlevel, Sterne und Sammlung wirken auf Grundwerte und Ausrüstung zusammen:

| C | B | A | S | SS | SS+ | Elite SS+ |
|---|---|---|---|---|---|---|
| 1,0 | 1,45 | 2,1 | 3,4 | 6,8 (2× S) | 17 (5× S) | 68 (20× S) |

Warum die Seltenheit nicht auch die Ausrüstung vervielfacht: Mit nur einem Champion würde ein einziger Elite-Zug (früher ×34 auf alles) das ganze Spiel entscheiden; in der Simulation lag der Unterschied zwischen Glück und Pech dann bei über 50 Kampagnenstufen. Elite-Helden haben seit dem Doppel-Update ×68 auf die Grundwerte und sind damit ein deutlich spürbarer Sprung, aber Amboss, Ausrüstung und Heldenlevel bleiben wichtig. Gegner werden ab Stufe 20 um 9 % pro Kampagnenstufe stärker, ein Heldenlevel bringt +3,1 % auf alles, ein Stern +7 %, eine Gegenstandsstufe +2 %. Anführer-Stufen (jede 10.) bremsen zusätzlich, bis der Champion zur Eigenschaft passt.

Jede Heldenkarte trägt das Wappen ihres Reichs (Eisenmark Schild, Glutwüste Flamme, Nebelwald Blatt, Frostklan Schneeflocke, Sturmküste Blitz).

## Fortschritt (Balance-Simulation)

`node sim/balance.js` spielt einen Gratis-Spieler und einen Zahler über 90 Tage (Einsammeln, Truhen, besten Champion wählen, alle Hämmer verschmieden, Amboss und Gebäude ausbauen, Eier ausbrüten, Champion leveln, Kämpfen). `node sim/multi.js [n]` wertet jedes Profil mit n Zufallsstartwerten aus und zeigt den Median. Profile: **gratis**, **klein** (nur Starterpaket, 250 Gold), **mittel** (+1000 Gold pro Woche), **groß** (+5000 Gold pro Woche). Alle setzen Kronen zuerst für Amboss und Kaserne ein; Zahler kaufen außerdem Goldkisten, Truhen und Hämmer.

Median aus 5 Durchläufen (`node sim/multi.js 5`, Stand mit Saison-Pass, Ereignis und Begleiter-Fähigkeiten), Zeit bis Kampagnenstufe:

| Stufe | Gratis | Klein | Mittel | Groß | Gratis ÷ Mittel |
|---|---|---|---|---|---|
| 50 | 16 min | 10 min | 10 min | 10 min | |
| 60 | 26 h | 14 h | 8 h | 26 h | 3,3× |
| 70 | 2,2 T | 35 h | 38 h | 32 h | 1,4× |
| 80 | 6,2 T | 4,5 T | 4,6 T | 7,1 T | 1,4× |
| 90 | 16,3 T | 11,2 T | 8,5 T | 8,1 T | 1,9× |
| 100 | 28,6 T | 23,2 T | 15,5 T | 14,2 T | 1,8× |
| 110 | 48 T | 39 T | 27 T | 21 T | 1,8× |
| 120 | 66 T | 58 T | 38 T | 26 T | 1,8× |
| 130 | – | – | 53 T | 31 T | |

Mittlere Zahler sind ab Stufe 70 etwa 1,4- bis 1,9-mal so schnell. Die Begleiter-Fähigkeiten haben den Fortschritt nur leicht beschleunigt (gleicher Lauf ohne sie: Gratis Stufe 100 nach 30,2 T, Stufe 120 nach 82 T). Bei Stufe 60 streuen die Werte stark, weil der Anführer dort eine Hürde ist. Die Simulation nutzt Boss des Tages und Erfolge nicht; deren Kronen kommen im echten Spiel dazu. Die halbierten Preise für Mythen- und Elite-Truhe ändern die Tabelle nicht: Die simulierten Zahler stecken überschüssige Kronen in Goldkisten (Gold ist der Engpass) und kaufen diese Truhen kaum.

### Truhen (`FR.CHESTS`, `js/data.js`)

| Truhe | Preis | C | B | A | S | SS | SS+ | Elite | Garantie |
|---|---|---|---|---|---|---|---|---|---|
| Kampftruhe | erspielt | 52 | 29 | 12,4 | 4,5 | 1 | 0,6 | 0,5 | SS bei 40 |
| Goldtruhe | 6 Kampagnensiege an Gold | 52 | 29 | 12,4 | 4,5 | 1 | 0,6 | 0,5 | SS bei 40 |
| Heldentruhe | 600 Kronen | – | 24 | 34 | 26 | 11 | 3,5 | 1,5 | SS bei 20 |
| Legendentruhe | 2500 Kronen | – | – | 18 | 34 | 30 | 12 | 6 | SS+ bei 10 |
| Mythentruhe | 3500 Kronen | – | – | – | 20 | 36 | 32 | 12 | Elite bei 12 |
| Elite-Truhe | 7000 Kronen | – | – | – | – | 35 | 40 | 25 | Elite bei 6 |

Angaben in Prozent. 1500 Kronen ≈ 1000 Reddit-Gold. Im Shop gibt es Spielgold für Kronen: Goldsack (60 Kronen, eine Goldtruhe) und Goldkiste (500 Kronen, 25 Goldtruhen). Der Goldpreis wächst mit der Kampagnenstufe.

Anführer jeder 10. Stufe: ×1,3 Leben, ×1,05 Angriff plus Eigenschaft (Rüstung +35 %, Ausweichen +30 %, Dornen 35 %, Regeneration 5 %/s). Alle Stellschrauben stehen in `FR.BAL` (`js/engine.js`) und `FR.CHESTS` (`js/data.js`).

## Dateien

- `js/data.js` – Nationen, Helden, Gebäude, Truhen, Shop, Aufgaben
- `js/battle.js` – Kampfsystem (reine Logik, läuft auch in Node)
- `js/engine.js` – Wirtschaft, Fortschritt, Bündnis, Arena, Speichern
- `js/community.js`, `js/nests.js`, `js/reroll.js`, `js/season.js`, `js/daily.js` – Gemeinschaft, Ei-Truhen, Umschmieden, Saison-Pass/Ereignis/Sets/Verschmelzen, Boss des Tages und Erfolge
- `js/i18n.js`, `js/lang_en.js` – Sprachumschalter und englisches Wörterbuch
- `js/art.js` – Symbole, Bild-Einbindung und gezeichnete Ersatzgrafiken
- `js/stage.js` – animierte Kampfbühne
- `js/puppe.js`, `js/puppengl.js`, `js/rigs.js` – bewegliche Figuren: Haltungen und Bewegungen, Zeichnen mit WebGL, erzeugte Gelenkdaten
- `js/vfx.js` – Effekte (Geschosse, Treffer, Fähigkeiten) auf einem Partikel-Canvas
- `js/feel.js` – Spielgefühl: Vibration, fliegende Belohnungen, zählende Zahlen, Wischen, Vorladen, Neuzeichnen ohne Flackern
- `js/ui.js`, `style.css`, `index.html` – Oberfläche
- `art/thumbs/` – die 35 Grundbilder klein (320 px breit) für Listen und Karten; bei neuen Helden mit erzeugen. Ein Artefakt fasst höchstens 512 Dateien, deshalb nicht für die Rüstungs-Looks
- `art/heroes/` – Heldenbilder (Ganzkörper), `art/sprites/` – freigestellte Helden für den Kampf
- `art/rig/` – 24 Atlanten mit ausgeschnittenen Waffenarmen, Schilden, Beinen und aufgefüllten Körperstellen für die beweglichen Figuren. Wird ein Bild in `art/sprites/` ausgetauscht, müssen Ausschnitt und Gelenke dazu neu erzeugt werden
- `art/bg/` – Kampfschauplätze je Kapitel und Titelbild, `art/bosses/`, `art/chests/`, `art/buildings/`
- `art/items/` – 56 Gegenstandsbilder (8 Plätze × 7 Seltenheiten), `art/ui/` – Amboss und Ei, `art/sprites/pet_*` – Begleiter-Tiere
- `art/sprites/pet_<art>_<0..6>.webp` – je Tier ein eigenes Bild pro Seltenheit (C bis Elite: Rüstung, Aura, Heiligenschein); fehlt eins, gilt `pet_<art>.webp`
- `art/ui/seal_<reich>.webp` – Set-Siegel, `art/ui/ev_<besonderheit>.webp` – Symbole der Wochen-Ereignisse, `art/bg/banner_pass.webp` und `art/bg/banner_<reich>.webp` – Banner für Saison-Pass und Reich der Woche
- `sim/balance.js` – Balance-Simulation
- `tests/` – automatische Tests im Browser (Playwright)

## Tests

`node tests/run.js` startet einen kleinen Webserver und spielt das Spiel in einem echten Browser durch: Schmieden, Kämpfen, Auto-Kampf, jede Freischaltung samt Knopf „Zu: …“, Truhen, Eier, Shop, Festung, Arena, Boss des Tages, Pass, Ereignis, Erfolge, Gemeinschaft, Rangliste, Profilbild, Willkommen zurück, Alles abholen, Anführer-Auftritt, Musik (hörbar, ohne Übersteuern), alter Spielstand. Dazu prüft es jede Seite auf fünf Bildschirmgrößen (nichts abgeschnitten, Hauptknopf sichtbar), die Vollständigkeit der englischen Texte und die Regeln von Sets, Pass und Verschmelzen. `node tests/run.js truhen` startet nur passende Tests, `1/2` und `2/2` teilen die Reihe zum Parallel-Lauf.

## Nächste Schritte für Reddit

1. Reddit-Entwickler-Account anlegen und das Devvit-Payments-Template (`reddit/devvit-template-payments`) als Grundlage nehmen.
2. Den Spielstand von `localStorage` in Devvits Redis-Speicher verschieben. In `js/community.js` sind alle Stellen, die später den Server brauchen, mit „Server:“ markiert (Gemeinschaftsziel als Zähler, Freundeslisten, Bündnis-Mitglieder, Bewerbungen, Chat über Devvit Realtime, geteilte Erfolge als Kommentare). Bündnisse, Arena und Ranglisten werden dann echte Spieler pro Subreddit.
   - **Arena zwischen Spielern:** Jeder Spieler hinterlegt einen Verteidigungs-Stand (`FR.championSnapshot`: Champion, fertige Kampfwerte, Begleiter als JSON). Angreifer kämpfen lokal gegen diesen Stand, der Verteidiger muss nicht online sein. Im Prototyp liefert `FR.ArenaServer` (in `js/engine.js`) Computer-Stände; für Reddit werden nur `publish` und `opponents` auf Redis umgestellt: Hash `arena:snap:{userId}` für den Stand. Das Kampfergebnis sollte auf dem Server nachgerechnet werden (gleicher Seed, gleiche `js/battle.js`), damit niemand Siege fälschen kann.
   - **Rangliste:** `FR.RankServer.board` in `js/profil.js` liest dann statt der simulierten Spieler die sortierte Menge `lb:power` (nach jeder Änderung der Kampfkraft `zAdd`, Liste mit `zRange` absteigend, eigener Platz mit `zRank`) und das Profilbild aus dem Hash `prof:{userId}`; für die Arena-Wertung genauso `lb:arena`. Bei sehr vielen Spielern wird die Liste seitenweise geladen. Rangliste, Rahmen und Profilbilder im Spiel bleiben unverändert.
3. Shop-Pakete als Devvit-Produkte in `products.json` anlegen und Reddit zur Prüfung vorlegen.
4. Vor dem Start klären: Zulässigkeit von Truhen mit Zufallsinhalt in den Zielländern (zum Beispiel Belgien) und Reddits Regeln dazu.
