"""Questions to ask the mechanic, grounded in the knowledge base, always ending with the fair-price line."""
from __future__ import annotations

from .kb import load_kb

GENERIC = [
    "What exactly is wrong, and can you show me?",
    "What tests did you do to confirm it?",
    "Is the diagnosis fee included in the repair price or separate?",
    "Is this price for parts and labor together?",
    "Can you put the quote in writing before you start?",
]


def fair_price_hint(repair_type: str) -> dict | None:
    """Knowledge-base fallback. The backend replaces it with real local quotes when it has them."""
    page = load_kb().get(repair_type)
    if not page:
        return None
    return {"low": page.low, "high": page.high, "median": page.median, "quoteCount": 0, "currency": "USD"}


def build_questions(repair_type: str, llm_questions: list[str], confident: bool) -> list[str]:
    page = load_kb().get(repair_type)
    if confident and page:
        base = [q for q in llm_questions if q and "[low]" not in q][:5] or page.questions()[:5]
    else:
        base = GENERIC[:4]
    price = fair_price_hint(repair_type) if confident else None
    if price:
        base.append(f"I've seen this usually costs about ${price['low']:.0f} to ${price['high']:.0f}. "
                    f"What's included in your price?")
    seen, out = set(), []
    for q in base:
        k = q.strip().lower()
        if k not in seen:
            seen.add(k)
            out.append(q.strip())
    return out[:6]
