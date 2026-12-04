"""Train and evaluate the sound model baseline.

  python train/train.py --embedder mfcc
  python train/train.py --embedder ast --test-source own     # final, honest test: our own phone clips only

What it does:
  1. Reads data/labels.csv, embeds every window of every clip (cached in outputs/cache_<embedder>.npz).
  2. Splits by RECORDING (the `group` column), never by window, so no clip leaks into both sides.
  3. Trains StandardScaler + LogisticRegression (class-balanced).
  4. Evaluates per clip (window probabilities averaged), prints accuracy, macro F1,
     confusion matrix and how often it would answer "unclear".
  5. Saves outputs/model_<embedder>.joblib and outputs/report_<embedder>.json.

Runs the same locally or as an Azure ML command job (see README).
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from soundlib import clip_embeddings, get_embedder  # noqa: E402


def embed_all(df: pd.DataFrame, clips_dir: Path, embedder, cache: Path):
    cached = {}
    if cache.exists():
        z = np.load(cache, allow_pickle=True)
        cached = dict(zip(z["files"], z["embs"]))
    embs, t0 = [], time.time()
    for i, f in enumerate(df["file"]):
        if f not in cached:
            cached[f] = clip_embeddings(clips_dir / f, embedder)
        embs.append(cached[f])
        if (i + 1) % 50 == 0:
            print(f"  embedded {i + 1}/{len(df)} clips ({time.time() - t0:.0f}s)")
    cache.parent.mkdir(parents=True, exist_ok=True)
    files = np.array(list(cached.keys()), dtype=object)
    arr = np.empty(len(files), dtype=object)
    arr[:] = list(cached.values())
    np.savez(cache, files=files, embs=arr)
    return embs


def stack(embs, labels):
    X = np.vstack(embs)
    y = np.concatenate([[l] * len(e) for e, l in zip(embs, labels)])
    return X, y


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data-dir", type=Path, default=ROOT / "data")
    ap.add_argument("--out-dir", type=Path, default=ROOT / "outputs")
    ap.add_argument("--embedder", default="mfcc", choices=["mfcc", "ast"])
    ap.add_argument("--test-size", type=float, default=0.2)
    ap.add_argument("--test-source", default=None,
                    help="use ONLY clips from this source as the test set (e.g. 'own')")
    ap.add_argument("--unclear-below", type=float, default=0.5)
    ap.add_argument("--C", type=float, default=1.0, help="regularisation strength (smaller = stronger)")
    ap.add_argument("--seed", type=int, default=42)
    args = ap.parse_args()

    df = pd.read_csv(args.data_dir / "labels.csv").dropna(subset=["file", "label"])
    if "group" not in df or df["group"].isna().any():
        df["group"] = df.get("group", pd.Series(index=df.index)).fillna(df["file"])
    print(f"{len(df)} clips, classes: {df['label'].value_counts().to_dict()}")

    embedder = get_embedder(args.embedder)
    embs = embed_all(df, args.data_dir / "clips", embedder, args.out_dir / f"cache_{args.embedder}.npz")

    if args.test_source:
        test_mask = (df["source"] == args.test_source).to_numpy()
        if not test_mask.any():
            sys.exit(f"no clips with source == {args.test_source!r}")
        tr_idx, te_idx = np.where(~test_mask)[0], np.where(test_mask)[0]
    else:
        # Every class appears in the test set, and no recording is split across train/test.
        k = max(2, round(1 / args.test_size))
        sgkf = StratifiedGroupKFold(n_splits=k, shuffle=True, random_state=args.seed)
        tr_idx, te_idx = next(sgkf.split(df, df["label"], groups=df["group"]))

    labels = df["label"].to_numpy()
    X_tr, y_tr = stack([embs[i] for i in tr_idx], labels[tr_idx])
    pipe = make_pipeline(
        StandardScaler(),
        LogisticRegression(C=args.C, max_iter=5000, class_weight="balanced"),
    )
    pipe.fit(X_tr, y_tr)

    # Clip-level evaluation: average window probabilities per clip.
    classes = [str(c) for c in pipe.classes_]
    y_true, y_pred, conf = [], [], []
    for i in te_idx:
        p = pipe.predict_proba(embs[i]).mean(axis=0)
        y_true.append(labels[i])
        y_pred.append(classes[int(p.argmax())])
        conf.append(float(p.max()))
    y_true, y_pred, conf = np.array(y_true), np.array(y_pred), np.array(conf)
    sure = conf >= args.unclear_below

    report = {
        "embedder": args.embedder,
        "train_clips": int(len(tr_idx)), "test_clips": int(len(te_idx)),
        "test_source": args.test_source or "random group split",
        "accuracy": round(accuracy_score(y_true, y_pred), 4),
        "macro_f1": round(f1_score(y_true, y_pred, average="macro"), 4),
        "unclear_rate": round(float((~sure).mean()), 4),
        "accuracy_when_confident": round(float((y_true[sure] == y_pred[sure]).mean()), 4) if sure.any() else None,
        "classes": classes,
        "confusion_matrix": confusion_matrix(y_true, y_pred, labels=classes).tolist(),
        "per_class": classification_report(y_true, y_pred, labels=classes, output_dict=True, zero_division=0),
    }
    print("\n" + classification_report(y_true, y_pred, labels=classes, zero_division=0))
    print("Confusion matrix (rows = true, cols = predicted):", classes)
    for c, row in zip(classes, report["confusion_matrix"]):
        print(f"  {c:>14} {row}")
    print(f"\nAccuracy {report['accuracy']} | macro F1 {report['macro_f1']} | "
          f"unclear {report['unclear_rate']:.0%} | accuracy when confident {report['accuracy_when_confident']}")

    args.out_dir.mkdir(parents=True, exist_ok=True)
    bundle = {"pipeline": pipe, "embedder": args.embedder, "unclear_below": args.unclear_below,
              "classes": classes, "trained_at": time.strftime("%Y-%m-%dT%H:%M:%S")}
    joblib.dump(bundle, args.out_dir / f"model_{args.embedder}.joblib")
    (args.out_dir / f"report_{args.embedder}.json").write_text(json.dumps(report, indent=2))
    print(f"Saved model and report to {args.out_dir}/")


if __name__ == "__main__":
    main()
