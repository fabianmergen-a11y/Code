"""FCPXML export so the cut can be finished in DaVinci Resolve / Final Cut.

Resolve: File → Import → Timeline… → reel.fcpxml, then import reel.srt as a
subtitle track. Cuts and punch-ins come across; the grade and burned-in
caption styling do not (those are redone in Resolve's Color/Subtitle pages).
"""

from __future__ import annotations

from fractions import Fraction
from xml.sax.saxutils import quoteattr

from .media import ClipInfo
from .timeline import Placed


def _t(frames: int, fps: Fraction) -> str:
    r = Fraction(frames) / fps
    return f"{r.numerator}/{r.denominator}s" if r.denominator != 1 else f"{r.numerator}s"


def build_fcpxml(placed: list[Placed], clips: dict[str, ClipInfo], fps: Fraction, width: int, height: int,
                 name: str = "Reel") -> str:
    frame = Fraction(1) / fps
    used = [c for c in clips.values() if any(p.cut.clip == c.name for p in placed)]
    ids = {c.name: f"r{i + 2}" for i, c in enumerate(used)}
    res = [f'<format id="r1" frameDuration="{frame.numerator}/{frame.denominator}s" width="{width}" height="{height}"/>']
    for c in used:
        dur = round(c.duration * fps)
        res.append(
            f'<asset id="{ids[c.name]}" name={quoteattr(c.name)} start="0s" duration="{_t(dur, fps)}" '
            f'hasVideo="1" hasAudio="{1 if c.has_audio else 0}" format="r1" audioSources="1" audioChannels="2" audioRate="48000">'
            f'<media-rep kind="original-media" src={quoteattr(c.path.resolve().as_uri())}/></asset>'
        )
    spine = []
    for p in placed:
        z = p.cut.zoom
        transform = f'<adjust-transform scale="{z:g} {z:g}"/>' if z > 1.001 else ""
        spine.append(
            f'<asset-clip ref="{ids[p.cut.clip]}" name={quoteattr(p.cut.clip)} offset="{_t(p.out_frame, fps)}" '
            f'start="{_t(p.src_frame, fps)}" duration="{_t(p.frames, fps)}" format="r1" tcFormat="NDF">{transform}</asset-clip>'
        )
    total = sum(p.frames for p in placed)
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE fcpxml>
<fcpxml version="1.9">
  <resources>
    {chr(10).join('    ' + r for r in res).strip()}
  </resources>
  <library>
    <event name={quoteattr(name)}>
      <project name={quoteattr(name)}>
        <sequence format="r1" duration="{_t(total, fps)}" tcStart="0s" tcFormat="NDF" audioLayout="stereo" audioRate="48k">
          <spine>
            {chr(10).join('            ' + s for s in spine).strip()}
          </spine>
        </sequence>
      </project>
    </event>
  </library>
</fcpxml>
"""
