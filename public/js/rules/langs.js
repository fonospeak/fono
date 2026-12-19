// The per-language text functions of vietify/rules/lang_*.py (the tables are in
// rules.generated.js). Each cites the decision it implements.

import { LANG } from "./generated.js";
import { dropConsonantLength } from "./length.js";
import { markStress, STRESS_SIGN } from "./stress.js";

// ---- English (EN-114): mark the aspirated t p k from the stress marks; the marks stay (GEN-022)
const STRESSED_T = /(?<![sʃ])t(?=[wjl]?[ˈˌ])/gu;
// the same for p and k (VI-013: close marks them with an apostrophe); a following r
// does not stop the aspiration, `kw` is not marked
const STRESSED_PK = /(?<![sʃ])(?:(p)(?=[wjlɹ]?[ˈˌ])|(k)(?=[jlɹ]?[ˈˌ]))/gu;

export function prepareEn(ipa) {
  ipa = ipa.replace(STRESSED_T, "tʰ");
  return ipa.replace(STRESSED_PK, (_m, p, k) => `${p ?? k}ʰ`);
}

// ---- German (DE-108, DE-110)
const DE_VOWELS = "aeiouyɛɪɔʊəɐøœɑæʌɒʏɜ";
// a stress mark may stand between (GEN-022)
const FINAL_TS = new RegExp(`([${DE_VOWELS}]ː?)ts(?![ˈˌ]?[${DE_VOWELS}ː])`, "gu");
const FINAL_PF = new RegExp(`([${DE_VOWELS}]ː?)pf(?![ˈˌ]?[${DE_VOWELS}ː])`, "gu"); // DE-103: ƥ
const UR = /(?<=[^\s?!.,;:])\?\?(?=[^\s?!.,;:])/gu;

export function prepareDe(ipa) {
  ipa = ipa.replace(UR, "ʊɾ");
  ipa = prepareEn(ipa).replace(FINAL_TS, "$1ʦ");
  return ipa.replace(FINAL_PF, "$1ƥ");
}

// ---- Spanish (ES-002 .. ES-106)
const ES_VOWELS = "aeiouɛɔ";
// the stress marks stay in the text (GEN-022), so a lookahead skips one
const FINAL_TAP = new RegExp(`ɾ(?![ˈˌ]?[${ES_VOWELS}jw])`, "gu");
const PLAIN_TRILL = new RegExp(`(?<![${ES_VOWELS}])r(?=[ˈˌ]?[${ES_VOWELS}jw])`, "gu");
const FINAL_THETA = new RegExp(`θ(?![ˈˌ]?[${ES_VOWELS}jw])`, "gu");
const N_BEFORE_VELAR = /n(?=[ˈˌ]?[kɡx])/gu;
const N_BEFORE_LABIAL = /n(?=[ˈˌ]?[pbmf])/gu;
// an unstressed u between a consonant and a vowel is the glide w (ES-004)
const GLIDE_U = new RegExp(`(?<=[^ˈˌ${ES_VOWELS}\\s])u(?=[ˈˌ]?[${ES_VOWELS}])`, "gu");
const D_AFTER_LATERAL = /(?<=[lnm])ð/gu; // ES-101: a stop after l, n, m

export function prepareEs(ipa) {
  ipa = ipa.replace(GLIDE_U, "w");
  ipa = ipa.replace(/jj|jʝ|ʎ/gu, "ʝ");
  ipa = ipa.replaceAll("oɪ", "oj").replaceAll("eʊ", "ew");
  ipa = ipa.replaceAll("ɛ", "e").replaceAll("ɔ", "o");
  ipa = ipa.replace(FINAL_TAP, "r");
  ipa = ipa.replace(PLAIN_TRILL, "ɾ");
  ipa = ipa.replace(FINAL_THETA, "θ̟");
  ipa = ipa.replace(N_BEFORE_VELAR, "ŋ");
  ipa = ipa.replace(N_BEFORE_LABIAL, "m");
  return ipa.replace(D_AFTER_LATERAL, "d");
}

