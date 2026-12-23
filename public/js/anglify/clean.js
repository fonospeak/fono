// eSpeak IPA -> the sounds anglify spells (sounds.js). Its own clean-up, not rules/index.js#cleanIpa:
// that one prepares the sounds for Vietnamese letters (t -> tʰ for "th", ɜ -> ə, French r -> x).
// Stress marks stay where eSpeak puts them, before the vowel.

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

const CLEAN = { en: cleanEn, es: cleanEs, fr: cleanFr };

/** The IPA of one language family ("en", "es", "fr"), ready for the parser. */
export function cleanIpa(ipa, family) {
  return CLEAN[family](ipa.replaceAll('"', "").replaceAll("ˌ", ""));
}
