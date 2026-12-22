"""Run ai/eval/scenarios.csv through the diagnosis pipeline and score it.

  python scripts/run_eval.py                 # real Azure OpenAI (needs the env vars)
  python scripts/run_eval.py --append        # also add a row to ai/eval/results.md
  python scripts/run_eval.py --offline       # keyword stub: checks the plumbing only, numbers mean nothing

Scored on text-only scenarios (has_audio / has_photo columns are for later, with sample files).
  - top-3 hit: the expected repairType is among the returned causes
  - top-1 hit: it is the first cause
  - status match: confidenceStatus equals expected_status (only rows that set one)
  - confident-and-correct: of the rows marked "confident", how many have the right top cause
    (this is the honest-mode number: it should be at least `confident_min` in thresholds.yaml)
"""
import argparse
import csv
import datetime as dt
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from pipeline.diagnose import Deps, diagnose  # noqa: E402
from pipeline.kb import LocalRetriever  # noqa: E402
from pipeline.llm import FakeLLM  # noqa: E402

EVAL = ROOT.parent / "eval"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--offline", action="store_true")
    ap.add_argument("--append", action="store_true")
    ap.add_argument("--note", default="")
    args = ap.parse_args()

    deps = Deps(llm=FakeLLM(), retriever=LocalRetriever()) if args.offline else Deps.from_env()
    rows = list(csv.DictReader((EVAL / "scenarios.csv").open(encoding="utf-8")))
    n = top1 = top3 = st_n = st_ok = conf_n = conf_ok = 0
    print(f"{'id':5} {'expected':22} {'got':22} {'status':12} {'exp status':12} top3")
    for r in rows:
        if r.get("has_audio") == "yes" or r.get("has_photo") == "yes":
            continue  # needs sample media; add later
        res = diagnose({"reportId": r["id"], "text": r["description"]}, deps)
        got = [c["name"] for c in res["causes"]]
        types = [res["repairType"]] + [s[0] for s in res["_meta"]["scores"][1:3]]
        exp = r["expected_repair_type"] or "other"
        hit3 = exp in types
        hit1 = types[0] == exp
        n += 1
        top1 += hit1
        top3 += hit3
        if r.get("expected_status"):
            st_n += 1
            st_ok += res["confidenceStatus"] == r["expected_status"]
        if res["confidenceStatus"] == "confident":
            conf_n += 1
            conf_ok += hit1
        print(f"{r['id']:5} {exp:22} {types[0]:22} {res['confidenceStatus']:12} {r.get('expected_status',''):12} "
              f"{'Y' if hit3 else 'n'}  {got[0][:40]}")

    pct = lambda a, b: f"{a / b:.0%}" if b else "n/a"
    summary = (f"top-1 {pct(top1, n)}, top-3 {pct(top3, n)}, status match {pct(st_ok, st_n)} ({st_n} rows), "
               f"confident-and-correct {pct(conf_ok, conf_n)} ({conf_n} confident)")
    print(f"\n{n} text scenarios: {summary}")
    if args.offline:
        print("OFFLINE STUB: these numbers only show the plumbing works. Do not log or quote them.")
    elif args.append:
        line = (f"| {dt.date.today()} | {args.note or 'Diagnosis run'} | {n} text scenarios | "
                f"top-1 {pct(top1, n)}, top-3 {pct(top3, n)} | {pct(conf_ok, conf_n)} ({conf_n}) | "
                f"status match {pct(st_ok, st_n)} |\n")
        results = EVAL / "results.md"
        text = results.read_text(encoding="utf-8")
        marker = "## Diagnosis (LLM) results"
        head, _, tail = text.partition(marker)
        lines = tail.splitlines(keepends=True)
        # insert after the table header (marker line, blank, header, separator)
        idx = next((i for i, l in enumerate(lines) if l.startswith("| ---")), len(lines) - 1) + 1
        lines.insert(idx, line)
        results.write_text(head + marker + "".join(lines), encoding="utf-8")
        print(f"Appended to {results}")


if __name__ == "__main__":
    main()
