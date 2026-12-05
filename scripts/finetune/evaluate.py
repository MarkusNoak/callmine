"""
Jämför två uppsättningar analyser av samma samtal, till exempel den egna
modellen mot Claude på utelämnade samtal. Bara standardbiblioteket.

    python -I scripts/finetune/evaluate.py --reference claude.jsonl --candidate egen.jsonl

Båda filerna har en rad per samtal: {"input": ..., "output": <analys>, "meta": {"call_id": ...}}
(samma form som exporten). Referensen är facit: Claude rättad med återkoppling och
utfall, som exporten skriver den. Kandidaten är den egna modellens analys av samma input.
"""

import argparse
import json
import re
import statistics
from collections import Counter


def load(path):
    with open(path, encoding="utf-8") as f:
        return {r["meta"]["call_id"]: r for r in (json.loads(l) for l in f if l.strip())}


def norm(s):
    return re.sub(r"\s+", " ", s.lower()).strip(" .,!?\"'”")


def signal_f1(ref, cand):
    r, c = Counter(s["type"] for s in ref), Counter(s["type"] for s in cand)
    hit = sum((r & c).values())
    if not r and not c:
        return 1.0
    p = hit / sum(c.values()) if c else 0.0
    rec = hit / sum(r.values()) if r else 0.0
    return 0.0 if p + rec == 0 else 2 * p * rec / (p + rec)


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--reference", required=True)
    a.add_argument("--candidate", required=True)
    args = a.parse_args()
    ref, cand = load(args.reference), load(args.candidate)
    ids = sorted(set(ref) & set(cand))
    if not ids:
        raise SystemExit("Inga gemensamma samtal (meta.call_id).")

    f1, lead, outcome, score_err, value_err, verbatim, n_quotes = [], 0, 0, [], [], 0, 0
    for i in ids:
        r, c = ref[i]["output"], cand[i]["output"]
        transcript = norm(cand[i].get("input") or ref[i].get("input") or "")
        f1.append(signal_f1(r["signals"], c["signals"]))
        lead += r["is_lead"] == c["is_lead"]
        outcome += r["outcome"] == c["outcome"]
        score_err.append(abs(r["score"] - c["score"]))
        if r["estimated_value_sek"] > 0:
            value_err.append(abs(c["estimated_value_sek"] - r["estimated_value_sek"]) / r["estimated_value_sek"])
        for s in c["signals"]:
            n_quotes += 1
            verbatim += norm(s["quote"]) in transcript

    n = len(ids)
    print(f"Samtal: {n}")
    print(f"Signaltyper, F1 i snitt: {statistics.mean(f1):.2f}")
    print(f"is_lead lika: {lead}/{n}")
    print(f"Utfall lika: {outcome}/{n}")
    print(f"Poäng, medelavvikelse: {statistics.mean(score_err):.1f} enheter")
    if value_err:
        print(f"Värde, median relativ avvikelse: {statistics.median(value_err) * 100:.0f} % ({len(value_err)} samtal med värde i facit)")
    if n_quotes:
        print(f"Citat som finns ordagrant i transkriptet: {verbatim}/{n_quotes}")


if __name__ == "__main__":
    main()
