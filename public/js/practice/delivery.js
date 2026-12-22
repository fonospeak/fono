// What a Pronunciada result says beyond the sounds: tones, stress, length, the sentence marks and the
// rhythm (pure functions, tested in test/practice-delivery.test.js).

import { PASS } from "./result.js";

// A low tone_prob or length_prob is weak evidence: under these cut-offs Pronunciada's own coach calls it
// a mistake ("balanced" in data/coach/model.json and data/length/ja.json, 1.4.1). Between a cut-off and PASS: "unsure".
export const TONE_WRONG = 0.0074;
export const LENGTH_WRONG = 0.0692;

export const SENTENCE_WORDS = 3; // shorter texts have no fluency, intonation or rhythm worth showing

const stateOf = (prob, wrong) => (prob >= PASS ? "ok" : prob <= wrong ? "bad" : "unsure");

/** Mandarin: [{ text, expected, heard, state }] for each judged syllable; `heard` only when it is a mistake. */
export function toneMarks(word, target) {
  return (word.syllables ?? []).flatMap((syllable, i) => {
    if (!syllable.tone_expected || syllable.tone_prob == null) return [];
    const accepted = [syllable.tone_expected, ...(target?.syllables?.[i]?.tone_alts ?? [])];
    let state = stateOf(syllable.tone_prob, TONE_WRONG);
    if (state === "bad" && accepted.includes(syllable.tone_heard)) state = "unsure";
    return [{ text: syllable.text, expected: syllable.tone_expected, heard: state === "bad" ? syllable.tone_heard : null, state }];
  });
}

/**
 * { state, syllables: [{ ipa, stressed }] }, or null when the word has no judged stress. Wrong only when
 * the syllable and the word both fail (the coach's rule): the syllable alone is often low in good speech.
 */
export function stressMark(word, target) {
  const at = (word.syllables ?? []).findIndex((syllable) => syllable.stress_prob != null);
  if (at < 0 || word.stress_prob == null) return null;
  const counts = (target?.syllables ?? []).map((syllable) => syllable.phones.length);
  if (counts.length !== word.syllables.length || counts.reduce((a, b) => a + b, 0) !== word.phones.length) return null; // scored on another reading
  let from = 0;
  const syllables = counts.map((n, i) => ({ ipa: word.phones.slice(from, from += n).map((phone) => phone.ipa).join(""), stressed: i === at }));
  return { state: word.syllables[at].stress_prob < PASS && word.stress_prob < PASS ? "bad" : "ok", syllables };
}

/** Japanese: [{ text, ipa, expected: "long"|"short", state }]: every long sound, and the short ones said long. */
export function lengthMarks(word, target) {
  const syllableOf = (target?.syllables ?? []).flatMap((syllable) => syllable.phones.map(() => syllable.text));
  return (word.phones ?? []).flatMap((phone, i) => {
    if (phone.length_prob == null) return [];
    const state = stateOf(phone.length_prob, LENGTH_WRONG);
    if (phone.length_expected !== "long" && state !== "bad") return [];
    return [{ text: syllableOf[i] || phone.ipa, ipa: phone.ipa, expected: phone.length_expected, state }];
  });
}

/** Which of "tone", "stress", "length" went wrong in a word. */
export function issuesOf(word, target) {
  if (word.omitted) return [];
  return [
    toneMarks(word, target).some((m) => m.state === "bad") && "tone",
    stressMark(word, target)?.state === "bad" && "stress",
    lengthMarks(word, target).some((m) => m.state === "bad") && "length",
  ].filter(Boolean);
}

/** { total, fluency, prosodic } out of 10, or null for a short text. */
export function sentenceMarks(result) {
  if (!result?.scores || (result.words ?? []).length < SENTENCE_WORDS) return null;
  const { total, fluency, prosodic } = result.scores;
  return { total: total * 10, fluency: fluency * 10, prosodic: prosodic * 10 };
}

/** The share of the sentence each word takes, from its start to the next word's: { seconds, words: [{ from, to }] }. */
function beats(starts, end) {
  const seconds = end - starts[0];
  const rises = starts.every((s, i) => s < (starts[i + 1] ?? end));
  if (!rises) return null;
  return { seconds, words: starts.map((s, i) => ({ from: (s - starts[0]) / seconds, to: ((starts[i + 1] ?? end) - starts[0]) / seconds })) };
}

/** The rhythm of a scored recording; null when a word was not heard (its times mean nothing). */
export function rhythmOfResult(result) {
  const words = result?.words ?? [];
  if (!words.length || words.some((word) => word.omitted)) return null;
  return beats(words.map((word) => word.start), words.at(-1).end);
}

/**
 * The rhythm of a browser voice from its word events ([{ char, at }] in seconds, `char` an offset in the
 * text) and its length. Without an event for every word (network voices send none): only { seconds, words: null }.
 */
export function rhythmOfEvents(events, seconds, target) {
  const starts = target.words.map(({ char_span: [a, b] }) => events.find(({ char }) => char >= a && char < b)?.at);
  return (starts.every((s) => s != null) && beats(starts, seconds)) || { seconds, words: null };
}
