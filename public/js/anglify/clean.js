// eSpeak IPA -> the sounds anglify spells (sounds.js). Its own clean-up, not rules/index.js#cleanIpa:
// that one prepares the sounds for Vietnamese letters (t -> tʰ for "th", ɜ -> ə, French r -> x).
// Where a language's own step there is neutral (Italian, Portuguese, Hindi) it is reused.
// Stress marks stay where eSpeak puts them, before the vowel.

import { getLanguage } from "../core/languages.js";
import { prepareHi, prepareIt, preparePt } from "../rules/langs.js";

const TILDE = "\u0303";
const VOWEL = "aeiouyɛɔəøœɑɨɪʊæɒʌ";
const NO_VOWEL_NEXT = `(?!${TILDE}|[ˈˌ]?[${VOWEL}])`;
const JOINED = { a: "a", ɑ: "a", ə: "a", e: "e", ɛ: "e", o: "ɔ", ɔ: "ɔ" };
const J_OFFGLIDE = new RegExp(`([aɑəeɛoɔ])(${TILDE}?)j${NO_VOWEL_NEXT}`, "gu");
const W_OFFGLIDE = new RegExp(`([aɑə])(${TILDE}?)w${NO_VOWEL_NEXT}`, "gu");
const W_VOWEL = new RegExp(`(?<=[eɛiɔ])w${NO_VOWEL_NEXT}`, "gu");
const DOUBLED = new RegExp(`(tʃ|dʒ|ts|dz|(?![${VOWEL}ˈˌ])\\p{L})(ʲ?)\\1\\2`, "gu");
const VOWEL_LENGTH = new RegExp(`(?<=[${VOWEL}]${TILDE}?)ː`, "gu");

/** Vowel + glide -> one of the diphthongs English has a spelling for (day, my, boy, cow); eu, iu are two vowels. */
const joinDiphthongs = (ipa) => ipa
  .replace(J_OFFGLIDE, (_m, v, nasal) => `${JOINED[v]}ɪ${nasal}`)
  .replace(W_OFFGLIDE, (_m, _v, nasal) => `aʊ${nasal}`)
  .replace(W_VOWEL, "u");

/** Lax ɪ ʊ are plain i u, except as the end of a diphthong. */
const tenseVowels = (ipa) => ipa.replace(/(?<![aeɔ])ɪ/gu, "i").replace(/(?<![ao])ʊ/gu, "u");

const FR_VOWELS = "aeiouyɛɔəøœɑ";

function cleanEn(ipa) {
  return ipa
    .replace(/[ʔɾ]/gu, "t") // button, letter; eSpeak keeps the d of ladder
    .replace(/([nml])\u0329/gu, "ə$1") // syllabic: button
    .replaceAll("ɐ", "ə").replaceAll("ᵻ", "ɪ")
    .replace(/(?:ɚ|ɜː)ɹ(?=ˈ)/gu, "əɹ") // arrive: uh-RYVE; but camera: KAM-er-uh
    .replace(/ɜː?ɹ?/gu, "ɝ")
    .replaceAll("ɚɹ", "ɚ").replace(/ɹɹ+/gu, "ɹ")
    .replaceAll("əʊ", "oʊ").replaceAll("ʊəɹ", "ʊɹ").replaceAll("eə", "ɛə") // British
    .replace(/a(?!ɪ|ʊ)/gu, "æ")
    .replace(/oː/gu, "ɔ").replaceAll("ː", "")
    .replace(/(?<![aeɔ])ɪ(?=[ˈˌ]?[aeiouæɑɔəɛɚʌ])/gu, "i"); // pronunciation: see-AY
}

function cleanEs(ipa) {
  return ipa
    .replaceAll("ː", "")
    .replace(/jj|jʝ|ʎ|ʝ/gu, "j")
    .replaceAll("ɛ", "e").replaceAll("ɔ", "o")
    .replace(/([aeo])w(?![ˈˌ]?[aeiou])/gu, (_m, v) => ({ a: "aʊ", e: "eu", o: "oʊ" })[v]) // estadounidense
    .replaceAll("oɪ", "ɔɪ").replace(/(?<![aeɔ])ɪ/gu, "i").replace(/(?<![ao])ʊ/gu, "u") // eʊ is said as two vowels: eh-oo
    .replace(/(?<=[^ˈˌaeiou\s¿¡])(?<![^\s][ɾl])u(?=[ˈˌ]?[aeio])/gu, "w"); // cuidado; not construir
}

function cleanFr(ipa) {
  return ipa
    .replaceAll("ː", "")
    .replace(/ɔ(?=z)/gu, "o") // rose: eSpeak opens the vowel, French does not before z
    .replaceAll("ɑ\u0303", "\u0001").replaceAll("ɑ", "a").replaceAll("\u0001", "ɑ\u0303")
    .replace(new RegExp(`y(?=[${FR_VOWELS}])`, "gu"), "ɥ");
}

function cleanDe(ipa) {
  return ipa
    .replace(/(?<=[^\s?!.,;:])\?\?(?=[^\s?!.,;:])/gu, "ʊr") // what eSpeak writes for the ur of Wurst in some words
    .replace(/([nml])\u0329/gu, "ə$1")
    .replaceAll("ɛntʃˈ", "ɛntˈʃ") // Entschuldigung: ent + schuld, not ch
    .replace(/ɔ[øʏ]/gu, "ɔɪ").replaceAll("ʏ", "y")
    .replace(/ɜː?/gu, "ɚ").replaceAll("ɐ", "ə")
    .replaceAll("ɾ", "r").replaceAll("ɑ\u0303", "\u0001").replaceAll("ɑ", "a").replaceAll("\u0001", "ɑ\u0303")
    .replaceAll("ː", "");
}

