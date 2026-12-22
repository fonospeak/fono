// Tones, stress, length, sentence marks and rhythm read from a Pronunciada result.
import test from "node:test";
import assert from "node:assert/strict";
import { issuesOf, lengthMarks, rhythmOfEvents, rhythmOfResult, sentenceMarks, stressMark, toneMarks } from "../public/js/practice/delivery.js";

const tone = (expected, heard, prob) => ({ text: "好", tone_expected: expected, tone_heard: heard, tone_prob: prob });

test("a tone is wrong only far below the bar and when another tone was heard", () => {
  const states = (syllable, alts = []) => toneMarks({ syllables: [syllable] }, { syllables: [{ tone_alts: alts }] }).map((m) => [m.state, m.heard]);
  assert.deepEqual(states(tone(3, 3, 0.8)), [["ok", null]]);
  assert.deepEqual(states(tone(3, 1, 0.11)), [["unsure", null]]);
  assert.deepEqual(states(tone(3, 1, 0.001)), [["bad", 1]]);
  assert.deepEqual(states(tone(3, 3, 0.001)), [["unsure", null]]);
  assert.deepEqual(states(tone(3, 2, 0.001), [2]), [["unsure", null]], "an accepted variant");
  assert.deepEqual(toneMarks({ syllables: [{ text: "" }] }), []);
});

const target = { syllables: [{ text: "", phones: [{}, {}] }, { text: "", phones: [{}, {}] }] };
const banana = (syllable, word) => ({ stress_prob: word, syllables: [{}, { stress_prob: syllable }], phones: ["b", "ə", "n", "æ"].map((ipa) => ({ ipa })) });

test("stress is wrong only when the syllable and the word both fail", () => {
  assert.deepEqual(stressMark(banana(0.1, 0.8), target), { state: "ok", syllables: [{ ipa: "bə", stressed: false }, { ipa: "næ", stressed: true }] });
  assert.equal(stressMark(banana(0.1, 0.3), target).state, "bad");
  assert.equal(stressMark({ syllables: [{}], phones: [] }, target), null, "no judged stress");
  assert.equal(stressMark({ ...banana(0.1, 0.3), phones: [{ ipa: "b" }] }, target), null, "another reading of the word");
});

test("length: long sounds are always listed, short ones only when said long", () => {
  const word = { phones: [{ ipa: "k", length_expected: "short", length_prob: 0.9 }, { ipa: "iː", length_expected: "long", length_prob: 0.01 }, { ipa: "t", length_expected: "short", length_prob: 0.01 }] };
  const kana = { syllables: [{ text: "キイ", phones: [{}, {}] }, { text: "ト", phones: [{}] }] };
  assert.deepEqual(lengthMarks(word, kana).map((m) => `${m.text} ${m.expected} ${m.state}`), ["キイ long bad", "ト short bad"]);
  assert.deepEqual(issuesOf(word, kana), ["length"]);
  assert.deepEqual(issuesOf({ ...word, omitted: true }, kana), []);
});

test("sentence marks: out of 10, from three words on", () => {
  const scores = { total: 0.7, fluency: 0.8, prosodic: 0.5 };
  assert.deepEqual(sentenceMarks({ scores, words: [{}, {}, {}] }), { total: 7, fluency: 8, prosodic: 5 });
  assert.equal(sentenceMarks({ scores, words: [{}, {}] }), null);
});

test("rhythm: the share of each word, none when a word was not heard or has no event", () => {
  const words = [{ start: 1, end: 1.2 }, { start: 2, end: 5 }];
  const share = [{ from: 0, to: 0.25 }, { from: 0.25, to: 1 }];
  assert.deepEqual(rhythmOfResult({ words }), { seconds: 4, words: share });
  assert.equal(rhythmOfResult({ words: [words[0], { ...words[1], omitted: true }] }), null);
  const text = { words: [{ char_span: [0, 5] }, { char_span: [6, 9] }] };
  assert.deepEqual(rhythmOfEvents([{ char: 0, at: 0 }, { char: 6, at: 1 }], 4, text), { seconds: 4, words: share });
  assert.deepEqual(rhythmOfEvents([{ char: 0, at: 0 }], 4, text), { seconds: 4, words: null });
});
