"""Make fake clips to smoke-test the pipeline before real data arrives. NOT training data.

  python train/make_synthetic.py --out /tmp/synth --n 12
  python train/prepare.py --src /tmp/synth --source synthetic --map identity --licence "synthetic test"
"""
import argparse
from pathlib import Path

import numpy as np
import soundfile as sf

SR = 16_000


def engine(t, rng):
    f = rng.uniform(25, 40)  # idle rumble
    return 0.5 * np.sin(2 * np.pi * f * t) + 0.2 * np.sin(2 * np.pi * 2 * f * t) + 0.05 * rng.standard_normal(t.size)


def make(label, rng, dur=6.0):
    t = np.arange(int(dur * SR)) / SR
    y = engine(t, rng)
    if label == "belt_squeal":
        y += 0.4 * np.sin(2 * np.pi * rng.uniform(2500, 3500) * t) * (1 + 0.3 * np.sin(2 * np.pi * 3 * t))
    elif label == "brake_noise":
        y += 0.3 * rng.standard_normal(t.size) * (np.sin(2 * np.pi * 0.5 * t) > 0)
    elif label == "starter_click":
        y = 0.02 * rng.standard_normal(t.size)
        for c in np.arange(0.2, dur, rng.uniform(0.08, 0.15)):
            i = int(c * SR)
            y[i:i + 80] += rng.uniform(0.6, 1.0)
    return y / np.max(np.abs(y))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--n", type=int, default=12)
    args = ap.parse_args()
    rng = np.random.default_rng(0)
    for label in ["brake_noise", "belt_squeal", "starter_click", "normal"]:
        d = args.out / label
        d.mkdir(parents=True, exist_ok=True)
        for i in range(args.n):
            sf.write(d / f"{label}_{i:03d}.wav", make(label, rng), SR)
    print(f"wrote {4 * args.n} clips to {args.out}")


if __name__ == "__main__":
    main()