// ---- Russian (RU-102, RU-103, RU-108, RU-110)
const RU_VOWELS = "aɑæeɛoɔɵuʊʉʌəɐ";
const RU_CONSONANT = "[^aɑæeɛiɪoɔɵuʊʉyɨʌəɐjʲː\\s]";
const RU_HARD = /((?<![td])[ʂʐʃʒ]|ts)ʲ/gu;
const RU_NUCLEUS = new RegExp(`[${RU_VOWELS}iɪɨ]`, "u");
const RU_DOUBLE = new RegExp(`([${RU_VOWELS}iɪɨ][\\u0300-\\u036f]*)?(${RU_CONSONANT})(ʲ?)\\2\\3`, "gu");
// RU-110: a doubled consonant is one, except between the stressed vowel (its stress sign)
// and the next vowel (GEN-023)
const ruCollapse = (_m, pre = "", c, j, offset, text) => {
  const after = text.slice(offset + _m.length);
  return pre.includes(STRESS_SIGN) && RU_NUCLEUS.test(after[0] ?? "") ? `${pre}${c}${c}${j}` : `${pre}${c}${j}`;
};
const RU_SOFT_N = new RegExp(`nʲ(?=[iɪ${RU_VOWELS}])`, "gu");
const RU_BEFORE_I = /ʲ(?=[iɪ])/gu;
const RU_BEFORE_YO = /ʲ(?=ɵ)/gu;
const RU_BEFORE_VOWEL = new RegExp(`ʲ(?=[${RU_VOWELS}])`, "gu");

export function prepareRu(ipa) {
  ipa = ipa.replaceAll("^", "");
  ipa = ipa.replace(RU_HARD, "$1");
  ipa = ipa.replaceAll("ʲj", "j").replaceAll("jj", "j");
  ipa = ipa.replace(RU_DOUBLE, ruCollapse);
  ipa = ipa.replace(RU_SOFT_N, "ɲ");
  ipa = ipa.replace(RU_BEFORE_YO, "");
  ipa = ipa.replace(RU_BEFORE_I, "");
  ipa = ipa.replace(RU_BEFORE_VOWEL, "j");
  return ipa.replaceAll("ʲ", "");
}

// ---- Italian (IT-004, IT-005, IT-102, IT-103, IT-105, IT-108)
const IT_VOWELS = "aeiouɛɔ";
// the stress marks stay in the text (GEN-022), so a lookahead skips one
const IT_BEFORE_VOWEL = `(?=[ˈˌ]?[${IT_VOWELS}])`;
const IT_GLIDE_I = new RegExp(`(?<=[^ˈˌ${IT_VOWELS}\\s])i${IT_BEFORE_VOWEL}`, "gu");
const IT_OFFGLIDE_I = new RegExp(`(?<=[aɛeoɔu])i(?![ˈˌ]?[${IT_VOWELS}ʊɪ])`, "gu");
const IT_GLIDE_U = new RegExp(`ʊ${IT_BEFORE_VOWEL}`, "gu");
const IT_LAX_U = /(?<!a)ʊ/gu; // aʊ has its own rhyme (ao)
const IT_OPEN_AFTER_GLIDE = /([wj])([ˈˌ]?)([ɔɛ])/gu;
const IT_LONG_SH = new RegExp(`(?<=[${IT_VOWELS}])ʃ(?!ː)${IT_BEFORE_VOWEL}`, "gu");
const IT_LONG_LJ = new RegExp(`(?<=[${IT_VOWELS}])ʎ${IT_BEFORE_VOWEL}`, "gu");
const IT_N_BEFORE_VELAR = /n(?=[ˈˌ]?[kɡ])/gu;
const IT_N_BEFORE_LABIAL = /n(?=[ˈˌ]?[pbmf])/gu;

