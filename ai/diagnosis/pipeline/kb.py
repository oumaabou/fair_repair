"""The repair knowledge base: ai/knowledge-base/*.md with a small YAML header each.

Two ways to retrieve it:
  - LocalRetriever: with only 5 pages, the whole relevant text fits in the prompt.
  - AzureSearchRetriever: Azure AI Search over the same pages split into sections
    (build the index with scripts/build_search_index.py). Scales when the KB grows.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from functools import lru_cache

import yaml

from .config import KB_DIR, env


@dataclass
class KBPage:
    repair_type: str
    title: str
    body: str
    low: float
    high: float
    basis: str
    uses_sound: bool = False
    uses_photo: bool = False
    sections: dict = field(default_factory=dict)

    @property
    def median(self) -> float:
        return round((self.low + self.high) / 2)

    def section(self, name: str) -> str:
        for k, v in self.sections.items():
            if k.lower().startswith(name.lower()):
                return v
        return ""

    def questions(self) -> list[str]:
        out = []
        for line in self.section("Questions to ask").splitlines():
            m = re.match(r"\s*\d+\.\s+(.*)", line)
            if m and "[low]" not in m.group(1):
                out.append(m.group(1).strip())
        return out


def _split_sections(body: str) -> dict:
    parts = re.split(r"^## +(.+)$", body, flags=re.M)
    return {parts[i].strip(): parts[i + 1].strip() for i in range(1, len(parts) - 1, 2)}


@lru_cache
def load_kb() -> dict[str, KBPage]:
    pages = {}
    for p in sorted(KB_DIR.glob("*.md")):
        text = p.read_text(encoding="utf-8")
        if not text.startswith("---"):
            continue  # README, _template
        _, header, body = text.split("---", 2)
        h = yaml.safe_load(header)
        pr = h["default_price_range"]
        pages[h["repairType"]] = KBPage(
            repair_type=h["repairType"], title=h["title"], body=body.strip(),
            low=pr["low"], high=pr["high"], basis=pr["basis"],
            uses_sound=h.get("uses_sound", False), uses_photo=h.get("uses_photo", False),
            sections=_split_sections(body),
        )
    return pages


def condensed(page: KBPage) -> str:
    """The parts of a page the reasoning step needs (keeps the prompt short)."""
    keep = ["Symptoms", "What it sounds", "Likely causes", "Safety", "Common upsells",
            "Questions to ask", "Follow-up questions"]
    chunks = [f"### {page.title} (repairType: {page.repair_type})",
              f"Typical price: ${page.low:.0f}-${page.high:.0f} ({page.basis})"]
    for k in keep:
        s = page.section(k)
        if s:
            chunks.append(f"#### {k}\n{s}")
    return "\n".join(chunks)


class LocalRetriever:
    name = "local"

    def retrieve(self, query: str, k: int = 5) -> str:
        return "\n\n".join(condensed(p) for p in load_kb().values())


class AzureSearchRetriever:
    name = "azure_ai_search"

    def __init__(self):
        from azure.core.credentials import AzureKeyCredential
        from azure.search.documents import SearchClient
        self.client = SearchClient(env("AZURE_SEARCH_ENDPOINT"), env("AZURE_SEARCH_INDEX", "repair-kb"),
                                   AzureKeyCredential(env("AZURE_SEARCH_KEY")))

    def retrieve(self, query: str, k: int = 8) -> str:
        hits = self.client.search(search_text=query, top=k,
                                  select=["repairType", "title", "section", "content"])
        out = [f"### {h['title']} (repairType: {h['repairType']}) - {h['section']}\n{h['content']}" for h in hits]
        # Always include each page's price line, so price ranges never depend on what the search returned.
        for p in load_kb().values():
            out.append(f"Typical price for {p.repair_type}: ${p.low:.0f}-${p.high:.0f} ({p.basis})")
        return "\n\n".join(out)


def get_retriever():
    if env("AZURE_SEARCH_ENDPOINT") and env("AZURE_SEARCH_KEY"):
        return AzureSearchRetriever()
    return LocalRetriever()
