"""ffprobe/ffmpeg helpers: metadata, audio extraction, thumbnails."""

from __future__ import annotations

import json
import subprocess
from dataclasses import dataclass
from datetime import datetime
from fractions import Fraction
from pathlib import Path

import numpy as np

VIDEO_EXTS = {".mov", ".mp4", ".m4v", ".mkv", ".avi", ".mts", ".webm"}


@dataclass
class ClipInfo:
    path: Path
    name: str
    duration: float
    width: int
    height: int
    fps: Fraction
    codec: str
    pix_fmt: str
    color_transfer: str
    has_audio: bool
    recorded: float | None  # epoch seconds of the recording, if known

    @property
    def is_hdr(self) -> bool:
        return self.color_transfer in ("arib-std-b67", "smpte2084")

    @property
    def bit_depth(self) -> int:
        return 10 if "10" in self.pix_fmt else 8


def run(cmd: list[str], **kw) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, check=True, capture_output=True, **kw)


def probe(path: Path) -> ClipInfo:
    out = run([
        "ffprobe", "-v", "error", "-print_format", "json",
        "-show_format", "-show_streams", str(path),
    ]).stdout
    data = json.loads(out)
    video = next(s for s in data["streams"] if s["codec_type"] == "video")
    has_audio = any(s["codec_type"] == "audio" for s in data["streams"])
    width, height = int(video["width"]), int(video["height"])
    # iPhone footage may carry a rotation matrix instead of rotated pixels.
    rotation = 0
    for sd in video.get("side_data_list", []):
        if "rotation" in sd:
            rotation = abs(int(sd["rotation"]))
    if rotation in (90, 270):
        width, height = height, width
    tags = data["format"].get("tags", {})
    # iPhones store the real recording time here; creation_time is often the
    # time of export/upload.
    recorded = tags.get("com.apple.quicktime.creationdate") or tags.get("creation_time", "")
    return ClipInfo(
        path=path,
        name=path.name,
        duration=float(data["format"]["duration"]),
        width=width,
        height=height,
        fps=Fraction(video.get("avg_frame_rate") or video["r_frame_rate"]),
        codec=video["codec_name"],
        pix_fmt=video.get("pix_fmt", "yuv420p"),
        color_transfer=video.get("color_transfer", "bt709"),
        has_audio=has_audio,
        recorded=_parse_time(recorded),
    )


def _parse_time(value: str) -> float | None:
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp()
    except ValueError:
        return None


def recording_order(clips: list[ClipInfo]) -> list[ClipInfo]:
    """Sort by recording time when every clip has one, else by file name."""
    if all(c.recorded is not None for c in clips):
        return sorted(clips, key=lambda c: (c.recorded, c.name))
    return sorted(clips, key=lambda c: c.name)


def find_clips(folder: Path) -> list[Path]:
    clips = [p for p in folder.iterdir() if p.suffix.lower() in VIDEO_EXTS and p.is_file()]
    return sorted(clips, key=lambda p: p.name)


def load_audio(path: Path, sr: int = 16000) -> np.ndarray:
    """Decode the first audio stream as mono float32 PCM."""
    raw = run([
        "ffmpeg", "-v", "error", "-i", str(path), "-map", "0:a:0",
        "-ac", "1", "-ar", str(sr), "-f", "f32le", "-",
    ]).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def thumbnail_gray(path: Path, t: float, w: int = 36, h: int = 64) -> np.ndarray:
    """Tiny grayscale frame used for take/scene similarity."""
    raw = run([
        "ffmpeg", "-v", "error", "-ss", f"{t:.3f}", "-i", str(path),
        "-frames:v", "1", "-vf", f"scale={w}:{h}", "-f", "rawvideo", "-pix_fmt", "gray", "-",
    ]).stdout
    return np.frombuffer(raw, dtype=np.uint8).astype(np.float32).reshape(h, w)


def keyframe_jpeg(path: Path, t: float, width: int = 540) -> bytes:
    """Small JPEG of one frame, for sending to the planner model."""
    return run([
        "ffmpeg", "-v", "error", "-ss", f"{t:.3f}", "-i", str(path),
        "-frames:v", "1", "-vf", f"scale={width}:-2", "-q:v", "4", "-f", "mjpeg", "-",
    ]).stdout


def similarity(a: np.ndarray, b: np.ndarray) -> float:
    a = (a - a.mean()) / (a.std() + 1e-6)
    b = (b - b.mean()) / (b.std() + 1e-6)
    return float((a * b).mean())
