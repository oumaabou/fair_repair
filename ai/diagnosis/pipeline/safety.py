"""Safety rules. They run last and are NOT affected by low confidence:
if anything the driver said or showed suggests danger, the warning is shown.
Rules come from the Safety sections of the knowledge base.
"""
from __future__ import annotations

import re

RULES = [
    (r"(grind|metal).{0,40}brak|brak.{0,40}(grind|metal)|pedal.{0,30}(floor|soft|spongy)|brake (warning )?light",
     "Grinding brakes or a soft pedal can mean the brakes may fail. Don't drive until the brakes are checked."),
    (r"flash(ing)?.{0,30}(engine|check|light)|(engine|check).{0,30}light.{0,30}flash",
     "A flashing check-engine light means the engine is misfiring. Pull over and stop driving to avoid serious damage."),
    (r"oil pressure|low oil (warning|light)|large puddle|oil everywhere",
     "A low oil pressure warning or a large oil leak can destroy the engine. Stop driving and check the oil level."),
    (r"smoke|burning smell|fire",
     "Smoke or a burning smell can mean fluid is burning on hot parts. Stop and let the engine cool before driving."),
    (r"(temperature|temp|overheat).{0,40}(high|red|rising|hot)|overheat",
     "An overheating engine can be badly damaged. Pull over and turn the engine off."),
    (r"battery.{0,30}(swollen|leak|bulg)|rotten egg",
     "Don't jump-start a swollen or leaking battery, or one that smells of rotten eggs. Get help instead."),
    (r"(battery light|steering.{0,20}(heavy|hard)).{0,60}(battery light|steering.{0,20}(heavy|hard)|temperature)",
     "The belt may have broken: no battery charging, heavy steering, and the engine can overheat. Pull over and stop."),
]


def safety_warning(texts: list[str], top_cause: dict | None) -> str | None:
    blob = " ".join(t for t in texts if t).lower()
    for pattern, message in RULES:
        if re.search(pattern, blob):
            return message
    if top_cause and not top_cause.get("safeToDrive", True) and top_cause.get("confidence", 0) >= 0.3:
        return f"{top_cause['name']} can make the car unsafe to drive. Get it checked before driving."
    return None
