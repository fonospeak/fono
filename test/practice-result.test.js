// Reading a Pronunciada result on the Vietify map: passed words, the weakest sound, its guide record.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { recordsForPhone, soundPassed, targetPhones, vietifySymbols, weakestPhone, wordMarks } from "../public/js/practice/result.js";

const index = JSON.parse(readFileSync(new URL("../public/guide/index.json", import.meta.url), "utf8"));

const syllable = (stress, ...phones) => ({ stress, phones: phones.map(([ipa, nucleus = false]) => ({ ipa, nucleus })) });
// "think it": θ(ɪ)ŋk /s1 . (ɪ)t /s0
const target = {
  text: "think it",
  words: [
    { text: "think", char_span: [0, 5], syllables: [syllable(1, ["θ"], ["ɪ", true], ["ŋ"], ["k"])] },
    { text: "it", char_span: [6, 8], syllables: [syllable(0, ["ɪ", true], ["t"])] },
  ],
};
const result = {
  prob: 0.6,
  words: [
    { text: "think", prob: 0.31, score: 6.24, phones: [{ ipa: "θ", prob: 0.12 }, { ipa: "ɪ", prob: 0.8 }, { ipa: "ŋ", prob: 0.7 }, { ipa: "k", prob: 0.4 }] },
    { text: "it", prob: 0.9, score: 9.96, phones: [{ ipa: "ɪ", prob: 0.9 }, { ipa: "t", prob: 0.95 }] },
  ],
};

test("target phones carry their slot and the stress of their syllable", () => {
  assert.deepEqual(targetPhones(target)[0].map((p) => `${p.slot} ${p.ipa} ${p.stress}`), ["onset θ 1", "nucleus ɪ 1", "coda ŋ 1", "coda k 1"]);
});

test("word marks: pass at 0.5, an omitted word fails, words found by character span", () => {
  assert.deepEqual(wordMarks(result, target).map((w) => [w.pass, w.words]), [[false, [0]], [true, [1]]]);
  const omitted = { words: [{ ...result.words[0], prob: 0.9, omitted: true }, result.words[1]] };
  assert.equal(wordMarks(omitted, target)[0].pass, false);
  // the input has an extra space: the span still finds the second word
  assert.deepEqual(wordMarks(result, target, "think it").map((w) => w.words), [[0], [1]]);
});

test("word marks carry the grade out of 100", () => {
  assert.deepEqual(wordMarks(result, target).map((w) => w.score), [62, 100]);
});

test("the weakest sound is the lowest below the bar; none when all pass", () => {
  assert.deepEqual(weakestPhone(result, target), { word: 0, index: 0, ipa: "θ", prob: 0.12, slot: "onset", stress: 1 });
  const good = { words: result.words.map((w) => ({ ...w, prob: 0.9, phones: w.phones.map((p) => ({ ...p, prob: 0.9 })) })) };
  assert.equal(weakestPhone(good, target), null);
  // every sound passes but the word does not: its lowest sound
  const word = { words: [{ ...good.words[0], prob: 0.3, phones: good.words[0].phones.map((p, k) => ({ ...p, prob: k === 2 ? 0.6 : 0.9 })) }, good.words[1]] };
  assert.equal(weakestPhone(word, target).ipa, "ŋ");
});

test("Pronunciada symbols become Vietify symbols", () => {
  assert.deepEqual(vietifySymbols("en", { ipa: "ə", stress: 1 }), ["ʌ", "ə"]);
  assert.deepEqual(vietifySymbols("en", { ipa: "ə", stress: 0 }), ["ə"]);
  assert.deepEqual(vietifySymbols("en", { ipa: "t", slot: "onset", stress: 1 }), ["tʰ", "t"]);
  assert.deepEqual(vietifySymbols("en", { ipa: "t", slot: "coda", stress: 1 }), ["t"]);
  assert.deepEqual(vietifySymbols("fr", { ipa: "g" }), ["ɡ"]);
  assert.deepEqual(vietifySymbols("fr", { ipa: "ʁ" }), ["ʁ"]);
});

test("a weak sound finds the record whose pitfall pair names it first", () => {
  assert.equal(recordsForPhone(index, "en-us", "en", { ipa: "θ", slot: "onset" })[0].id, "EN-101");
  assert.equal(recordsForPhone(index, "en-gb", "en", { ipa: "l", slot: "coda" })[0].id, "EN-116");
  assert.equal(recordsForPhone(index, "en-us", "en", { ipa: "ə", slot: "nucleus", stress: 1 })[0].id, "EN-104");
  assert.equal(recordsForPhone(index, "en-us", "en", { ipa: "t", slot: "onset", stress: 1 })[0].id, "EN-114");
  assert.ok(recordsForPhone(index, "fr", "fr", { ipa: "ʁ", slot: "onset" }).some((r) => r.id === "FR-103"));
  assert.deepEqual(recordsForPhone(index, "ipa", "ipa", { ipa: "θ" }), []);
});

test("soundPassed: every copy of the sound at or above the bar, false when absent", () => {
  const result = { words: [{ phones: [{ ipa: "θ", prob: 0.7 }, { ipa: "ŋ", prob: 0.2 }] }, { phones: [{ ipa: "θ", prob: 0.5 }] }] };
  assert.equal(soundPassed(result, "θ"), true);
  assert.equal(soundPassed(result, "ŋ"), false);
  assert.equal(soundPassed(result, "ð"), false);
  assert.equal(soundPassed({ words: [{ phones: [{ ipa: "θ", prob: 0.7 }, { ipa: "θ", prob: 0.3 }] }] }, "θ"), false);
});
