// Minimal-pair drills (S15): two words that differ in one pitfall sound. Each word is scored on its
// own against its own target (D12-C: no contrast API in the WASM build), so a result is a hint.
// Pairs are attached to the guide records whose pitfall pair tags (D14) name the sound.

import { guideOf } from "../ui/explain.js";

/** `words[0]` has the hard `sound`, `words[1]` the sound it is often mistaken for (`other`, a target of the record's pair tag). */
export const DRILLS = [
  { record: "EN-101", sound: "θ", other: "tʰ", words: ["thin", "tin"] },
  { record: "EN-101", sound: "θ", other: "s", words: ["think", "sink"] },
  { record: "EN-102", sound: "ʃ", other: "s", words: ["she", "sea"] },
  { record: "EN-102", sound: "ʃ", other: "s", words: ["ship", "sip"] },
  { record: "EN-116", sound: "l", other: "n", words: ["tell", "ten"] }, // EN-116 is final l: "bell" said "ben"
  { record: "EN-116", sound: "l", other: "n", words: ["pill", "pin"] },
];

/** The drills of a guide record, only those its pair tags back (the guide index names the pairs). */
export function drillsFor(index, language, recordId) {
  const pairs = index?.[guideOf(language)]?.records?.[recordId]?.pairs ?? [];
  return DRILLS.filter((d) => d.record === recordId && pairs.some(([sound, others]) => sound === d.sound && others.includes(d.other)));
}

/**
 * What to tell after the takes of the two words: `results[i]` = { pass } (the word passed on its own
 * target) or undefined when not said yet. null until both are said. { key, word?, sound?, other? }.
 */
export function drillHint(drill, results) {
  const [a, b] = results;
  if (!a || !b) return null;
  const [first, second] = drill.words;
  if (a.pass && b.pass) return { key: "ok" };
  if (!a.pass && b.pass) return { key: "fix", word: first, sound: drill.sound };
  if (a.pass) return { key: "swap", word: second, sound: drill.other };
  return { key: "both", word: first, sound: drill.sound };
}
