# reelmaker

Ordner mit Rohclips + ein Prompt → fertiges Hochformat-Reel in Originalqualität.

```bash
reelmaker ./clips -p "Studio-Tour, energiegeladen, max. 20 Sekunden" -o reel.mp4
```

## Was passiert

1. **Analyse**: Alle Clips werden nach iPhone-Aufnahmezeit sortiert und die Sprache transkribiert (Whisper large-v3-turbo, lokal). Das Tool erkennt, wo gesprochen wird.
2. **Schnittplanung**: Claude schaut sich Keyframes und Transkripte an und erstellt nach deinem Prompt die Schnittliste:
   - den besten Take bei Wiederholungen
   - enge Schnitte auf die Sprache, ohne Versprecher oder abgebrochene Sätze
   - Jump-Cuts mit Punch-in
   - korrigierte Untertitel
   - einen Hook-Titel

   Ohne `ANTHROPIC_API_KEY` greift ein heuristischer Planer: Aufnahmereihenfolge, bei Wiederholungen gewinnt der letzte Take.
3. **Rendering** mit ffmpeg:
   - animierte Wort-für-Wort-Untertitel
   - Farblook
   - Audio-Cleanup (Rauschen, Kompressor)
   - Lautheit −14 LUFS (Instagram/TikTok-Standard)
   - optional Musik, die automatisch unter die Stimme geduckt wird
4. **Export für DaVinci Resolve**: `reel_work/reel.fcpxml` (Timeline) und `reel_work/reel.srt` (Untertitel) zum Feinschliff in Resolve Studio: *Datei → Importieren → Timeline*.

## Qualität

- Die Auflösung und Bildrate des Materials bleiben erhalten, das Tool skaliert nie herunter (4K bleibt 4K).
- `--codec h264` (Standard): CRF 14, also sehr hohe Bitrate, visuell verlustfrei.
- `--codec hevc`: 10 Bit. HDR-Material (Dolby Vision/HLG) wird automatisch als HEVC 10 Bit HLG ausgegeben.
- `--codec prores`: ProRes 422 HQ als Master für die Weiterbearbeitung.
- Punch-ins vergrößern das Bild um maximal 10 %. `--no-zoom` schaltet sie ab.

## Installation

```bash
sudo apt install ffmpeg            # macOS: brew install ffmpeg
pip install -e .
scripts/setup_models.sh            # ~560 MB Spracherkennung + Schrift
export ANTHROPIC_API_KEY=sk-ant-…  # für die KI-Schnittplanung
```

## Optionen

| Option | Bedeutung |
|---|---|
| `-p "…"` | Wunsch an den Planer: Länge, Stil, Reihenfolge, Hook … |
| `--music track.mp3` | Hintergrundmusik, wird automatisch geduckt |
| `--look warm\|natural\|punchy\|cinematic` | Farblook erzwingen |
| `--title "…"` | Hook-Text festlegen (`""` = kein Titel) |
| `--accent "#E3122B"` / `--highlight "#FFD84D"` | Farben von Titelbox und aktivem Wort |
| `--plan-only` | nur planen; `reel_work/plan.json` bearbeiten und mit `--plan` rendern |
| `--no-captions`, `--no-zoom` | Untertitel bzw. Punch-ins aus |
