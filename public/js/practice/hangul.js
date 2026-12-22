// Korean sounds by their Hangul letter. Pronunciada writes them with the symbols its speech model uses:
// ㅡ can be "e" like ㅔ, ㄲ is "k" like ㄱ. A lettered target has the letter as `ipa` and the symbol as `raw`,
// so the page names, explains and counts each sound apart; the scorer gets the symbols back.

import { create } from "./text/ko.js";

const mapPhones = (target, change) => {
  return { ...target, words: target.words.map((word, w) => {
    let k = 0;
    return { ...word, syllables: word.syllables.map((syllable) => ({ ...syllable, phones: syllable.phones.map((phone) => change(phone, w, k++)) })) };
  }) };
};

/** The target with the letter each sound is said as (국물: ㄱㅜㅇㅁㅜㄹ). */
export function letterTarget(target) {
  const ref = create().reference(target.text);
  return mapPhones(target, (phone, w, k) => ({ ...phone, raw: phone.ipa, ipa: ref.phones[ref.words[w].phones[0] + k].letter }));
}

/** What the scorer reads: the target without letters (any other target as it is). */
export function scorerTarget(target) {
  if (!target.words.some((word) => word.syllables[0].phones[0].raw)) return target;
  return mapPhones(target, ({ raw, ...phone }) => ({ ...phone, ipa: raw }));
}

/** The result of a lettered target with its letters. */
export function letterResult(result, target) {
  return { ...result, words: result.words.map((word, w) => {
    const phones = target.words[w].syllables.flatMap((syllable) => syllable.phones);
    if (!phones[0].raw || phones.length !== word.phones.length) return word;
    return { ...word, phones: word.phones.map((phone, k) => ({ ...phone, raw: phone.ipa, ipa: phones[k].ipa })) };
  }) };
}
