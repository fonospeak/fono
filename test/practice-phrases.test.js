import { test } from "node:test";
import assert from "node:assert/strict";

import { PHRASES_KEY, failRate, phraseKey, phrasePassed, pickItems, readPhrases, recordPhrase, summary } from "../public/js/practice/phrases.js";

const marks = (n, failed = 0) => Array.from({ length: n }, (_, i) => ({ pass: i >= failed, omitted: false }));

function seeded(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

test("a phrase passes with at most one failed word in five", () => {
  for (const [words, failed, passed] of [[1, 0, true], [1, 1, false], [4, 0, true], [4, 1, false], [5, 1, true], [5, 2, false], [10, 2, true], [10, 3, false], [0, 0, false]]) {
    assert.equal(phrasePassed(marks(words, failed)), passed, `${failed} of ${words} failed`);
  }
});

test("an unheard word fails the phrase however long it is", () => {
  const unheard = marks(10);
  unheard[3] = { pass: false, omitted: true };
  assert.equal(phrasePassed(unheard), false);
});

test("phraseKey ignores composition and spacing", () => {
  assert.equal(phraseKey("  cafe\u0301 \n\t au  lait "), "caf\u00e9 au lait");
});

test("readPhrases gives {} for missing or broken data", () => {
  for (const stored of [null, "{", "3", "[]", "null"]) assert.deepEqual(readPhrases({ get: () => stored }), {}, String(stored));
  assert.deepEqual(readPhrases({ get: (key) => (key === PHRASES_KEY ? '{"fr":{}}' : null) }), { fr: {} });
});

test("recordPhrase counts each outcome without changing its input", () => {
  const empty = Object.freeze({});
  let stats = recordPhrase(empty, "fr", " Bonjour ", "fail", 1);
  const afterFail = structuredClone(stats);
  stats = recordPhrase(recordPhrase(stats, "fr", "Bonjour", "pass", 2), "fr", "Bonjour", "skip", 3);
  assert.deepEqual(stats.fr.Bonjour, { pass: 1, fail: 1, skip: 1, last: 3 });
  assert.deepEqual(afterFail, { fr: { Bonjour: { pass: 0, fail: 1, skip: 0, last: 1 } } });
});

test("a take where nothing was heard leaves the counts alone", () => {
  const stats = { fr: { Bonjour: { pass: 1, fail: 0, skip: 0, last: 1 } } };
  assert.equal(recordPhrase(stats, "fr", "Bonjour", null, 2), stats);
});

test("failRate is null until the phrase is scored", () => {
  assert.equal(failRate(undefined), null);
  assert.equal(failRate({ pass: 0, fail: 0, skip: 2 }), null);
  assert.equal(failRate({ pass: 3, fail: 1, skip: 5 }), 0.25);
});

test("pickItems never repeats a phrase and returns at most what there is", () => {
  const items = ["a", "b", "c", "a "].map((text) => ({ text }));
  const picked = pickItems(items, {}, 10, seeded(1));
  assert.deepEqual(picked.map((item) => phraseKey(item.text)).sort(), ["a", "b", "c"]);
  assert.equal(pickItems(items, {}, 2, seeded(1)).length, 2);
});

test("pickItems prefers phrases that fail or are skipped", () => {
  const items = ["known", "failing", "skipped"].map((text) => ({ text }));
  const stats = { known: { pass: 8, fail: 0, skip: 0 }, failing: { pass: 0, fail: 5, skip: 0 }, skipped: { pass: 0, fail: 0, skip: 5 } };
  const first = { known: 0, failing: 0, skipped: 0 };
  const rand = seeded(7);
  for (let i = 0; i < 500; i++) first[pickItems(items, stats, 1, rand)[0].text]++;
  assert.ok(first.failing > 3 * first.known && first.skipped > 3 * first.known, JSON.stringify(first));
});

test("summary counts outcomes and names the hardest phrases", () => {
  const entries = [["a", 0, "pass"], ["b", 1, "pass"], ["c", 3, "skip"], ["d", 0, "skip"], ["e", 2, null], ["f", 0, null]]
    .map(([item, fails, outcome]) => ({ item, fails, outcome }));
  assert.deepEqual(summary(entries), { total: 6, first: 1, later: 1, skipped: 2, left: 2, unpassed: ["c", "d", "e", "f"], hardest: ["c", "e", "b"] });
});

test("a phrase named like a property every object has is counted as any other", () => {
  const stats = recordPhrase({}, "en", "constructor", "fail", 1);
  assert.deepEqual(stats.en.constructor, { pass: 0, fail: 1, skip: 0, last: 1 });
});
