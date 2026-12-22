// The JS port of Pronunciada's text front-ends gives the Python targets (fixture: tools/port_check.py --write).
import test from "node:test";
import assert from "node:assert/strict";
import { compare, loadLang, readRows } from "../tools/port_check.mjs";
import { TEXT_LANGUAGES, loadFrontEnd, phonesFor } from "../public/js/practice/text/target.js";

const g2p = await loadLang("en");

for (const lang of TEXT_LANGUAGES) {
  test(`port ${lang}: every fixture text gives the Python target (corpus, tricky input, numbers, lexicon sample)`, async () => {
    const front = lang === "en" ? g2p : await loadLang(lang);
    const diffs = await compare(readRows(new URL(`fixtures/pronunciada-${lang}.jsonl.gz`, import.meta.url)), front);
    assert.equal(diffs.length, 0, JSON.stringify(diffs.slice(0, 3)).slice(0, 3000));
  });
}

test("loadFrontEnd: only the languages with a ported front-end", async () => {
  assert.deepEqual(TEXT_LANGUAGES, ["en", "fr", "es", "it", "pt", "ru", "de", "ko", "zh"]);
  await assert.rejects(loadFrontEnd("ja"), RangeError);
});

for (const name of ["en", "fr", "de", "es", "it", "pt", "ru", "ko"]) {
  test(`port ${name}: a lesson item gets the same target as the shipped lessons file`, async () => {
    const { readFileSync } = await import("node:fs");
    const { scorer, lessons } = JSON.parse(readFileSync(new URL(`../public/practice/${name}.json`, import.meta.url), "utf8"));
    const front = scorer === "en" ? g2p : await loadLang(scorer);
    for (const item of lessons.flatMap((l) => l.items)) assert.deepEqual(phonesFor(front, item.text), item.target, item.text);
  });
}

test("typed text: a route keeps any text (slashes, #, accents) and a sentence index", async () => {
  const { parseRoute, routeHash, sentencesOf } = await import("../public/js/practice/view.js");
  for (const route of [
    { language: "en-us", lesson: null, item: 1, text: "Hi / there #1 — café?" },
    { language: "en-us", lesson: "EN-101", item: 0, text: null },
    { language: "en-gb", lesson: null, item: null, text: "one" },
  ]) assert.deepEqual(parseRoute(routeHash(route)), route);
  assert.deepEqual(parseRoute("#luyen"), { language: null, lesson: null, item: null, text: null });
  assert.equal(parseRoute("#luyen=en-us/~%E0%A4"), null, "a broken escape is no route");
  assert.deepEqual(sentencesOf("Hello there. How are you?\nFine!  "), ["Hello there.", "How are you?", "Fine!"]);
});

test("typed text in a language with a text front-end but no lessons (S18)", async () => {
  const { freeText, practiceFor } = await import("../public/js/practice/view.js");
  assert.deepEqual(["en-us", "fr", "de", "es-419", "pt-br", "ru", "it", "ja", "ch", "ko", "hi"].map(freeText),
    [true, true, true, true, true, true, true, false, true, true, false]);
  assert.deepEqual(await practiceFor("fr", "Bonjour. Ça va ?"), { language: "fr", text: "Bonjour. Ça va ?", item: null });
  assert.equal(await practiceFor("ja", "konnichiwa"), null);
  assert.deepEqual(await practiceFor("ko", "\u1102\u1166"), { language: "ko", text: "네", item: 0 }, "loose jamo are put together");
});
