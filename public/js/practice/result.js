// What a Pronunciada result means on the Vietify map: which words passed, the one weakest sound,
// and the guide records that explain that sound (pure functions, tested in test/practice-result.test.js).
//
// A result (npm pronunciada score()) is { prob, words: [{ text, prob, omitted?, start, end, phones: [{ ipa, prob, start, end }] }] }.
// Its words and phones come in the order of the target (Python phones_for): words[i].syllables[j].phones[k].

import { guideOf } from "../ui/explain.js";

export const PASS = 0.5; // docs/SCORES.md: below 0.5 a word or sound is marked

/** The phones of each target word in order, with the slot they fill and the stress of their syllable. */
export function targetPhones(target) {
  return (target?.words ?? []).map((word) => (word.syllables ?? []).flatMap((syllable) => {
    const phones = syllable.phones ?? [];
    const nucleus = phones.findIndex((phone) => phone.nucleus);
    return phones.map((phone, k) => ({
      ipa: phone.ipa,
      slot: nucleus < 0 ? null : k < nucleus ? "onset" : k === nucleus ? "nucleus" : "coda",
      stress: syllable.stress ?? null,
    }));
  }));
}

/** A text cut where the page can mark it: the words between spaces, each Chinese character by itself; spaces are parts too. */
export const promptParts = (text) => text.match(/\s+|\p{Script=Han}|[^\s\p{Script=Han}]+/gu) ?? [];

/** The [start, end) offsets of the parts of a text that are not spaces. */
function spansOf(text) {
  let at = 0;
  return promptParts(text).map((part) => [part, at, at += part.length]).filter(([part]) => /\S/u.test(part)).map(([, from, to]) => [from, to]);
}

/**
 * One entry per scored word: { text, prob, score, pass, omitted, words } where `score` is the grade to show
 * (0 to 100, the same at every strictness; `prob`, which decides `pass`, is not) and `words` are the indexes of
 * the parts of `text` (promptParts) its character span overlaps (P10: by span, not by position, so a
 * fused or split word still lands on the right input word).
 */
export function wordMarks(result, target, text = target?.text ?? "") {
  const spans = spansOf(text);
  return (result?.words ?? []).map((word, i) => {
    const [a, b] = target?.words?.[i]?.char_span ?? [0, 0];
    const words = spans.flatMap(([from, to], k) => (from < b && a < to ? [k] : []));
    const omitted = Boolean(word.omitted);
    const score = Math.round(word.score * 10); // the WASM build gives 0 to 10, Python 0 to 1
    return { text: word.text, prob: word.prob, score, pass: !omitted && word.prob >= PASS, omitted, words };
  });
}

/**
 * The sound to fix: the lowest-scoring sound below the bar; when every sound passes but a word does
 * not, the lowest sound of the worst such word. { word, index, ipa, prob, slot, stress }, or null when all passed.
 */
export function weakestPhone(result, target) {
  const slots = targetPhones(target);
  const words = result?.words ?? [];
  const lowest = (pick) => {
    let worst = null;
    words.forEach((word, w) => {
      if (!pick(word)) return;
      (word.phones ?? []).forEach((phone, k) => {
        if (worst && worst.prob <= phone.prob) return;
        const known = slots[w]?.[k];
        const same = known && known.ipa === phone.ipa; // the result follows the target; trust the slot only when it agrees
        worst = { word: w, index: k, ipa: phone.ipa, prob: phone.prob, slot: same ? known.slot : null, stress: same ? known.stress : null, ...(phone.raw && { raw: phone.raw }) };
      });
    });
    return worst;
  };
  const worst = lowest(() => true);
  if (worst && worst.prob < PASS) return worst;
  const failed = words.filter((word) => word.prob < PASS).sort((a, b) => a.prob - b.prob)[0];
  return failed ? lowest((word) => word === failed) : null;
}

/** True when the result has the sound `ipa` and every one of them is at or above the bar (progress, P9-A: only a crossing is shown). */
export function soundPassed(result, ipa) {
  const probs = (result?.words ?? []).flatMap((word) => (word.phones ?? []).filter((phone) => phone.ipa === ipa).map((phone) => phone.prob));
  return probs.length > 0 && Math.min(...probs) >= PASS;
}

