"""Turn a downloaded dataset folder into our standard layout.

Output:
  data/clips/<source>/<original relative path>.wav   (16 kHz mono)
  data/labels.csv  rows appended: file,label,source,car,recorded_by,licence,notes,group

Usage (Kaggle-style "one folder per class", nested folders are fine):
  python train/prepare.py --src ~/Downloads/car-diagnostics --source kaggle_car_diag \
      --licence "CHECK ON KAGGLE PAGE" --map train/label_map.json

The label map says which original folder names become which of our labels.
Folders not in the map are skipped (and listed at the end, so you can decide).

For your own recordings, put them in folders named after OUR labels
(brake_noise/, belt_squeal/, starter_click/, normal/) and run with --map identity.
"""
from __future__ import annotations

import argparse
import csv
import json
import re
import sys
from collections import Counter
from pathlib import Path

import soundfile as sf

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from soundlib import LABELS, SR, load_audio  # noqa: E402

AUDIO_EXT = {".wav", ".mp3", ".m4a", ".flac", ".ogg", ".aac"}
COLUMNS = ["file", "label", "source", "car", "recorded_by", "licence", "notes", "group"]


def group_of(args, cls, rel):
    """One physical recording. Keeps related clips on the same side of the train/test split."""
    if args.group_block:
        m = re.search(r"(\d+)$", rel.stem)
        if m:
            return f"{args.source}:{cls}:block{int(m.group(1)) // args.group_block}"
    return f"{args.source}:{rel.with_suffix('')}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True, type=Path, help="downloaded dataset folder")
    ap.add_argument("--source", required=True, help="short name, e.g. kaggle_car_diag or own")
    ap.add_argument("--map", required=True, help="label map JSON file, or 'identity'")
    ap.add_argument("--licence", default="", help="licence of this source (required for external data)")
    ap.add_argument("--recorded-by", default="")
    ap.add_argument("--group-block", type=int, default=0,
                    help="treat N consecutively numbered files of a class as one recording "
                         "(use when a dataset is made of short slices of longer recordings)")
    ap.add_argument("--data-dir", type=Path, default=Path(__file__).resolve().parents[1] / "data")
    args = ap.parse_args()

    if args.map == "identity":
        label_map = {l: l for l in LABELS}
    else:
        label_map = json.loads(Path(args.map).read_text())
    bad = set(label_map.values()) - set(LABELS) - {"skip"}
    if bad:
        sys.exit(f"label map uses unknown labels: {bad}. Allowed: {LABELS} or 'skip'")
    if args.source != "own" and not args.licence:
        sys.exit("--licence is required for external sources: record it before training on the data")

    out_dir = args.data_dir / "clips" / args.source
    labels_csv = args.data_dir / "labels.csv"
    existing = set()
    if labels_csv.exists():
        with labels_csv.open() as f:
            existing = {r["file"] for r in csv.DictReader(f)}

    counts, skipped, failed, rows = Counter(), Counter(), [], []
    for p in sorted(args.src.rglob("*")):
        if p.suffix.lower() not in AUDIO_EXT:
            continue
        # The class is the closest parent folder that appears in the map.
        rel = p.relative_to(args.src)
        cls = next((part for part in reversed(rel.parts[:-1]) if part in label_map), None)
        if cls is None or label_map[cls] == "skip":
            skipped[rel.parts[-2] if len(rel.parts) > 1 else "(root)"] += 1
            continue
        dest = out_dir / rel.with_suffix(".wav")
        file_key = str(dest.relative_to(args.data_dir / "clips"))
        if file_key in existing:
            continue
        try:
            y = load_audio(p)
        except Exception as e:  # corrupt or unreadable files
            failed.append(f"{rel}: {e}")
            continue
        dest.parent.mkdir(parents=True, exist_ok=True)
        sf.write(dest, y, SR)
        label = label_map[cls]
        counts[label] += 1
        rows.append({
            "file": file_key, "label": label, "source": args.source, "car": "",
            "recorded_by": args.recorded_by, "licence": args.licence,
            "notes": f"orig_class={cls}",
            # group = one physical recording. Keeps all windows of a clip on the same side of the split.
            "group": group_of(args, cls, rel),
        })

    new_file = not labels_csv.exists() or labels_csv.stat().st_size == 0
    with labels_csv.open("a", newline="") as f:
        w = csv.DictWriter(f, fieldnames=COLUMNS)
        if new_file:
            w.writeheader()
        w.writerows(rows)

    print(f"Added {len(rows)} clips from {args.source}: {dict(counts)}")
    if skipped:
        print(f"Skipped (not in label map): {dict(skipped)}")
    if failed:
        print(f"Failed to read {len(failed)} files, e.g. {failed[:3]}")


if __name__ == "__main__":
    main()
