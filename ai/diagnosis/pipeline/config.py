from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

import yaml

DIAG_DIR = Path(__file__).resolve().parents[1]
AI_DIR = DIAG_DIR.parent
KB_DIR = Path(os.environ.get("KB_DIR", AI_DIR / "knowledge-base"))

REPAIR_TYPES = ["brake_grinding", "squealing_belt", "battery_starter_click",
                "check_engine_light", "oil_leak", "other"]

# Sound model label -> repairType (see ai/sound-model/README.md)
SOUND_LABEL_TO_REPAIR = {
    "brake_noise": "brake_grinding",
    "belt_squeal": "squealing_belt",
    "starter_click": "battery_starter_click",
}

DISCLAIMER = ("This is an AI-assisted estimate, not a certified inspection. "
              "Confirm all findings with a licensed mechanic before approving work.")


@lru_cache
def thresholds() -> dict:
    return yaml.safe_load((DIAG_DIR / "config" / "thresholds.yaml").read_text())


def env(name: str, default: str | None = None) -> str | None:
    v = os.environ.get(name, default)
    return v if v else default


def azure_openai_configured() -> bool:
    return all(env(k) for k in ("AZURE_OPENAI_ENDPOINT", "AZURE_OPENAI_KEY", "AZURE_OPENAI_DEPLOYMENT"))
