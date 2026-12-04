"""Shared audio helpers for training and scoring the Fair Repair sound model.

Pipeline: load audio -> mono 16 kHz -> cut into windows -> one embedding per window
-> classifier gives probabilities per window -> average them per clip.

Two embedders:
  - "mfcc": fast, no download, runs anywhere. Good first baseline.
  - "ast":  pretrained Audio Spectrogram Transformer (AudioSet). Stronger, needs
            `pip install torch transformers` and downloads the model once.
"""
from __future__ import annotations

import numpy as np
import librosa

SR = 16_000
WINDOW_S = 3.0
HOP_S = 1.5
MIN_RMS = 1e-3  # windows quieter than this are treated as silence and skipped

# The labels our model predicts (see README). "unclear" is decided at inference, not trained.
LABELS = ["brake_noise", "belt_squeal", "starter_click", "normal"]


def load_audio(path_or_bytes) -> np.ndarray:
    """Load any audio file (or bytes-like object) as mono float32 at 16 kHz."""
    y, _ = librosa.load(path_or_bytes, sr=SR, mono=True)
    if y.size == 0:
        raise ValueError("empty audio")
    peak = np.max(np.abs(y))
    return (y / peak).astype(np.float32) if peak > 0 else y


def windows(y: np.ndarray, window_s: float = WINDOW_S, hop_s: float = HOP_S) -> list[np.ndarray]:
    """Cut a clip into overlapping windows. Short clips are padded to one window."""
    win, hop = int(window_s * SR), int(hop_s * SR)
    if len(y) <= win:
        # Short clip: repeat it to fill one window (better than padding with silence,
        # which distorts the statistics of steady sounds like idle or a squeal).
        return [np.tile(y, int(np.ceil(win / len(y))))[:win]]
    out = []
    for start in range(0, len(y) - win + 1, hop):
        w = y[start:start + win]
        if np.sqrt(np.mean(w ** 2)) >= MIN_RMS:
            out.append(w)
    return out or [y[:win]]


class MfccEmbedder:
    name = "mfcc"

    def embed(self, w: np.ndarray) -> np.ndarray:
        mfcc = librosa.feature.mfcc(y=w, sr=SR, n_mfcc=40)
        delta = librosa.feature.delta(mfcc)
        mel = librosa.power_to_db(librosa.feature.melspectrogram(y=w, sr=SR, n_mels=64))
        extra = np.vstack([
            librosa.feature.spectral_centroid(y=w, sr=SR),
            librosa.feature.spectral_bandwidth(y=w, sr=SR),
            librosa.feature.spectral_rolloff(y=w, sr=SR),
            librosa.feature.zero_crossing_rate(w),
            librosa.feature.rms(y=w),
        ])
        feats = [mfcc, delta, mel, extra]
        return np.concatenate([np.r_[f.mean(axis=1), f.std(axis=1)] for f in feats]).astype(np.float32)


class AstEmbedder:
    """Mean-pooled hidden states of a pretrained AudioSet transformer."""
    name = "ast"
    MODEL_ID = "MIT/ast-finetuned-audioset-10-10-0.4593"

    def __init__(self):
        import torch
        from transformers import ASTFeatureExtractor, ASTModel
        self.torch = torch
        self.fe = ASTFeatureExtractor.from_pretrained(self.MODEL_ID)
        self.model = ASTModel.from_pretrained(self.MODEL_ID).eval()

    def embed(self, w: np.ndarray) -> np.ndarray:
        inputs = self.fe(w, sampling_rate=SR, return_tensors="pt")
        with self.torch.no_grad():
            h = self.model(**inputs).last_hidden_state
        return h.mean(dim=1).squeeze(0).numpy().astype(np.float32)


def get_embedder(name: str):
    if name == "mfcc":
        return MfccEmbedder()
    if name == "ast":
        return AstEmbedder()
    raise ValueError(f"unknown embedder {name!r} (use 'mfcc' or 'ast')")


def clip_embeddings(path_or_bytes, embedder) -> np.ndarray:
    """All window embeddings for one clip: shape (n_windows, dim)."""
    return np.stack([embedder.embed(w) for w in windows(load_audio(path_or_bytes))])


def predict_clip(model_bundle: dict, path_or_bytes, embedder=None) -> dict:
    """Probabilities for one clip, averaged over its windows, plus the unclear decision."""
    embedder = embedder or get_embedder(model_bundle["embedder"])
    X = clip_embeddings(path_or_bytes, embedder)
    probs = model_bundle["pipeline"].predict_proba(X).mean(axis=0)
    classes = [str(c) for c in model_bundle["pipeline"].classes_]
    scores = {c: round(float(p), 4) for c, p in zip(classes, probs)}
    top = max(scores, key=scores.get)
    unclear = scores[top] < model_bundle.get("unclear_below", 0.5)
    return {
        "label": "unclear" if unclear else top,
        "topLabel": top,
        "confidence": scores[top],
        "scores": scores,
        "windows": int(X.shape[0]),
    }
