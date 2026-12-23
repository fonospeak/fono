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
    ... npm run build:targets -- --lists      # practice/lists/*.tsv -> public/practice/lists/ (with --check too)
"""
import argparse
import json
import os
import re
import sys
import unicodedata
from pathlib import Path

PINNED = "1.4.1"
NPM = "1.4.0"
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "practice" / "lessons"
OUT = ROOT / "public" / "practice"
LISTS_SRC = ROOT / "practice" / "lists"
LISTS_OUT = OUT / "lists"
MAX_PHRASE = 200  # as public/js/practice/lists.js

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


HEADER = re.compile(r"#([a-z ]+):(.*)", re.I)
# a cell is quoted (Anki does it) only when its closing quote ends it, else the quote is part of the text
QUOTED = re.compile(r'"([^"]*(?:""[^"]*)*)"(?=\t|\n|\Z)')
PLAIN = re.compile(r"[^\t\n]*")
MARKUP = re.compile(r"</?[a-z][^<>]*>|<!--|\[sound:|&(#\d+|#x[\da-f]+|[a-z]+);|\{\{c\d+::", re.I)


def rows_of(body, first_line):
    """(line number, cells) of each row of a tab-separated text."""
    at, line = 0, first_line
    while at < len(body):
        start, row = line, []
        while True:
            quoted = QUOTED.match(body, at)
            match = quoted or PLAIN.match(body, at)
            row.append(quoted[1].replace('""', '"') if quoted else match[0])
            line += match[0].count("\n")
            at = match.end() + 1
            if body[match.end() : at] != "\t":
                break
        line += 1
        yield start, row


def read_list(path):
    """{language, title, source, rows: [(line number, phrase, meaning, tags)]} of a list file; stops at its first mistake."""

    def stop(line, problem):
        raise SystemExit(f"{path.relative_to(ROOT)}:{line}: {problem}")

    name = path.stem
    # "my-..." is a learner's own list, "new" the editor (public/js/practice/game.js)
    if not re.fullmatch(r"[a-z0-9-]+", name) or name.startswith("my-") or name == "new":
        stop(1, 'file name must be of a-z, 0-9 and "-", not start with "my-", not be "new"')
    try:
        lines = path.read_text(encoding="utf-8-sig").split("\n")
    except UnicodeDecodeError as error:
        stop(error.object[: error.start].count(b"\n") + 1, "not UTF-8")
    header, at = {}, 0
    while at < len(lines):
        match = HEADER.fullmatch(lines[at])
        if match:
            header[match[1].lower()] = (at + 1, match[2].strip())
        elif lines[at].strip():
            break
        at += 1
    for key in ("language", "title"):
        if not header.get(key, (0, ""))[1]:
            stop(1, f"no #{key}: line at the top")
    line, language = header["language"]
    if language not in SCORER:
        stop(line, f"language {language!r} has no scorer")
    line, separator = header.get("separator", (0, "tab"))
    if separator.lower() != "tab":
        stop(line, "columns must be separated by tabs")
    # the columns Anki adds when asked to: they are neither phrase nor meaning
    extra = {int(header[k][1]) - 1 for k in ("guid column", "notetype column", "deck column", "tags column") if k in header}
    tags_at = int(header["tags column"][1]) - 1 if "tags column" in header else None
    rows, seen = [], set()
    for line, row in rows_of("\n".join(lines[at:]), at + 1):
        if not any(cell.strip() for cell in row):
            continue
        cells = [cell for i, cell in enumerate(row) if i not in extra] + ["", ""]
        if any(MARKUP.search(cell) for cell in cells[:2]):
            stop(line, "HTML, [sound:] or cloze marks: export from Anki without HTML and media")
        text, vi = (" ".join(unicodedata.normalize("NFC", cell).split()) for cell in cells[:2])
        if not text:
            stop(line, "empty phrase")
        if len(text) > MAX_PHRASE:
            stop(line, f"phrase over {MAX_PHRASE} characters")
        if text in seen:
            stop(line, "repeated phrase")
        seen.add(text)
        tags = row[tags_at].split() if tags_at is not None and tags_at < len(row) else []
        rows.append((line, text, vi, tags))
    if not rows:
        stop(at + 1, "no phrase")
    return {"language": language, "title": header["title"][1], "source": header.get("source", (0, ""))[1], "rows": rows}


# What most words, syllables and sounds of a target have: a list file leaves it out and shipped.js#fullTarget puts it back.
WORD = {"alternatives": [], "uncertain": False, "oov": False}
SYLLABLE = {"text": "", "stress": None, "tone": None, "tone_lexical": None, "tone_alts": []}
PHONE = {"nucleus": False, "alts": [], "tense": None, "length": None}


def slim(target):
    def without(usual, obj):
        if not usual.keys() <= obj.keys():
            raise SystemExit(f"target without {usual.keys() - obj.keys()}: change slim() and shipped.js#fullTarget")
        return {k: v for k, v in obj.items() if k not in usual or json.dumps(v) != json.dumps(usual[k])}

    return {"words": [without(WORD, word) | {"syllables": [
        without(SYLLABLE, syllable) | {"phones": [without(PHONE, phone) for phone in syllable["phones"]]}
        for syllable in word["syllables"]]} for word in target["words"]]}


def build_list(path):
    from pronunciada.core import phones_for

    src = read_list(path)
    scorer = SCORER[src["language"]]
    items = []
    for line, text, vi, tags in src["rows"]:
        target = phones_for(text, scorer)
        if not target["words"] or target["warnings"]:
            raise SystemExit(f"{path.relative_to(ROOT)}:{line}: cannot be scored {target['warnings']}")
        items.append({"text": text, "vi": vi, **({"tags": tags} if tags else {}), "target": slim(target)})
    head = {"format": 2, "pronunciada": PINNED, "npm": NPM, "id": path.stem, "language": src["language"], "scorer": scorer}
    return {**head, "title": src["title"], "source": src["source"], "items": items}


def build_lists():
    """{output path: text} of every list and their index."""
    lists = [build_list(path) for path in sorted(LISTS_SRC.glob("*.tsv"))]
    index = [{**{k: d[k] for k in ("id", "language", "title")}, "count": len(d["items"]), "source": d["source"]} for d in lists]
    index.sort(key=lambda d: (d["language"], d["title"]))
    compact = lambda obj: json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n"
    return {LISTS_OUT / f"{d['id']}.json": compact(d) for d in lists} | {LISTS_OUT / "index.json": compact(index)}


def emit(outputs, check):
    """Writes the files, or with `check` reports those that differ; 1 if any does."""
    bad = 0
    for out, text in outputs.items():
        if check:
            if not out.exists() or out.read_text(encoding="utf-8") != text:
                print(f"DIFFERS: {out.relative_to(ROOT)}")
                bad = 1
        else:
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_text(text, encoding="utf-8")
            print(f"wrote {out.relative_to(ROOT)}")
    return bad


def dump(obj):
    return json.dumps(obj, ensure_ascii=False, indent=1) + "\n"


def main():
    reexec()
    ap = argparse.ArgumentParser()
    ap.add_argument("names", nargs="*", help="lesson file stems (default: all)")
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--lists", action="store_true", help="the phrase lists instead of the lessons")
    args = ap.parse_args()
    try:
        import pronunciada
    except ImportError:
        raise SystemExit("pronunciada not installed: set PRONUNCIADA_PYTHON (see docstring)")
    if pronunciada.__version__ != PINNED:
        raise SystemExit(f"pronunciada {pronunciada.__version__} installed, need {PINNED}")
    if args.lists:
        if args.names:
            ap.error("--lists builds every list")
        outputs = build_lists()
        bad = emit(outputs, args.check)
        for out in sorted(set(LISTS_OUT.glob("*.json")) - set(outputs)):  # their .tsv is gone
            if args.check:
                print(f"DIFFERS: {out.relative_to(ROOT)}")
                bad = 1
            else:
                out.unlink()
                print(f"removed {out.relative_to(ROOT)}")
    else:
        # from-en/: the lessons of English speakers
        files = [SRC / f"{n}.json" for n in args.names] or sorted([*SRC.glob("*.json"), *SRC.glob("from-en/*.json")])
        bad = emit({OUT / f.relative_to(SRC): dump(build(f)) for f in files}, args.check)
    sys.exit(bad)


if __name__ == "__main__":
    main()
