"""Pick the ONE follow-up that would help most when the diagnosis isn't confident.

Order of preference:
  1. a tap-to-answer question that separates the top two causes (cheapest for the driver);
  2. the input that matters most for the top cause and is still missing (sound for noises, photo for lights/leaks);
  3. the LLM's own suggestion;
  4. a better description.
Shape matches the app (mobile/src/types/api.ts FollowUpPrompt): {prompt, question, requestedMedia, options}.
"""
from __future__ import annotations

from .kb import load_kb

# Questions that separate two causes, with the answers the app shows as buttons.
SEPARATING = {
    frozenset({"brake_grinding", "squealing_belt"}): (
        "When does the noise happen?", ["When I press the brake", "When I start the engine", "All the time"]),
    frozenset({"squealing_belt", "battery_starter_click"}): (
        "Does the engine start?", ["Yes, it starts but squeals", "No, it only clicks", "Sometimes"]),
    frozenset({"battery_starter_click", "check_engine_light"}): (
        "Does the engine turn over when you try to start it?", ["Yes", "No, it just clicks", "It cranks slowly"]),
    frozenset({"oil_leak", "check_engine_light"}): (
        "Is there a puddle under the car, a warning light on the dashboard, or both?",
        ["A puddle", "A warning light", "Both"]),
}

BY_REPAIR_QUESTION = {
    "brake_grinding": ("Is it a high squeal or a metal grinding when you brake?", ["High squeal", "Metal grinding", "Not sure"]),
    "squealing_belt": ("Does the noise go away once the engine is warm?", ["Yes", "No", "Not sure"]),
    "battery_starter_click": ("Is it fast clicking or one single click when you try to start?", ["Fast clicking", "One click", "No sound"]),
    "check_engine_light": ("Is the engine light steady or flashing?", ["Steady", "Flashing", "Not sure"]),
    "oil_leak": ("What colour is the fluid under the car?", ["Brown or black", "Green, orange or pink", "Red", "Clear like water"]),
}


def _q(prompt, options):
    return {"prompt": prompt, "question": prompt, "requestedMedia": "question", "options": options}


def choose(scored: list[dict], have: dict, llm_missing: dict, asked: set[str]) -> dict | None:
    """have: {"audio": bool, "photo": bool, "video": bool, "text": bool}; asked: prompts already used."""
    kb = load_kb()
    top = scored[0]["repairType"] if scored else "other"
    second = scored[1]["repairType"] if len(scored) > 1 else None

    options = []
    if second and frozenset({top, second}) in SEPARATING:
        options.append(_q(*SEPARATING[frozenset({top, second})]))
    page = kb.get(top)
    if page and page.uses_sound and not have.get("audio"):
        options.append({"prompt": "Record 10 seconds of the noise with the hood open, phone about 30 cm from the engine.",
                        "question": None, "requestedMedia": "audio", "options": []})
    if page and page.uses_photo and not (have.get("photo") or have.get("video")):
        what = {"check_engine_light": "your dashboard with the engine running",
                "oil_leak": "the puddle (on white paper or cardboard if you can) and the top of the engine",
                "squealing_belt": "the belt with the hood open",
                "battery_starter_click": "the battery terminals"}.get(top, "the problem area")
        options.append({"prompt": f"Can you take a photo of {what}?", "question": None,
                        "requestedMedia": "photo", "options": []})
    if top in BY_REPAIR_QUESTION:
        options.append(_q(*BY_REPAIR_QUESTION[top]))
    m = llm_missing or {}
    if m.get("most_useful_input") not in (None, "none") and m.get("prompt"):
        media = {"description": "question"}.get(m["most_useful_input"], m["most_useful_input"])
        options.append({"prompt": m["prompt"], "question": m["prompt"] if media == "question" else None,
                        "requestedMedia": media, "options": m.get("options", [])})
    options.append(_q("Can you describe what you hear, see or smell, and when it happens?", []))

    for o in options:
        if o["prompt"] not in asked:
            return o
    return None