function cleanIt(ipa) {
  return joinDiphthongs(prepareIt(ipa).replaceAll("ʣ", "dz").replace(/ʎʎ/gu, "ʎ"))
    .replace(VOWEL_LENGTH, "").replace(DOUBLED, "$1$2ː")
    .replace(new RegExp(`uj${NO_VOWEL_NEXT}`, "gu"), "ui") // lui: LOO-ee
    .replace(/ao(?!\S)|ao(?=[^\p{L}ˈˌ])/gu, "aʊ"); // ciao: one syllable
}

function cleanPt(ipa, language) {
  if (language === "pt-br") ipa = ipa.replace(new RegExp(`(?<=[${VOWEL}ː])l${NO_VOWEL_NEXT}(?!j)`, "gu"), "w"); // sol: APT-107
  return tenseVowels(joinDiphthongs(preparePt(ipa).replaceAll("ˈɐ", "ˈa").replace(/[ɐɨ]/gu, "ə")))
    .replace(new RegExp(`([ˈˌ]?)u${TILDE}j`, "gu"), `w$1i${TILDE}`) // muito: MWEEN-too
    .replace(/[ɹɾ]/gu, "r").replaceAll("ɑ", "a").replaceAll("ː", "")
    .replace(/oʊ/gu, "o")
    // before a vowel eSpeak shortens a last vowel: gente é (ʒeɪŋtʃj), de um (d)
    .replace(new RegExp(`(?<=[^${VOWEL}${TILDE}\\s])j(?![\\p{L}ˈˌ])`, "gu"), "i")
    .replace(/(?<!\S)([dmsktlʒʃ])(?!\S)/gu, "$1ə");
}

const RU_BEFORE_VOWEL = /ʲ(?=[ˈˌ]?[aeouəɛ])/gu;
// only consonants and signs may stand before the stress mark, never a space or another vowel
const PRETONIC_A = new RegExp(`[ʌɐ](?=(?:(?![${VOWEL}ɨɵʉ])[\\p{L}\\p{M}])*ˈ)`, "gu");

function cleanRu(ipa) {
  return joinDiphthongs(tenseVowels(ipa
    .replaceAll("ɪ^", "ʲ") // the soft sign: царь
    .replaceAll("ˈɑvstv", "ˈɑstv") // здравствуйте: the first в is silent
    .replace(/j([ˈˌ]?)j/gu, "$1j").replace(/ʲ([ˈˌ]?)j/gu, "$1j")
    .replace(PRETONIC_A, "a") // вода: vah-DAH (ARU-101)
    .replaceAll("ʌ", "ə").replaceAll("ɐ", "ə").replaceAll("ɑ", "a").replaceAll("æ", "a").replaceAll("y", "ɨ")
    .replaceAll("ɵ", "o").replaceAll("ʉ", "u").replaceAll("ɭ", "l").replaceAll("ʑ", "zʲ").replaceAll("ː", "")
    .replace(/(tʃ|dʒ|ʃ|ʒ|ɕ|ts)ʲ/gu, "$1") // hard, or soft by themselves
    .replace(DOUBLED, "$1$2")
    .replace(/ʲ(?=[ˈˌ]?[iɪ])/gu, "").replace(RU_BEFORE_VOWEL, "j")
    .replace(new RegExp(`[iɪɨ]j${NO_VOWEL_NEXT}`, "gu"), "i"))); // новый: NOH-vee
}

function cleanHi(ipa) {
  // prepareHi drops the puff of a last consonant, which close writes: साथ
  const kept = prepareHi(ipa.replace(/ʰ(?![\p{L}ˈˌː.])/gu, "\u0001")).replace(/([bdɡɖʒ])\u0001/gu, "$1ʱ").replaceAll("\u0001", "ʰ");
  return joinDiphthongs(kept.replace(VOWEL_LENGTH, "").replace(/\u0303n(?=ʋ)/gu, "\u0303").replace(/\u0303(?=[nm])/gu, "")).replaceAll("ɾ", "r").replaceAll("ɐ", "ə");
}

/** Typed IPA: no language, so only what every table shares. */
function cleanAny(ipa) {
  return joinDiphthongs(ipa.replaceAll("g", "ɡ").replace(VOWEL_LENGTH, "")
    .replace(/ɜː?/gu, "ɝ").replaceAll("ʏ", "y").replaceAll("ɐ", "ə").replaceAll("ɵ", "o").replaceAll("ʉ", "u")
    .replaceAll("əʊ", "oʊ").replaceAll("ᵻ", "ɪ").replaceAll("ʦ", "ts").replaceAll("ʣ", "dz")
    .replace(/([nml])\u0329/gu, "ə$1").replace(/[\u031F\u032A\u0361\u032F]/gu, "")
    .replace(DOUBLED, "$1$2ː"));
}

const CLEAN = { en: cleanEn, es: cleanEs, fr: cleanFr, de: cleanDe, it: cleanIt, pt: cleanPt, ru: cleanRu, hi: cleanHi, ipa: cleanAny };

/** The IPA of one language, ready for the parser (syllables.js). */
export function cleanIpa(ipa, language) {
  return CLEAN[getLanguage(language).family](ipa.replaceAll('"', "").replaceAll("ˌ", ""), language);
}
