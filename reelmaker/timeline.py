"""Frame-accurate timeline built from an EditPlan, plus caption word timing."""

from __future__ import annotations

from dataclasses import dataclass
from fractions import Fraction

from .planner import Cut, EditPlan
from .speech import SpeechSegment, Word, spread_words


@dataclass
class Placed:
    cut: Cut
    src_frame: int    # first source frame
    frames: int       # length in frames
    out_frame: int    # position on the output timeline

    def src_start(self, fps: Fraction) -> float:
        return float(self.src_frame / fps)

    def duration(self, fps: Fraction) -> float:
        return float(self.frames / fps)


def place(plan: EditPlan, fps: Fraction) -> list[Placed]:
    placed, pos = [], 0
    for cut in plan.cuts:
        first = round(cut.start * fps)
        last = round(cut.end * fps)
        n = max(1, last - first)
        placed.append(Placed(cut, first, n, pos))
        pos += n
    return placed


def caption_words(placed: list[Placed], transcripts: dict[str, list[SpeechSegment]], fps: Fraction) -> list[Word]:
    """Caption words in output time. Uses the transcript's word timing when the
    (possibly corrected) caption has the same word count, otherwise spreads the
    caption over the speech inside the cut."""
    out: list[Word] = []
    for p in placed:
        cut = p.cut
        tokens = cut.caption.split()
        if not tokens:
            continue
        start, end = p.src_start(fps), p.src_start(fps) + p.duration(fps)
        segs = [s for s in transcripts.get(cut.clip, []) if s.end > start and s.start < end]
        src_words = [w for s in segs for w in s.words if start - 0.05 <= (w.start + w.end) / 2 <= end + 0.05]
        if len(src_words) == len(tokens):
            timed = [Word(t, w.start, w.end) for t, w in zip(tokens, src_words)]
        else:
            s0 = max(start, segs[0].start) if segs else start + 0.1
            s1 = min(end, segs[-1].end) if segs else end - 0.15
            timed = spread_words(cut.caption, s0, max(s1, s0 + 0.3))
        offset = float(p.out_frame / fps) - start
        clip_end = float((p.out_frame + p.frames) / fps)
        for w in timed:
            out.append(Word(w.text, max(0.0, w.start + offset), min(clip_end, w.end + offset)))
    return out


def total_seconds(placed: list[Placed], fps: Fraction) -> float:
    return float(sum(p.frames for p in placed) / fps)
