// Port of vietify/rules/length.py: the length mark `ː` in eSpeak's IPA (GEN-007 vowels,
// GEN-023 consonants). After a vowel it is kept (the parser makes it `long`); after a
// consonant it is a geminate, written as the consonant twice, so that the first half
// closes the syllable before it (`fatːo` → `fatto`, `pitsːa` → `pittsa`).

import { INVENTORY } from "./generated.js";

const VOWEL_LETTERS = new Set([...INVENTORY.VOWELS.join(""), ...INVENTORY.NASAL_VOWELS.join(""), "ɚ", "ɜ", "ᵻ"]);
// a geminate affricate doubles its stop only
const AFFRICATES = new Set(["ts", "dz", "tʃ", "dʒ", "tɕ", "dʑ", "ʈʂ"]);
// an affricate written as one letter (German final ʦ, Italian ʣ): its stop
const FIRST_HALF = { "ʦ": "t", "ʣ": "d" };

const isCombining = (char) => {
  const code = char.codePointAt(0);
  return code >= 0x300 && code <= 0x36f;
};
// a combining sign or a modifier letter (ʰ ʱ ʲ) that belongs to the letter before
const isMark = (char) => isCombining(char) || "ʰʱʲ".includes(char);

function consonantStart(out) {
  let index = out.length - 1;
  while (index >= 0 && isMark(out[index])) index--;
  if (index > 0 && AFFRICATES.has(out[index - 1] + out[index])) index--;
  return index;
}

/** Keep `ː` after a vowel; turn a consonant + `ː` into a doubled consonant. */
export function applyLength(text) {
  const out = [];
  for (const char of text) {
    if (char !== INVENTORY.LENGTH_MARK) {
      out.push(char);
      continue;
    }
    const start = consonantStart(out);
    if (start < 0) continue;
    if (VOWEL_LETTERS.has(out[start])) out.push(char);
    else if (out[start].trim() && !"ˈˌ".includes(out[start])) out.splice(start, 0, FIRST_HALF[out[start]] ?? out[start]);
  }
  return out.join("");
}

/** Delete `ː` after a consonant, keep it after a vowel (Russian: no geminates, GEN-023). */
export function dropConsonantLength(text) {
  const out = [];
  for (const char of text) {
    if (char === INVENTORY.LENGTH_MARK) {
      const base = out.findLast((c) => !isCombining(c)) ?? "";
      if (!VOWEL_LETTERS.has(base)) continue;
    }
    out.push(char);
  }
  return out.join("");
}
