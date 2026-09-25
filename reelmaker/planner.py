"""Edit planning: turn clips + transcripts + a prompt into a cut list.

Two planners share one output format (EditPlan):
- ClaudePlanner looks at keyframes and transcripts and follows the prompt
  (hook, order, best takes, transcript fixes). Needs ANTHROPIC_API_KEY.
- heuristic_plan works offline: recording order, tight speech cuts, last take wins.
"""

from __future__ import annotations

import base64
import difflib
import json
import re
from typing import Literal

from pydantic import BaseModel, Field

from .media import ClipInfo, keyframe_jpeg, similarity, thumbnail_gray
from .speech import SpeechSegment

Look = Literal["natural", "warm", "punchy", "cinematic"]

PAD_IN = 0.10   # seconds kept before the first word of a cut
PAD_OUT = 0.18  # seconds kept after the last word of a cut
MERGE_GAP = 0.30  # speech pauses shorter than this stay in; longer ones become jump cuts


class Cut(BaseModel):
    clip: str = Field(description="Dateiname des Quellclips")
    start: float = Field(description="Startzeit im Quellclip in Sekunden")
    end: float = Field(description="Endzeit im Quellclip in Sekunden")
    caption: str = Field(description="Exakt gesprochener Text in diesem Abschnitt, Transkriptionsfehler korrigiert; leer wenn nichts gesprochen wird")
    zoom: float = Field(default=1.0, description="1.0 = Originalbildausschnitt, bis 1.12 = Punch-in")


class EditPlan(BaseModel):
    title: str = Field(description="Kurzer Hook-Text für die ersten Sekunden (max. 4 Wörter), leer für keinen")
    look: Look = Field(description="Farblook des Reels")
    cuts: list[Cut]
    notes: str = Field(default="", description="Kurze Begründung der Schnittentscheidungen")


# ---------------------------------------------------------------- heuristic

def _speech_cuts(clip: ClipInfo, segments: list[SpeechSegment]) -> list[Cut]:
    # Very short one-word fragments at the end of a take are usually aborted
    # sentences or noise ("äh", a restarted word) – drop them.
    segs = [s for s in segments if not (s.end - s.start < 0.45 and len(s.text.split()) == 1 and len(segments) > 1)]
    cuts: list[Cut] = []
    prev_end = None
    for s in segs:
        start, end = max(0.0, s.start - PAD_IN), min(clip.duration, s.end + PAD_OUT)
        merge = prev_end is not None and s.start - prev_end < MERGE_GAP
        prev_end = s.end
        if merge:
            cuts[-1].end = end
            cuts[-1].caption += " " + s.text
        else:
            cuts.append(Cut(clip=clip.name, start=round(start, 3), end=round(end, 3), caption=s.text))
    return cuts


def _is_retake(a: ClipInfo, a_text: str, b: ClipInfo, b_text: str) -> bool:
    visual = similarity(thumbnail_gray(a.path, a.duration / 2), thumbnail_gray(b.path, b.duration / 2))
    words = lambda t: re.sub(r"[^\w ]", "", t.lower())
    text = difflib.SequenceMatcher(None, words(a_text), words(b_text)).ratio()
    return visual > 0.85 and text > 0.5


def heuristic_plan(clips: list[ClipInfo], transcripts: dict[str, list[SpeechSegment]]) -> EditPlan:
    texts = {c.name: " ".join(s.text for s in transcripts[c.name]) for c in clips}
    keep: list[ClipInfo] = []
    for clip in clips:
        if keep and texts[clip.name] and _is_retake(keep[-1], texts[keep[-1].name], clip, texts[clip.name]):
            keep[-1] = clip  # the later take is usually the one the creator was happy with
        else:
            keep.append(clip)
    cuts: list[Cut] = []
    for clip in keep:
        if transcripts[clip.name]:
            cuts += _speech_cuts(clip, transcripts[clip.name])
        else:  # B-roll without speech: take the middle 2.5 s
            mid, half = clip.duration / 2, min(1.25, clip.duration / 2)
            cuts.append(Cut(clip=clip.name, start=mid - half, end=mid + half, caption=""))
    # Punch-in on jump cuts within the same clip hides the cut.
    for prev, cut in zip(cuts, cuts[1:]):
        if cut.clip == prev.clip:
            cut.zoom = 1.0 if prev.zoom > 1.0 else 1.1
    return EditPlan(title="", look="warm", cuts=cuts, notes="Heuristischer Plan (ohne KI)")