export function prepareIt(ipa) {
  ipa = ipa.replaceAll("dz", "ʣ"); // IT-103: one letter, so English d + z is not read as it
  ipa = ipa.replaceAll("rɾ", "rr").replaceAll("ɾ", "r"); // IT-102
  ipa = ipa.replaceAll("ɪ", "i").replaceAll("ɛʊ", "ew").replaceAll("eʊ", "ew"); // IT-004
  ipa = ipa.replace(IT_GLIDE_U, "w").replace(IT_LAX_U, "u");
  ipa = ipa.replace(IT_GLIDE_I, "j").replace(IT_OFFGLIDE_I, "j");
  ipa = ipa.replace(IT_OPEN_AFTER_GLIDE, (_m, glide, stress, vowel) => glide + stress + (vowel === "ɔ" ? "o" : "e"));
  ipa = ipa.replace(/ʎ[ʎː]/gu, "ʎ").replace(/ɲ[ɲː]/gu, "ɲ").replace(/(?<!t)ʃ[ʃː]/gu, "ʃ"); // IT-105
  ipa = ipa.replace(IT_LONG_SH, "ʃː").replace(IT_LONG_LJ, "ʎʎ"); // IT-108: ʃ geminate, ʎ long onset
  return ipa.replace(IT_N_BEFORE_VELAR, "ŋ").replace(IT_N_BEFORE_LABIAL, "m"); // IT-005
}

// ---- Portuguese, both voices (PT-104 .. PT-108)
const PT_VOWELS = "aeiouɐɛɔɑɨʊɪ";
const TILDE = "\u0303";
const PT_BEFORE_VOWEL = `(?=[ˈˌ]?[${PT_VOWELS}jw])`;
const PT_BEFORE_CONSONANT = `(?=[ˈˌ]?[^${PT_VOWELS}jw\\s ˈˌ])`;
// muito, muita, muitos: eSpeak's w + nasal i + ŋ is the nasal diphthong ũj (PT-107)
const PT_MUITO = /(?<!\S)mw([ˈˌ]?)iŋt/gu;
const PT_FINAL_W = new RegExp(`(?<![${PT_VOWELS}\\s])w(?=\\s|$)`, "gu");
const PT_BR_CLUSTER_R = new RegExp(`r${PT_BEFORE_VOWEL}`, "gu");
const PT_BR_FINAL_R = new RegExp(`(?<=[${PT_VOWELS}])r(?![ˈˌ]?[${PT_VOWELS}jw])`, "gu");
const PT_STRAY_SCHWA = new RegExp(`ɾə${PT_BEFORE_CONSONANT}`, "gu");
const PT_CODA_TAP = new RegExp(`ɾ(?![ˈˌ]?[${PT_VOWELS}jw])`, "gu");
const PT_NASAL_OFFGLIDE_W = new RegExp(`([${PT_VOWELS}]${TILDE})ʊ${TILDE}?`, "gu");
const PT_NASAL_OFFGLIDE_J = new RegExp(`([${PT_VOWELS}]${TILDE})(?:j${TILDE}|y|ɨ(?=ʃ))`, "gu");
const PT_EI_NASAL_BEFORE_CONSONANT = new RegExp(`eɪ[mnŋ]${PT_BEFORE_CONSONANT}`, "gu");
const PT_V_NG = new RegExp(`([${PT_VOWELS}])${TILDE}?ŋ`, "gu");
const PT_NASAL_BEFORE_NASAL = new RegExp(`([${PT_VOWELS}])${TILDE}(?=[mnɲ][ˈˌ]?[${PT_VOWELS}])`, "gu");

export function preparePt(ipa) {
  ipa = ipa.replace(PT_MUITO, `m$1u${TILDE}jt`);
  ipa = ipa.replace(PT_FINAL_W, "ʊ"); // PT-104
  ipa = ipa.replaceAll("ɹ", "ɾ"); // PT-105: EP writes every tap as ɹ
  ipa = ipa.replace(PT_BR_CLUSTER_R, "ɾ").replace(PT_BR_FINAL_R, "ɹ");
  ipa = ipa.replace(PT_STRAY_SCHWA, "ɾ").replace(PT_CODA_TAP, "r");
  ipa = ipa.replaceAll("æ", "ɐ").replaceAll("lj", "ʎ"); // PT-104, PT-106
  ipa = ipa.replace(PT_NASAL_OFFGLIDE_W, "$1w").replace(PT_NASAL_OFFGLIDE_J, "$1j"); // PT-107
  ipa = ipa.replaceAll("y", "i");
  ipa = ipa.replace(PT_EI_NASAL_BEFORE_CONSONANT, `e${TILDE}`).replaceAll("eɪŋ", `e${TILDE}j`);
  ipa = ipa.replace(PT_V_NG, `$1${TILDE}`).replace(PT_NASAL_BEFORE_NASAL, "$1");
  ipa = ipa.replaceAll("oɪ", "oj").replace(/([eiouɛɔ])ʊ/gu, "$1w"); // PT-108
  return ipa.replaceAll("uw", "u").replaceAll("ow", "o");
}

