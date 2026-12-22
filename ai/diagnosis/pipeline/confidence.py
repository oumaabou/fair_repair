"""Confidence is computed HERE, from the evidence, never copied from the LLM.

For each candidate cause:
  - each source (text, photo, video, follow-up, sound) contributes its strongest piece of evidence,
    worth a fixed amount set in thresholds.yaml (the LLM only says "strong" or "weak");
  - the sound model contributes its real probability for that repairType;
  - sources combine as 1 - prod(1 - s), so independent evidence adds up but never reaches 1;
  - one source alone is capped at `single_source_cap`;
  - each contradiction multiplies the score by `contradiction_factor`.
Then the status: confident / needs_more / inconclusive.
"""
from __future__ import annotations

from .config import SOUND_LABEL_TO_REPAIR, thresholds


def score_candidates(candidates: list[dict], sound: dict | None, photo_usable: bool) -> list[dict]:
    t = thresholds()
    sound_scores = {}
    p_normal = 0.0
    if sound and sound.get("scores") and sound.get("label") != "unclear":
        for label, p in sound["scores"].items():
            if label in SOUND_LABEL_TO_REPAIR:
                sound_scores[SOUND_LABEL_TO_REPAIR[label]] = float(p)
        p_normal = float(sound["scores"].get("normal", 0.0))

    scored = []
    for c in candidates:
        per_source = {}
        for s in c.get("support", []):
            src = s["source"]
            if src in ("photo", "video") and not photo_usable:
                continue
            val = t["strength"].get(src, {}).get(s["strength"], 0.0)
            per_source[src] = max(per_source.get(src, 0.0), val)
        if c["repairType"] in sound_scores and sound_scores[c["repairType"]] >= t["sound"]["unclear_below"]:
            per_source["sound"] = sound_scores[c["repairType"]]

        conf = 1.0
        for v in per_source.values():
            conf *= (1.0 - v)
        conf = 1.0 - conf if per_source else 0.0
        if len(per_source) == 1:
            conf = min(conf, t["single_source_cap"])
        for _ in c.get("contradicts", []):
            conf *= t["contradiction_factor"]
        if p_normal and c["repairType"] in SOUND_LABEL_TO_REPAIR.values():
            conf *= 1.0 - t["sound"]["normal_penalty"] * p_normal
        if c["repairType"] == "other":
            conf = min(conf, t["needs_more_min"])  # "something else" is never a confident answer
        scored.append({**c, "confidence": round(conf, 2), "sources": sorted(per_source)})
    scored.sort(key=lambda c: -c["confidence"])
    return scored


def decide_status(scored: list[dict], rounds_done: int, can_ask_more: bool) -> str:
    t = thresholds()
    top = scored[0]["confidence"] if scored else 0.0
    second = scored[1]["confidence"] if len(scored) > 1 else 0.0
    if top >= t["confident_min"] and top - second >= t["min_margin"]:
        return "confident"
    if rounds_done >= t["max_follow_up_rounds"] or not can_ask_more:
        return "inconclusive"
    return "needs_more"
