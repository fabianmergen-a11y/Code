"""Render the placed timeline with ffmpeg at source resolution and frame rate."""

from __future__ import annotations

import json
import re
import subprocess
from dataclasses import dataclass
from fractions import Fraction
from pathlib import Path

from .media import ClipInfo
from .timeline import Placed

LOOKS = {
    "natural": "eq=contrast=1.03:saturation=1.05",
    "warm": "eq=contrast=1.06:saturation=1.10:gamma=0.99,colorbalance=rs=0.025:gs=0.005:bs=-0.03:rm=0.02:bm=-0.02,vignette=angle=PI/7",
    "punchy": "eq=contrast=1.12:saturation=1.18:gamma=0.98,vignette=angle=PI/6",
    "cinematic": "eq=contrast=1.08:saturation=0.95,colorbalance=rs=0.04:bs=-0.05:rh=-0.03:bh=0.04,vignette=angle=PI/5",
}

AUDIO_CLEANUP = (
    "highpass=f=80,"
    "afftdn=nf=-32,"
    "acompressor=threshold=-20dB:ratio=3:attack=5:release=120:makeup=2"
)


@dataclass
class Output:
    width: int
    height: int
    fps: Fraction
    codec: str  # h264 | hevc | prores
    hdr: bool


def choose_output(clips: list[ClipInfo], codec: str) -> Output:
    """Largest source frame wins; never downscale."""
    main = max(clips, key=lambda c: c.width * c.height)
    hdr = any(c.is_hdr for c in clips)
    if hdr and codec == "h264":
        codec = "hevc"  # 8-bit H.264 would band and lose HDR
    return Output(main.width, main.height, main.fps, codec, hdr)


def _video_chain(i: int, p: Placed, out: Output) -> str:
    z = p.cut.zoom
    chain = [f"[{i}:v:0]setpts=PTS-STARTPTS"]
    chain.append(f"scale={out.width}:{out.height}:force_original_aspect_ratio=increase:flags=lanczos,crop={out.width}:{out.height}")
    if z > 1.001:
        # Punch-in anchored slightly above centre, where faces usually are.
        chain.append(f"crop=iw/{z:.4f}:ih/{z:.4f}:(iw-iw/{z:.4f})/2:(ih-ih/{z:.4f})*0.38")
        chain.append(f"scale={out.width}:{out.height}:flags=lanczos")
    chain.append(f"fps={out.fps}")
    chain.append(f"trim=end_frame={p.frames}")
    chain.append("setsar=1")
    chain.append("format=yuv420p10le" if out.hdr or out.codec != "h264" else "format=yuv420p")
    return ",".join(chain) + f"[v{i}]"


def _audio_chain(i: int, p: Placed, fps: Fraction, has_audio: bool) -> str:
    d = float(p.frames / fps)
    src = f"[{i}:a:0]" if has_audio else f"anullsrc=r=48000:cl=stereo,atrim=0:{d:.4f},"
    fade = min(0.025, d / 4)
    return (
        f"{src}asetpts=PTS-STARTPTS,"
        f"aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,"
        f"atrim=0:{d:.4f},apad=whole_dur={d:.4f},"
        f"afade=t=in:d={fade:.3f},afade=t=out:st={d - fade:.4f}:d={fade:.3f}[a{i}]"
    )


def _inputs(placed: list[Placed], clips: dict[str, ClipInfo]) -> list[str]:
    args = []
    for p in placed:
        clip = clips[p.cut.clip]
        start = float(p.src_frame / clip.fps)
        dur = float(p.frames / clip.fps) + 0.2  # a little slack; trim is frame-exact
        args += ["-ss", f"{start:.4f}", "-t", f"{dur:.4f}", "-i", str(clip.path)]
    return args