// ---- Hindi (HI-004, HI-102 .. HI-114)
const HI_VOWELS = "aeiouəɪʊɛɔɐ";
// eSpeak's stray length mark on the first consonant of a word (प्यार `pːjaːɾ`)
const HI_INITIAL_LENGTH = new RegExp(`(?<![^\\s])([^\\sˈˌ${HI_VOWELS}])ː`, "gu");
const HI_BREATHY = /(?<!ʈ)(dʒ|[bdɡɖ])ʰ/gu;
const HI_FINAL_ASPIRATION = new RegExp(`[ʰʱ](?![ˈˌ]?[${HI_VOWELS}jwʋɾlːʰʱ])`, "gu");
// a geminate eSpeak writes twice (लड्डू `ɖɖ`, अच्छा `cʰcʰ`) is one long consonant
const HI_DOUBLE = new RegExp(`((?:tʃ|(?![${HI_VOWELS}ˈˌ])\\p{L})[ʰʱ]?)\\1`, "gu");
const HI_NASAL_BEFORE_SILENT_H = new RegExp(`(${TILDE})n(?=h(?:\\s|$))`, "gu");
const HI_FINAL_TAP = new RegExp(`ɾ(?![ˈˌ]?[${HI_VOWELS}jw])`, "gu");
const HI_FINAL_V = new RegExp(`ʋ(?![ˈˌ]?[${HI_VOWELS}j])`, "gu");
const HI_LONG_BEFORE_J = new RegExp(`ː(?=j(?![ˈˌ]?[${HI_VOWELS}]))`, "gu");

export function prepareHi(ipa) {
  ipa = ipa.replace(HI_NASAL_BEFORE_SILENT_H, "$1");
  ipa = ipa.replaceAll("ɳ", "n").replaceAll("ʂ", "ʃ"); // HI-004, HI-114
  ipa = ipa.replace(HI_INITIAL_LENGTH, "$1");
  ipa = ipa.replace(/r\.h/gu, "ɽʱ").replaceAll("r.", "ɽ"); // HI-103
  ipa = ipa.replaceAll("ɟʰ", "dʒʱ").replaceAll("ɟ", "dʒ").replaceAll("cʰ", "tʃʰ").replaceAll("c", "tʃ"); // HI-104
  ipa = ipa.replace(HI_BREATHY, "$1ʱ"); // HI-102
  ipa = ipa.replaceAll("ʌ", "ə").replaceAll("ɛː", "ɛ").replaceAll("ɔː", "ɔ"); // HI-105
  ipa = ipa.replace(HI_DOUBLE, "$1ː").replace(HI_FINAL_ASPIRATION, ""); // HI-107, HI-110
  ipa = ipa.replace(HI_FINAL_TAP, "r").replace(HI_FINAL_V, "v").replace(HI_LONG_BEFORE_J, ""); // HI-113
  return ipa.replace(/h(?=\s|$)/gu, ""); // HI-111
}

const replaceAll = (text, pairs) => pairs.reduce((out, [from, to]) => out.replaceAll(from, to), text);

/**
 * The clean-up hooks of each family (`cleanIpa` in rules.js documents the order):
 * prepareEarly runs before the syllabic consonants and nasal vowels are handled,
 * prepareLate after.
 */
export const LAYER_HOOKS = {
  en: { prepareEarly: prepareEn },
  de: { prepareEarly: prepareDe, prepareLate: (ipa) => replaceAll(ipa, LANG.de.PRE_REPLACEMENTS) },
  es: { prepareEarly: prepareEs },
  // the stress mark rides on its vowel (RU-108), then PRE_REPLACEMENTS, then prepareRu
  // no geminates in Russian spelling except between vowels (RU-110): `ɕː`, `nː` are one consonant
  ru: { prepareLate: (ipa) => dropConsonantLength(prepareRu(replaceAll(markStress(ipa), LANG.ru.PRE_REPLACEMENTS))) },
  it: { prepareEarly: prepareIt },
  pt: { prepareEarly: preparePt },
  hi: { prepareEarly: prepareHi },
};
