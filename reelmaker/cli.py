"""reelmaker – ein Ordner voller Clips + ein Prompt → fertiges Reel."""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path

from . import captions, planner, render, resolve, timeline
from .media import find_clips, load_audio, probe, recording_order
from .speech import MODEL_DIR, segments_from_json, segments_to_json


def parse_args(argv=None) -> argparse.Namespace:
    ap = argparse.ArgumentParser(prog="reelmaker", description=__doc__)
    ap.add_argument("input", type=Path, help="Ordner mit den Clips (oder einzelne Dateien)", nargs="+")
    ap.add_argument("-p", "--prompt", default="", help="Was für ein Reel? z. B. 'Studio-Tour, 20 s, energiegeladen'")
    ap.add_argument("-o", "--output", type=Path, default=Path("reel.mp4"))
    ap.add_argument("--music", type=Path, help="Musik-Track, wird automatisch unter die Stimme geduckt")
    ap.add_argument("--codec", choices=["h264", "hevc", "prores"], default="h264",
                    help="h264 = überall abspielbar, hevc = 10 Bit, prores = Master für den Schnitt")
    ap.add_argument("--look", choices=list(render.LOOKS), help="Farblook (sonst entscheidet der Planer)")
    ap.add_argument("--title", help="Hook-Text überschreiben ('' = kein Titel)")
    ap.add_argument("--accent", default="#E3122B", help="Farbe der Titelbox")
    ap.add_argument("--highlight", default="#FFD84D", help="Farbe des aktiven Worts in den Untertiteln")
    ap.add_argument("--no-captions", action="store_true")
    ap.add_argument("--no-zoom", action="store_true", help="keine Punch-ins (100 %% Originalbildausschnitt)")
    ap.add_argument("--language", default="de")
    ap.add_argument("--planner", choices=["auto", "claude", "heuristic"], default="auto")
    ap.add_argument("--model", default="claude-opus-5", help="Claude-Modell für die Schnittplanung")
    ap.add_argument("--plan", type=Path, help="vorhandenen plan.json verwenden statt neu zu planen")
    ap.add_argument("--plan-only", action="store_true", help="nur analysieren und planen, nicht rendern")
    return ap.parse_args(argv)


def main(argv=None) -> int:
    args = parse_args(argv)
    t0 = time.time()
    log = lambda msg: print(msg, flush=True)

    paths: list[Path] = []
    for p in args.input:
        paths += find_clips(p) if p.is_dir() else [p]
    if not paths:
        log("Keine Videos gefunden.")
        return 1
    clips = recording_order([probe(p) for p in paths])
    by_name = {c.name: c for c in clips}
    if len(by_name) != len(clips):
        log("Mehrere Clips haben denselben Dateinamen – bitte umbenennen.")
        return 1
    log(f"{len(clips)} Clips, {sum(c.duration for c in clips):.1f} s Material")

    work = args.output.with_suffix("").with_name(args.output.stem + "_work")
    work.mkdir(parents=True, exist_ok=True)

    # 1) Transcribe (cached per clip)
    cache_file = work / "transcripts.json"
    cache = json.loads(cache_file.read_text()) if cache_file.exists() else {}
    todo = [c for c in clips if c.has_audio and f"{c.name}:{c.path.stat().st_size}" not in cache]
    if todo:
        from .speech import Transcriber

        log(f"Transkribiere {len(todo)} Clips …")
        tr = Transcriber(language=args.language)
        for c in todo:
            cache[f"{c.name}:{c.path.stat().st_size}"] = segments_to_json(tr.transcribe(load_audio(c.path)))
            log(f"  {c.name}: {' '.join(s['text'] for s in cache[f'{c.name}:{c.path.stat().st_size}'])}")
        cache_file.write_text(json.dumps(cache, ensure_ascii=False, indent=1))
    transcripts = {c.name: segments_from_json(cache.get(f"{c.name}:{c.path.stat().st_size}", [])) for c in clips}

    # 2) Plan
    if args.plan:
        plan = planner.load_plan(args.plan)
        log(f"Plan aus {args.plan}")
    else:
        use_claude = args.planner == "claude" or (args.planner == "auto" and os.environ.get("ANTHROPIC_API_KEY"))
        plan = None
        if use_claude:
            log(f"Plane Schnitt mit {args.model} …")
            try:
                plan = planner.ClaudePlanner(args.model).plan(clips, transcripts, args.prompt)
            except Exception as e:  # network, auth, refusal → still deliver a reel
                if args.planner == "claude":
                    raise
                log(f"  KI-Planer nicht verfügbar ({e}); nutze heuristischen Plan")
        if plan is None:
            plan = planner.heuristic_plan(clips, transcripts)
    plan = planner.validate(plan, clips)
    if args.look:
        plan.look = args.look
    if args.title is not None:
        plan.title = args.title
    if args.no_zoom:
        for c in plan.cuts:
            c.zoom = 1.0
    (work / "plan.json").write_text(plan.model_dump_json(indent=2))
    if plan.notes:
        log(f"Planer: {plan.notes}")

    out = render.choose_output(clips, args.codec)
    placed = timeline.place(plan, out.fps)
    total = timeline.total_seconds(placed, out.fps)
    log(f"Schnitt: {len(placed)} Cuts, {total:.1f} s, Look '{plan.look}'" + (f", Titel '{plan.title}'" if plan.title else ""))
    for p in placed:
        log(f"  {p.cut.clip:>24}  {p.cut.start:6.2f}–{p.cut.end:6.2f}  x{p.cut.zoom:.2f}  {p.cut.caption}")

    # 3) Captions + NLE export
    words = timeline.caption_words(placed, transcripts, out.fps)
    ass = None
    if not args.no_captions and words:
        title_end = min(2.6, total)
        ass = work / "captions.ass"
        ass.write_text(captions.build_ass(words, out.width, out.height, plan.title, title_end,
                                          args.accent, args.highlight), encoding="utf-8")
    (work / "reel.srt").write_text(captions.build_srt(words), encoding="utf-8")
    (work / "reel.fcpxml").write_text(resolve.build_fcpxml(placed, by_name, out.fps, out.width, out.height,
                                                           args.output.stem), encoding="utf-8")
    if args.plan_only:
        log(f"Plan gespeichert in {work}")
        return 0

    # 4) Render
    dest = args.output if args.codec != "prores" else args.output.with_suffix(".mov")
    fonts = MODEL_DIR / "fonts"
    render.render(placed, by_name, out, plan.look, dest, ass, fonts if fonts.exists() else None, args.music, log=log)
    log(f"Fertig in {time.time() - t0:.0f} s → {dest}  (Resolve-Timeline: {work / 'reel.fcpxml'})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
