#!/usr/bin/env python3
"""Write test/fixtures/align-targets.json.gz: Pronunciada target sounds of golden.json texts.

test/practice-align.test.js aligns them with the Vietify trace of the same text (S14).
Run: PRONUNCIADA_PYTHON=~/.venvs/pronunciada/bin/python python3 tools/make_align_fixture.py
"""
import gzip
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_targets import ROOT, SCORER, reexec  # noqa: E402

LANGS = ["en-us", "fr", "de", "it", "es-es"]
OUT = ROOT / "test" / "fixtures" / "align-targets.json.gz"


def main():
    reexec()
    from pronunciada.core import phones_for

    golden = json.loads((ROOT / "test" / "golden.json").read_text(encoding="utf-8"))
    rows = []
    for case in golden:
        if case["lang"] not in LANGS or case.get("error") or case.get("options"):
            continue
        try:
            target = phones_for(case["text"], SCORER[case["lang"]])
        except Exception as error:  # a text the front end refuses is not an alignment case
            print(f"skip {case['lang']} {case['text'][:40]!r}: {error}")
            continue
        words = [[p["ipa"] for s in w["syllables"] for p in s["phones"]] for w in target["words"]]
        rows.append({"lang": case["lang"], "text": case["text"], "words": words})
    OUT.write_bytes(gzip.compress(json.dumps(rows, ensure_ascii=False).encode(), mtime=0))
    print(f"{OUT.relative_to(ROOT)}: {len(rows)} texts")


if __name__ == "__main__":
    main()
