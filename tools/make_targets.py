#!/usr/bin/env python3
"""Build public/practice/<lang>.json from practice/lessons/<lang>.json.

The Pronunciada WASM scorer cannot read text, so targets are built offline with the
Python package (pinned below) and shipped as JSON.

Setup (once, outside the repos):
    python3 -m venv ~/.venvs/pronunciada
    ~/.venvs/pronunciada/bin/pip install "pronunciada[all]==1.4.1"
Run (npm run build:targets re-executes itself under $PRONUNCIADA_PYTHON if set):
    PRONUNCIADA_PYTHON=~/.venvs/pronunciada/bin/python npm run build:targets
    ... npm run build:targets -- --check      # golden test: exit 1 if committed output differs
    ... npm run build:targets -- en           # one lesson file (default: all)
"""
import argparse
import json
import os
import sys
from pathlib import Path

PINNED = "1.4.1"
NPM = "1.4.0"
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "practice" / "lessons"
OUT = ROOT / "public" / "practice"

SCORER = {
    "en-us": "en", "en-gb": "en", "fr": "fr", "de": "de", "it": "it", "ru": "ru", "ko": "ko",
    "es-es": "es", "es-419": "es", "pt-br": "pt", "ch": "zh", "ja": "ja",
}


def reexec():
    py = os.environ.get("PRONUNCIADA_PYTHON")
    if py and not os.environ.get("_MAKE_TARGETS_REEXEC"):
        os.environ["_MAKE_TARGETS_REEXEC"] = "1"
        os.execv(py, [py, *sys.argv])


def build(path):
    from pronunciada.core import phones_for

    src = json.loads(path.read_text(encoding="utf-8"))
    lang = src["lang"]
    if lang not in SCORER:
        raise SystemExit(f"{path.name}: language {lang!r} has no scorer (Hindi and pt-pt are refused)")
    scorer = SCORER[lang]
    lessons = []
    for les in src["lessons"]:
        items = [{"text": t, "target": phones_for(t, scorer)} for t in les["items"]]
        lessons.append({"id": les["id"], "record": les["record"], "title": les["title"], "items": items})
    return {"format": 1, "pronunciada": PINNED, "npm": NPM, "lang": lang, "scorer": scorer, "lessons": lessons}


def dump(obj):
    return json.dumps(obj, ensure_ascii=False, indent=1) + "\n"


def main():
    reexec()
    ap = argparse.ArgumentParser()
    ap.add_argument("names", nargs="*", help="lesson file stems (default: all)")
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    try:
        import pronunciada
    except ImportError:
        raise SystemExit("pronunciada not installed: set PRONUNCIADA_PYTHON (see docstring)")
    if pronunciada.__version__ != PINNED:
        raise SystemExit(f"pronunciada {pronunciada.__version__} installed, need {PINNED}")
    files = [SRC / f"{n}.json" for n in args.names] or sorted(SRC.glob("*.json"))
    bad = 0
    for f in files:
        out = OUT / f.name
        text = dump(build(f))
        if args.check:
            if not out.exists() or out.read_text(encoding="utf-8") != text:
                print(f"DIFFERS: {out.relative_to(ROOT)}")
                bad = 1
        else:
            OUT.mkdir(parents=True, exist_ok=True)
            out.write_text(text, encoding="utf-8")
            print(f"wrote {out.relative_to(ROOT)}")
    sys.exit(bad)


if __name__ == "__main__":
    main()
