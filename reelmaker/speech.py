"""Speech detection (Silero VAD) and transcription (Whisper via sherpa-onnx).

Whisper through sherpa-onnx gives text but no word timestamps, so every VAD
segment is transcribed on its own and word times are spread across the
segment by syllable weight. With segments that short, captions land within a
couple of frames of the spoken word.
"""

from __future__ import annotations

import os
import re
from dataclasses import asdict, dataclass, field
from pathlib import Path

import numpy as np

SR = 16000
MODEL_DIR = Path(os.environ.get("REELMAKER_MODEL_DIR", Path.home() / ".cache" / "reelmaker"))


@dataclass
class Word:
    text: str
    start: float
    end: float


@dataclass
class SpeechSegment:
    start: float
    end: float
    text: str
    words: list[Word] = field(default_factory=list)


def _syllables(word: str) -> int:
    return max(1, len(re.findall(r"[aeiouyäöü]+", word.lower())))


def spread_words(text: str, start: float, end: float) -> list[Word]:
    tokens = text.split()
    if not tokens:
        return []
    weights = [_syllables(t) + 0.3 for t in tokens]
    total = sum(weights)
    words, t = [], start
    for tok, w in zip(tokens, weights):
        d = (end - start) * w / total
        words.append(Word(tok, round(t, 3), round(t + d, 3)))
        t += d
    return words


class Transcriber:
    def __init__(self, language: str = "de", threads: int | None = None):
        import sherpa_onnx

        self._sherpa = sherpa_onnx
        threads = threads or os.cpu_count() or 4
        whisper = self._find_whisper()
        self.recognizer = sherpa_onnx.OfflineRecognizer.from_whisper(
            encoder=str(whisper["encoder"]),
            decoder=str(whisper["decoder"]),
            tokens=str(whisper["tokens"]),
            language=language,
            task="transcribe",
            num_threads=threads,
        )
        vad_model = MODEL_DIR / "silero_vad.onnx"
        if not vad_model.exists():
            raise FileNotFoundError(f"{vad_model} fehlt – bitte scripts/setup_models.sh ausführen")
        self.vad_model = vad_model

    @staticmethod
    def _find_whisper() -> dict[str, Path]:
        for d in sorted(MODEL_DIR.glob("sherpa-onnx-whisper-*")):
            enc = next(d.glob("*-encoder.int8.onnx"), None) or next(d.glob("*-encoder.onnx"), None)
            dec = next(d.glob("*-decoder.int8.onnx"), None) or next(d.glob("*-decoder.onnx"), None)
            tok = next(d.glob("*-tokens.txt"), None)
            if enc and dec and tok:
                return {"encoder": enc, "decoder": dec, "tokens": tok}
        raise FileNotFoundError(
            f"Kein Whisper-Modell in {MODEL_DIR} – bitte scripts/setup_models.sh ausführen"
        )

    def _vad(self, audio: np.ndarray) -> list[tuple[float, float]]:
        cfg = self._sherpa.VadModelConfig()
        cfg.silero_vad.model = str(self.vad_model)
        cfg.silero_vad.threshold = 0.45
        cfg.silero_vad.min_silence_duration = 0.18
        cfg.silero_vad.min_speech_duration = 0.12
        cfg.sample_rate = SR
        vad = self._sherpa.VoiceActivityDetector(cfg, buffer_size_in_seconds=max(30, len(audio) / SR + 5))
        win = cfg.silero_vad.window_size
        spans = []

        def drain():
            while not vad.empty():
                seg = vad.front
                spans.append((seg.start / SR, (seg.start + len(seg.samples)) / SR))
                vad.pop()

        for i in range(0, len(audio), win):
            chunk = audio[i:i + win]
            if len(chunk) < win:
                chunk = np.pad(chunk, (0, win - len(chunk)))
            vad.accept_waveform(chunk)
            drain()
        vad.flush()
        drain()
        return spans

    def _recognize(self, audio: np.ndarray) -> str:
        stream = self.recognizer.create_stream()
        stream.accept_waveform(SR, audio)
        self.recognizer.decode_stream(stream)
        return stream.result.text.strip()

    def transcribe(self, audio: np.ndarray) -> list[SpeechSegment]:
        segments = []
        for start, end in self._vad(audio):
            pad = int(0.15 * SR)
            a = audio[max(0, int(start * SR) - pad): int(end * SR) + pad]
            text = self._recognize(a)
            # Whisper hallucinates on breaths/noise; drop empty and punctuation-only results.
            if not re.search(r"\w", text):
                continue
            segments.append(SpeechSegment(round(start, 3), round(end, 3), text, spread_words(text, start, end)))
        return segments


def segments_to_json(segments: list[SpeechSegment]) -> list[dict]:
    return [asdict(s) for s in segments]


def segments_from_json(data: list[dict]) -> list[SpeechSegment]:
    return [
        SpeechSegment(d["start"], d["end"], d["text"], [Word(**w) for w in d.get("words", [])])
        for d in data
    ]
