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
  // for English speakers (userGuide/anglify)
  { record: "AEN-103", sound: "ʊ", other: "u", words: ["full", "fool"] },
  { record: "AFR-104", sound: "y", other: "u", words: ["tu", "tout"] },
  { record: "AFR-105", sound: "ø", other: "u", words: ["deux", "doux"] },
  { record: "AES-103", sound: "r", other: "ɾ", words: ["perro", "pero"] },
  { record: "AES-103", sound: "r", other: "ɾ", words: ["carro", "caro"] },
  { record: "ADE-101", sound: "x", other: "k", words: ["Nacht", "nackt"] },
  { record: "ADE-104", sound: "øː", other: "oː", words: ["schön", "schon"] },
  { record: "ADE-104", sound: "yː", other: "uː", words: ["Brüder", "Bruder"] },
  { record: "AIT-101", sound: "ll", other: "l", words: ["palla", "pala"] },
  { record: "AIT-101", sound: "tt", other: "t", words: ["fatto", "fato"] },
  { record: "APT-102", sound: "ʁ", other: "ɾ", words: ["carro", "caro"] },
  { record: "APT-104", sound: "ɔ", other: "o", words: ["avó", "avô"] },
  { record: "ARU-102", sound: "ɨ", other: "i", words: ["был", "бил"] },
  { record: "ARU-103", sound: "tʲ", other: "t", words: ["мать", "мат"] },
  { record: "AZH-101", sound: "p", other: "pʰ", words: ["爸", "怕"] },
  { record: "AZH-102", sound: "tɕʰ", other: "ʈʂʰ", words: ["七", "吃"] },
  { record: "AZH-106", sound: "y", other: "u", words: ["绿", "路"] },
  { record: "AJA-101", sound: "tt", other: "t", words: ["きって", "きて"] },
  { record: "AJA-102", sound: "aː", other: "a", words: ["おばあさん", "おばさん"] },
  { record: "AKO-102", sound: "tʰ", other: "t", words: ["탈", "달"] },
  { record: "AKO-102", sound: "t͈", other: "tʰ", words: ["딸", "탈"] },
  { record: "AKO-104", sound: "ʌ", other: "o", words: ["벌", "볼"] },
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
