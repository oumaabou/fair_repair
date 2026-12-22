"""Azure OpenAI wrapper with structured (JSON-schema) output, plus an offline stub for tests.

The stub is NOT a model: it is a few keyword rules so the pipeline can be tested without Azure.
Never quote numbers produced with it.
"""
from __future__ import annotations

import json
import re

from .config import REPAIR_TYPES, env

_SOURCES = ["text", "photo", "video", "followup"]

REASONING_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": ["is_car_problem", "candidates", "questions", "missing"],
    "properties": {
        "is_car_problem": {"type": "boolean"},
        "candidates": {
            "type": "array", "minItems": 1, "maxItems": 3,
            "items": {
                "type": "object", "additionalProperties": False,
                "required": ["repairType", "name", "summary", "severity", "safeToDrive", "support", "contradicts"],
                "properties": {
                    "repairType": {"type": "string", "enum": REPAIR_TYPES},
                    "name": {"type": "string"},
                    "summary": {"type": "string"},
                    "severity": {"type": "string", "enum": ["low", "medium", "high"]},
                    "safeToDrive": {"type": "boolean"},
                    "support": {"type": "array", "items": {
                        "type": "object", "additionalProperties": False,
                        "required": ["source", "detail", "strength"],
                        "properties": {
                            "source": {"type": "string", "enum": _SOURCES},
                            "detail": {"type": "string"},
                            "strength": {"type": "string", "enum": ["strong", "weak"]}}}},
                    "contradicts": {"type": "array", "items": {
                        "type": "object", "additionalProperties": False,
                        "required": ["source", "detail"],
                        "properties": {
                            "source": {"type": "string", "enum": _SOURCES},
                            "detail": {"type": "string"}}}},
                },
            },
        },
        "questions": {"type": "array", "items": {"type": "string"}},
        "missing": {
            "type": "object", "additionalProperties": False,
            "required": ["most_useful_input", "prompt", "options"],
            "properties": {
                "most_useful_input": {"type": "string",
                                      "enum": ["question", "photo", "audio", "video", "description", "none"]},
                "prompt": {"type": "string"},
                "options": {"type": "array", "items": {"type": "string"}},
            },
        },
    },
}

VISION_SCHEMA = {
    "type": "object", "additionalProperties": False,
    "required": ["images", "warning_lights", "findings"],
    "properties": {
        "images": {"type": "array", "items": {
            "type": "object", "additionalProperties": False,
            "required": ["quality", "shows"],
            "properties": {"quality": {"type": "string", "enum": ["good", "poor"]},
                           "shows": {"type": "string"}}}},
        "warning_lights": {"type": "array", "items": {"type": "string"}},
        "findings": {"type": "array", "items": {"type": "string"}},
    },
}


class AzureLLM:
    name = "azure_openai"

    def __init__(self):
        from openai import AzureOpenAI
        self.client = AzureOpenAI(azure_endpoint=env("AZURE_OPENAI_ENDPOINT"), api_key=env("AZURE_OPENAI_KEY"),
                                  api_version=env("AZURE_OPENAI_API_VERSION", "2024-10-21"))
        self.deployment = env("AZURE_OPENAI_DEPLOYMENT")
        self.vision_deployment = env("AZURE_OPENAI_VISION_DEPLOYMENT", self.deployment)

    def _json(self, messages, schema, name, deployment=None):
        resp = self.client.chat.completions.create(
            model=deployment or self.deployment, messages=messages, temperature=0,
            response_format={"type": "json_schema",
                             "json_schema": {"name": name, "schema": schema, "strict": True}})
        return json.loads(resp.choices[0].message.content)

    def reason(self, system: str, user: str) -> dict:
        return self._json([{"role": "system", "content": system}, {"role": "user", "content": user}],
                          REASONING_SCHEMA, "diagnosis")

    def describe_images(self, data_urls: list[str]) -> dict:
        content = [{"type": "text", "text": (
            "These photos/frames were taken by a driver to show a car problem. For EACH image, in order, rate "
            "its quality (poor = too blurry, dark or unrelated to judge) and say in one line what it shows. "
            "Then list any dashboard warning lights you can actually see (say whether steady or flashing if "
            "visible) and any visible car problems (leaks and fluid colour, worn or cracked parts, smoke, "
            "corrosion). Only report what you can see. Do not guess a diagnosis.")}]
        content += [{"type": "image_url", "image_url": {"url": u}} for u in data_urls]
        return self._json([{"role": "user", "content": content}], VISION_SCHEMA, "vision",
                          deployment=self.vision_deployment)


# ---------------------------------------------------------------- offline stub (tests only)

_RULES = [
    ("brake_grinding", r"brak|pedal|rotor|pads?\b", "Worn brake pads", True),
    ("squealing_belt", r"belt|squeal.*(start|cold|morning|ac\b)|cold morning|chirp", "Worn serpentine belt", True),
    ("battery_starter_click", r"click|won.?t start|jump|battery|crank", "Weak battery or failing starter", True),
    ("check_engine_light", r"engine light|check engine|cel\b|orange light|amber light", "Check-engine light", False),
    ("oil_leak", r"oil|puddle|leak|drip|spots? under", "Oil leak", False),
]


class FakeLLM:
    """Keyword rules shaped like the real model's output. For offline tests only."""
    name = "offline_stub"

    def reason(self, system: str, user: str) -> dict:
        text = user.lower()
        evidence = re.search(r"EVIDENCE\n(.*?)\n\nKNOWLEDGE", user, re.S)
        ev = evidence.group(1).lower() if evidence else text
        cands = []
        for rt, pat, name, _ in _RULES:
            hits = re.findall(pat, ev)
            if hits:
                src = "followup" if "follow-up answer" in ev and re.search(pat, ev.split("follow-up answer", 1)[1]) else "text"
                strength = "strong" if len(hits) >= 2 else "weak"
                cands.append((len(hits), {
                    "repairType": rt, "name": name, "summary": f"Matched: {', '.join(sorted(set(hits)))[:80]}",
                    "severity": "high" if rt == "brake_grinding" else "medium",
                    "safeToDrive": rt != "brake_grinding", "contradicts": [],
                    "support": [{"source": src, "detail": "keyword match", "strength": strength}]}))
        if "photo:" in ev and "warning light" in ev:
            cands.append((3, {"repairType": "check_engine_light", "name": "Check-engine light", "summary": "light in photo",
                              "severity": "medium", "safeToDrive": True, "contradicts": [],
                              "support": [{"source": "photo", "detail": "light visible", "strength": "strong"}]}))
        cands = [c for _, c in sorted(cands, key=lambda x: -x[0])][:3]
        if not cands:
            cands = [{"repairType": "other", "name": "Unclear problem", "summary": "Not enough detail",
                      "severity": "low", "safeToDrive": True, "support": [], "contradicts": []}]
        return {"is_car_problem": True, "candidates": cands,
                "questions": ["What exactly is wrong, and how do you know?", "Is this price for parts and labor together?"],
                "missing": {"most_useful_input": "description" if cands[0]["repairType"] == "other" else "none",
                            "prompt": "Can you describe what you hear or see, and when it happens?", "options": []}}

    def describe_images(self, data_urls: list[str]) -> dict:
        return {"images": [{"quality": "good", "shows": "stub"} for _ in data_urls], "warning_lights": [], "findings": []}


def get_llm():
    from .config import azure_openai_configured
    return AzureLLM() if azure_openai_configured() else None
