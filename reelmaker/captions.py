"""Animated word-by-word captions (ASS) plus plain SRT for NLE import."""

from __future__ import annotations

import re

from .speech import Word

MAX_WORDS = 3
MAX_CHARS = 18


def _ass_color(hex_rgb: str, alpha: int = 0) -> str:
    h = hex_rgb.lstrip("#")
    r, g, b = h[0:2], h[2:4], h[4:6]
    return f"&H{alpha:02X}{b}{g}{r}".upper()


def _ts(t: float) -> str:
    t = max(0.0, t)
    cs = int(round(t * 100))
    h, cs = divmod(cs, 360000)
    m, cs = divmod(cs, 6000)
    s, cs = divmod(cs, 100)
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def _display(word: str) -> str:
    return re.sub(r"[.,;:]+$", "", word)


def chunk_words(words: list[Word]) -> list[list[Word]]:
    chunks: list[list[Word]] = []
    for w in words:
        cur = chunks[-1] if chunks else None
        if (
            cur is None
            or len(cur) >= MAX_WORDS
            or sum(len(x.text) + 1 for x in cur) + len(w.text) > MAX_CHARS
            or re.search(r"[.!?,;:]$", cur[-1].text)
            or w.start - cur[-1].end > 0.35
        ):
            chunks.append([w])
        else:
            cur.append(w)
    return chunks


def _escape(text: str) -> str:
    return text.replace("\\", "").replace("{", "(").replace("}", ")")


def build_ass(
    words: list[Word],
    width: int,
    height: int,
    title: str = "",
    title_end: float = 2.4,
    accent: str = "#E3122B",
    highlight: str = "#FFD84D",
    font: str = "Poppins ExtraBold",
    title_font: str = "Poppins Black",
) -> str:
    k = width / 1080  # all sizes are designed at 1080 px width
    header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {width}
PlayResY: {height}
WrapStyle: 2
ScaledBorderAndShadow: yes
YCbCr Matrix: TV.709

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Caption,{font},{round(78 * k)},&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,0,0,0,0,100,100,0,0,1,{5 * k:.1f},{2.5 * k:.1f},2,{round(60 * k)},{round(60 * k)},{round(height * 0.29)},1
Style: Title,{title_font},{round(70 * k)},&H00FFFFFF,&H00FFFFFF,{_ass_color(accent)},&H00000000,0,0,0,0,100,100,{1.5 * k:.1f},0,3,{14 * k:.1f},0,8,{round(60 * k)},{round(60 * k)},{round(height * 0.15)},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    events = []
    if title:
        events.append(
            f"Dialogue: 1,{_ts(0.05)},{_ts(title_end)},Title,,0,0,0,,"
            f"{{\\fad(100,220)\\fscx70\\fscy70\\t(0,200,\\fscx104\\fscy104)\\t(200,320,\\fscx100\\fscy100)}}{_escape(title.upper())}"
        )
    hl = _ass_color(highlight)
    chunks = chunk_words(words)
    for ci, chunk in enumerate(chunks):
        next_start = chunks[ci + 1][0].start if ci + 1 < len(chunks) else None
        chunk_end = chunk[-1].end + 0.25
        if next_start is not None and next_start - chunk[-1].end < 0.4:
            chunk_end = next_start  # no flicker between adjacent chunks
        for wi, w in enumerate(chunk):
            start = w.start
            end = chunk[wi + 1].start if wi + 1 < len(chunk) else chunk_end
            parts = []
            for j, x in enumerate(chunk):
                t = _escape(_display(x.text))
                parts.append(f"{{\\c{hl}}}{t}{{\\c&H00FFFFFF&}}" if j == wi else t)
            anim = "{\\fscx88\\fscy88\\t(0,90,\\fscx104\\fscy104)\\t(90,160,\\fscx100\\fscy100)}" if wi == 0 else ""
            events.append(f"Dialogue: 0,{_ts(start)},{_ts(end)},Caption,,0,0,0,,{anim}{' '.join(parts)}")
    return header + "\n".join(events) + "\n"


def build_srt(words: list[Word]) -> str:
    def ts(t: float) -> str:
        ms = int(round(max(0.0, t) * 1000))
        h, ms = divmod(ms, 3600000)
        m, ms = divmod(ms, 60000)
        s, ms = divmod(ms, 1000)
        return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"

    lines = []
    for i, chunk in enumerate(chunk_words(words), 1):
        text = " ".join(_display(w.text) for w in chunk)
        lines.append(f"{i}\n{ts(chunk[0].start)} --> {ts(chunk[-1].end + 0.2)}\n{text}\n")
    return "\n".join(lines)