# ---------------------------------------------------------------- Claude

SYSTEM = """Du bist ein erfahrener Social-Media-Cutter für Instagram Reels und TikTok.
Du bekommst Rohclips (Keyframes + Transkript mit Zeitstempeln) und erstellst daraus eine Schnittliste für ein professionelles Hochformat-Reel.

Regeln:
- Schneide eng auf die Sprache: Start ca. 0,1 s vor dem ersten Wort, Ende ca. 0,15–0,2 s nach dem letzten Wort. Lange Pausen innerhalb eines Clips werden zu Jump-Cuts (eigene Cuts).
- Schneide niemals mitten in ein Wort. Nutze die Segment-Zeitstempel als Grenzen.
- Bei mehreren Takes derselben Szene/Aussage nimm nur den besten (flüssigste Sprache, beste Gestik) – meist den späteren.
- Lass abgebrochene Sätze, Versprecher, Füllwörter und einzelne Wortfetzen weg.
- Die Reihenfolge muss eine logische Geschichte ergeben; wenn nicht anders gewünscht, Aufnahmereihenfolge.
- Korrigiere offensichtliche Transkriptionsfehler im caption-Text (z. B. Fachbegriffe), ohne den Inhalt zu verändern. Der caption-Text muss exakt dem Gesprochenen im Cut entsprechen.
- zoom: 1.0 beim ersten Cut eines Clips; bei Jump-Cuts im selben Clip abwechselnd 1.08–1.12 für Dynamik.
- title: packender Hook (max. 4 Wörter) passend zum Inhalt, oder leer, wenn der Nutzer keinen will.
- Halte dich an Wünsche des Nutzers zu Länge, Stil und Reihenfolge."""


class ClaudePlanner:
    def __init__(self, model: str = "claude-opus-5"):
        import anthropic

        self.client = anthropic.Anthropic()
        self.model = model

    def plan(self, clips: list[ClipInfo], transcripts: dict[str, list[SpeechSegment]], prompt: str) -> EditPlan:
        content: list[dict] = []
        for clip in clips:
            segs = transcripts[clip.name]
            lines = [f"  [{s.start:.2f}–{s.end:.2f}] {s.text}" for s in segs] or ["  (keine Sprache)"]
            content.append({"type": "text", "text": f"Clip {clip.name} – Dauer {clip.duration:.2f}s\nTranskript:\n" + "\n".join(lines)})
            for frac in (0.15, 0.5, 0.85):
                jpg = keyframe_jpeg(clip.path, clip.duration * frac)
                content.append({
                    "type": "image",
                    "source": {"type": "base64", "media_type": "image/jpeg", "data": base64.standard_b64encode(jpg).decode()},
                })
        content.append({"type": "text", "text": f"Wunsch des Nutzers:\n{prompt or 'Mach ein professionelles Reel daraus.'}"})

        response = self.client.messages.parse(
            model=self.model,
            max_tokens=16000,
            thinking={"type": "adaptive"},
            system=SYSTEM,
            messages=[{"role": "user", "content": content}],
            output_format=EditPlan,
        )
        if response.stop_reason == "refusal" or response.parsed_output is None:
            raise RuntimeError(f"Planer lieferte keinen Plan (stop_reason={response.stop_reason})")
        return response.parsed_output


def validate(plan: EditPlan, clips: list[ClipInfo]) -> EditPlan:
    by_name = {c.name: c for c in clips}
    cuts = []
    for cut in plan.cuts:
        clip = by_name.get(cut.clip)
        if clip is None:
            continue
        start, end = max(0.0, cut.start), min(clip.duration, cut.end)
        if end - start < 0.2:
            continue
        cuts.append(cut.model_copy(update={"start": start, "end": end, "zoom": min(max(cut.zoom, 1.0), 1.15)}))
    if not cuts:
        raise ValueError("Plan enthält keine gültigen Cuts")
    return plan.model_copy(update={"cuts": cuts})


def load_plan(path) -> EditPlan:
    return EditPlan.model_validate(json.loads(open(path, encoding="utf-8").read()))
