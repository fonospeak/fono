// ZIPA symbol conventions of Pronunciada 1.4.1 (pronunciada/text/ipa.py, data/zipa_tokens.txt):
// every character of a target sound must be one of SYMBOLS.

export const SYMBOLS = new Set([
  ..."abcdefghijklmnopqrstuvwxyz",
  ..."æçðøħŋœǀǁǂǃɐɑɒɓɔɕɖɗɘəɛɜɞɟɠɢɣɤɥɦɧɨɪɬɭɮɯɰɱɲɳɴɵɶɸɹɺɻɽɾʀʁʂʃʄʈʉʊʋʌʍʎʏʐʑʒʔʕʘʙʛʜʝʟʡʢ",
  ..."ʰʲʷʼː˞ˠˤ\u0303\u031a\u0325\u0329\u032a\u0334\u033aβθχᶑⱱ",
]);

/** Symbols that attach to the symbol before them. */
export const MODIFIERS = new Set("ʰʲʷʼː˞ˠˤ\u0303\u031a\u0325\u0329\u032a\u0334\u033a");

export const VOWELS = new Set("aeiouyæøœɐɑɒɔɘəɛɜɞɤɨɪɯɵɶʉʊʌʏ");

export function isValid(ipa) {
  if (!ipa) return false;
  const chars = [...ipa];
  return chars.every((c) => SYMBOLS.has(c)) && !MODIFIERS.has(chars[0]);
}

export function isNucleusIpa(ipa) {
  return Boolean(ipa) && (VOWELS.has([...ipa][0]) || ipa.includes("\u0329"));
}