def _graph(placed: list[Placed], clips: dict[str, ClipInfo], out: Output, look: str,
           ass: Path | None, fonts: Path | None, music_idx: int | None, loudnorm: str,
           video: bool = True) -> str:
    parts = []
    n = len(placed)
    for i, p in enumerate(placed):
        if video:
            parts.append(_video_chain(i, p, out))
        parts.append(_audio_chain(i, p, out.fps, clips[p.cut.clip].has_audio))
    if video:
        parts.append("".join(f"[v{i}][a{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=1[vc][ac]")
        vpost = [LOOKS.get(look, LOOKS["natural"])]
        if ass is not None:
            sub = f"subtitles=filename='{ass}'"
            if fonts is not None:
                sub += f":fontsdir='{fonts}'"
            vpost.append(sub)
        parts.append(f"[vc]{','.join(vpost)}[vout]")
    else:
        parts.append("".join(f"[a{i}]" for i in range(n)) + f"concat=n={n}:v=0:a=1[ac]")

    voice = f"[ac]{AUDIO_CLEANUP}"
    if music_idx is None:
        parts.append(f"{voice},{loudnorm}[aout]")
    else:
        total = sum(p.frames for p in placed) / out.fps
        parts.append(f"{voice},asplit=2[voice][key]")
        parts.append(
            f"[{music_idx}:a:0]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,"
            f"atrim=0:{float(total):.3f},volume=0.35,afade=t=in:d=0.4,afade=t=out:st={float(total) - 1.2:.3f}:d=1.2[mus]"
        )
        parts.append("[mus][key]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=350[duck]")
        parts.append(f"[voice][duck]amix=inputs=2:duration=first:normalize=0,{loudnorm}[aout]")
    return ";\n".join(parts)


def _encoder_args(out: Output) -> list[str]:
    color = ["-color_primaries", "bt2020", "-color_trc", "arib-std-b67", "-colorspace", "bt2020nc"] if out.hdr \
        else ["-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709"]
    if out.codec == "prores":
        return ["-c:v", "prores_ks", "-profile:v", "3", "-pix_fmt", "yuv422p10le", "-vendor", "apl0",
                *color, "-c:a", "pcm_s24le"]
    if out.codec == "hevc":
        return ["-c:v", "libx265", "-preset", "slow", "-crf", "15", "-pix_fmt", "yuv420p10le", "-tag:v", "hvc1",
                "-x265-params", "log-level=error", *color, "-c:a", "aac", "-b:a", "320k", "-movflags", "+faststart"]
    return ["-c:v", "libx264", "-preset", "slow", "-crf", "14", "-profile:v", "high", "-pix_fmt", "yuv420p",
            *color, "-c:a", "aac", "-b:a", "320k", "-movflags", "+faststart"]


def _measure_loudness(inputs: list[str], graph: str) -> dict:
    proc = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", *inputs, "-filter_complex", graph,
         "-map", "[aout]", "-f", "null", "-"],
        capture_output=True, text=True,
    )
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr[-3000:])
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", proc.stderr, re.S)
    if not m:
        raise RuntimeError("Lautheitsmessung fehlgeschlagen")
    return json.loads(m.group(0))


def render(placed: list[Placed], clips: dict[str, ClipInfo], out: Output, look: str, dest: Path,
           ass: Path | None = None, fonts: Path | None = None, music: Path | None = None,
           target_lufs: float = -14.0, log=print) -> None:
    inputs = _inputs(placed, clips)
    music_idx = None
    if music is not None:
        music_idx = len(placed)
        inputs += ["-stream_loop", "-1", "-i", str(music)]

    # Pass 1: measure loudness of the finished mix (audio only, fast).
    probe_ln = f"loudnorm=I={target_lufs}:TP=-1.5:LRA=9:print_format=json"
    audio_graph = _graph(placed, clips, out, look, None, None, music_idx, probe_ln, video=False)
    log("  Lautheit messen …")
    m = _measure_loudness(inputs, audio_graph)

    # Pass 2: full render with linear loudness normalisation.
    ln = (f"loudnorm=I={target_lufs}:TP=-1.5:LRA=9:measured_I={m['input_i']}:measured_TP={m['input_tp']}"
          f":measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
    graph = _graph(placed, clips, out, look, ass, fonts, music_idx, ln)
    cmd = ["ffmpeg", "-hide_banner", "-y", "-loglevel", "error", "-stats", *inputs,
           "-filter_complex", graph, "-map", "[vout]", "-map", "[aout]",
           "-r", str(out.fps), "-ar", "48000", "-shortest", *_encoder_args(out), str(dest)]
    log(f"  Rendern {out.width}x{out.height} @ {float(out.fps):g} fps, {out.codec} …")
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr[-4000:])