// Pronunciada writes some sounds with other symbols than Vietify's IPA (P3). Per scorer language:
// Pronunciada symbol -> Vietify symbols, most likely first. A symbol not listed is the same in both.
const SYMBOLS = {
  all: { g: ["ɡ"], "l̴": ["l"] },
  en: { "ɜ˞": ["ɹ", "ə"], "oʊ": ["oʊ", "əʊ"], "ɑ": ["ɑ", "ɒ", "a"], "ɔ": ["ɔ", "ɒ"], "ɛ": ["ɛ", "e"] },
};

// Korean sounds are named by their letter (hangul.js)
const HANGUL = {
  ㄱ: ["k"], ㄷ: ["t"], ㅂ: ["p"], ㅈ: ["tɕ"], ㅅ: ["s"], ㄲ: ["k͈"], ㄸ: ["t͈"], ㅃ: ["p͈"], ㅉ: ["t͈ɕ"], ㅆ: ["s͈"],
  ㅋ: ["kʰ"], ㅌ: ["tʰ"], ㅍ: ["pʰ"], ㅊ: ["tɕʰ"], ㅁ: ["m"], ㄴ: ["n"], ㅇ: ["ŋ"], ㅎ: ["h"], ㄹ: ["ɾ", "l"],
  ㅏ: ["a"], ㅐ: ["ɛ"], ㅓ: ["ʌ"], ㅔ: ["e"], ㅗ: ["o"], ㅜ: ["u"], ㅡ: ["ɯ"], ㅣ: ["i"], ㅑ: ["ja"], ㅒ: ["jɛ"], ㅕ: ["jʌ"],
  ㅖ: ["je"], ㅛ: ["jo"], ㅠ: ["ju"], ㅘ: ["wa"], ㅙ: ["wɛ"], ㅚ: ["we"], ㅝ: ["wʌ"], ㅞ: ["we"], ㅟ: ["wi"], ㅢ: ["ɯj"],
};

/** The Vietify symbols a Pronunciada sound may be, in the context the scorer gave it. */
export function vietifySymbols(scorerLang, phone) {
  const { ipa, slot, stress } = phone;
  if (HANGUL[ipa]) return phone.raw === "ʃ" ? [ipa === "ㅆ" ? "ɕ͈" : "ɕ"] : HANGUL[ipa];
  const listed = SYMBOLS[scorerLang]?.[ipa] ?? SYMBOLS.all[ipa] ?? [ipa];
  if (scorerLang === "en") {
    // CMUdict has no ʌ: a stressed ə is the vowel of "cut" (EN-104)
    if (ipa === "ə") return stress === 1 ? ["ʌ", "ə"] : ["ə"];
    // English p t k are aspirated at the start of a stressed syllable (EN-114)
    if (slot === "onset" && stress === 1 && ["p", "t", "k"].includes(ipa)) return [`${ipa}ʰ`, ipa];
  }
  return listed;
}

const SLOTS = ["onset", "nucleus", "coda", "medial"];

/**
 * The guide records that explain a weak sound, best first: a record whose pitfall pair names the
 * sound, then one with a pitfall, then an adapted one. [{ id, ...record, file, symbol }], empty when
 * the guide has none (the view then shows the bare sound).
 */
export function recordsForPhone(index, language, scorerLang, phone) {
  const guide = index?.[guideOf(language)];
  if (!guide) return [];
  const found = new Map();
  for (const symbol of vietifySymbols(scorerLang, phone)) {
    const slots = phone.slot ? [phone.slot, ...SLOTS.filter((s) => s !== phone.slot)] : SLOTS;
    for (const slot of slots) {
      for (const id of guide.covers[`${slot} ${symbol}`] ?? []) {
        if (!found.has(id)) found.set(id, { id, ...guide.records[id], file: guide.file, symbol });
      }
      if (HANGUL[phone.ipa] && found.size) break; // a final ㄱ is another matter than a first one
    }
  }
  const rank = (record) => {
    if (record.pairs?.some(([sound]) => sound === record.symbol)) return 0;
    if (record.pitfall) return 1;
    return record.cls === "adapted" ? 2 : 3;
  };
  return [...found.values()].sort((a, b) => rank(a) - rank(b));
}
