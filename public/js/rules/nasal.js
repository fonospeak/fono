// Port of vietify/rules/nasal.py: nasal vowels of Portuguese and Hindi before a consonant
// (GEN-024). There a nasal consonant at the place of the next consonant is said; eSpeak
// writes only the nasal vowel (`hˈĩdi`), so the vowel loses its tilde and gets that nasal:
// `ĩd` → `ind`, `ɐ̃p` → `ɐmp`, `ũk` → `uŋk`. A nasal vowel at the end of a word, before a
// vowel, or in a nasal diphthong (`ɐ̃ʊ̃`, `ɐ̃j̃`) stays nasal: the layer spells it.

const TILDE = "\u0303";
const LABIAL = "pbmfv";
const VELAR = "kɡxŋ";
const NASALS = "mnŋɲɳ";
// a nasal vowel + eSpeak's own nasal + an optional stress mark + the next consonant (not a
// glide, not a nasal diphthong's j̃/ʊ̃/w̃: those carry a tilde themselves). Python's
// `[^\W\d_]` (a letter) is `\p{L}` here.
const LETTER_NOT = (extra) => `(?:(?![${extra}])\\p{L})`;
const BEFORE_CONSONANT = new RegExp(
  `(${LETTER_NOT("ˈˌ")})${TILDE}([${NASALS}]?)([ˈˌ]?)(${LETTER_NOT(`aeiouɐɛɔəɪʊɨɯyøœæʌɑjw${NASALS}`)})(?!${TILDE})`,
  "gu",
);

const nasalFor = (consonant) => (LABIAL.includes(consonant) ? "m" : VELAR.includes(consonant) ? "ŋ" : "n");

/** A nasal vowel before a consonant → oral vowel + the nasal of that place. */
export function assimilate(ipa) {
  return ipa.replace(BEFORE_CONSONANT, (_m, vowel, _nasal, stress, consonant) => vowel + nasalFor(consonant) + stress + consonant);
}
