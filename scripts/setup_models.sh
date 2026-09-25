#!/usr/bin/env bash
# Lädt Spracherkennung (Whisper large-v3-turbo), Sprach-Detektor und Schrift nach ~/.cache/reelmaker
set -euo pipefail
DIR="${REELMAKER_MODEL_DIR:-$HOME/.cache/reelmaker}"
BASE=https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models
mkdir -p "$DIR/fonts"
cd "$DIR"
if ! ls -d sherpa-onnx-whisper-* >/dev/null 2>&1; then
  echo "Lade Whisper-Modell (~560 MB) …"
  curl -fL -o whisper.tar.bz2 "$BASE/sherpa-onnx-whisper-turbo.tar.bz2"
  tar xjf whisper.tar.bz2 && rm whisper.tar.bz2
  rm -rf sherpa-onnx-whisper-*/test_wavs
fi
[ -f silero_vad.onnx ] || curl -fL -o silero_vad.onnx "$BASE/silero_vad.onnx"
for f in Poppins-ExtraBold Poppins-Black; do
  [ -f "fonts/$f.ttf" ] || curl -fL -o "fonts/$f.ttf" "https://raw.githubusercontent.com/google/fonts/main/ofl/poppins/$f.ttf"
done
echo "Modelle bereit in $DIR"
