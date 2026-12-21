// S14: Pronunciada sounds aligned to the Vietify trace, to colour the map lines by syllable.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { textToVietifyTrace } from "../public/js/api.js";
import { markOf, soundsOf, syllablesOf, unitProbs } from "../public/js/practice/align.js";
import { getEngine } from "./helpers.js";

const engine = await getEngine();
// Pronunciada targets of golden.json texts (tools/make_align_fixture.py)
const rows = JSON.parse(gunzipSync(readFileSync(new URL("./fixtures/align-targets.json.gz", import.meta.url))));

const resultOf = (words, low = []) => ({
  words: words.map((phones, w) => ({ phones: phones.map((ipa, k) => ({ ipa, prob: low.some(([a, b]) => a === w && b === k) ? 0.1 : 0.9 })) })),
});

test("soundsOf drops length and modifiers, keeps nasality, splits clusters and ligatures", () => {
  assert.deepEqual(soundsOf("iː"), ["i"]);
  assert.deepEqual(soundsOf("tʰ"), ["t"]);
  assert.deepEqual(soundsOf("ɔ̃"), ["ɔ̃"]);
  assert.deepEqual(soundsOf("tɹ"), ["t", "ɹ"]);
  assert.deepEqual(soundsOf("ʦ"), ["t", "s"]);
  assert.deepEqual(soundsOf("ɡʁ"), ["ɡ", "ɹ"]);
});

test("think three: a weak θ marks the syllables spelled from it, the rest pass", () => {
  const trace = textToVietifyTrace("think three", "en-us", engine);
  const probs = unitProbs(resultOf([["θ", "ɪ", "ŋ", "k"], ["θ", "ɹ", "i"]], [[1, 0]]), trace.ipa.units);
  const marks = syllablesOf(trace.native).filter((s) => !s.sep).map((s) => [s.t, markOf(s.keys, probs)]);
  assert.deepEqual(marks, [["thinh", "ok"], ["cơ", "ok"], ["thơ", "bad"], ["ri", "ok"]]);
});

test("syllablesOf keeps close-spelling marks inside a syllable and an added vowel adds no unit", () => {
  const column = { parts: [{ t: "ch'", keys: ["a"] }, { t: "īnh", keys: ["b"] }, { t: " ", keys: [] }, { t: "x", keys: ["c"] }, { t: "ơ", keys: ["c"], epen: true }, { t: ",", keys: [] }] };
  assert.deepEqual(syllablesOf(column), [{ t: "ch'īnh", keys: ["a", "b"] }, { t: " ", sep: true }, { t: "xơ", keys: ["c"] }, { t: ",", sep: true }]);
  assert.equal(markOf(["a", "b"], new Map([["a", 0.9], ["b", 0.2]])), "bad");
  assert.equal(markOf(["z"], new Map()), null);
});

// A weak sound must land on a unit with the same sound. Misses are mostly two readings of one sound
// (ə vs ʌ, eː vs ə, ʁ vs devoiced x), not misalignments. Rates measured 2026-12-21: de 0.88,
// en-us 0.90, es-es 0.89, fr 0.92, it 0.95.
for (const [lang, cases] of Object.entries(Object.groupBy(rows, (row) => row.lang))) {
  test(`alignment on golden texts: ${lang} (${cases.length} texts)`, () => {
    let n = 0;
    let same = 0;
    let lost = 0;
    for (const row of cases) {
      const { units } = textToVietifyTrace(row.text, row.lang, engine).ipa;
      row.words.forEach((phones, w) => phones.forEach((ipa, k) => {
        const probs = unitProbs(resultOf(row.words, [[w, k]]), units);
        const low = units.filter((unit) => probs.get(unit.key) < 0.5);
        n++;
        if (!low.length) lost++;
        else if (low.some((unit) => soundsOf(unit.norm).some((sound) => soundsOf(ipa).includes(sound)))) same++;
      }));
    }
    assert.ok(same / n >= 0.85, `${lang}: ${same}/${n} weak sounds on the same sound`);
    assert.ok(lost / n <= 0.05, `${lang}: ${lost}/${n} weak sounds on no unit`);
  });
}
