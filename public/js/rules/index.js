// Port of vietify/rules/__init__.py: rule sets per mode and language, and the
// IPA clean-up. The tables come from rules.generated.js; the per-language
// functions (prepare, mark_stress) are in langs.js.

import { INVENTORY, KEY, LANG, RULE_ALIAS, RULESETS } from "./generated.js";
import { FAMILIES, getLanguage } from "../core/languages.js";
import { LAYER_HOOKS } from "./langs.js";
import { applyLength } from "./length.js";
import { assimilate } from "./nasal.js";
import { markStress } from "./stress.js";

const toMap = (object) => new Map(Object.entries(object));

const cache = new Map();

/** Merged rule table for one mode ("close" | "native") and language code. */
export function getRules(mode, language = "ipa") {
  const key = `${mode}:${language ?? "ipa"}`;
  if (cache.has(key)) return cache.get(key);
  const target = RULE_ALIAS[key] ?? key;
  const raw = RULESETS[target];
  if (!raw) throw new Error(`no rule table for ${mode} / ${language}`);
  const rules = {
    LETTER_MAPPING: toMap(raw.LETTER_MAPPING),
    NUCLEUS_MAPPING: toMap(raw.NUCLEUS_MAPPING),
    LONG_NUCLEUS_MAPPING: toMap(raw.LONG_NUCLEUS_MAPPING),
    ENDING_CONSONANT_MAPPING: toMap(raw.ENDING_CONSONANT_MAPPING),
    MEDIAL_MAPPING: toMap(raw.MEDIAL_MAPPING),
    BARE_NUCLEUS_MAPPING: toMap(raw.BARE_NUCLEUS_MAPPING),
    NUCLEUS_FAMILIES: toMap(raw.NUCLEUS_FAMILIES),
    NASAL_CODA_ABSORBED: raw.NASAL_CODA_ABSORBED,
    NASAL_CODA_ONSETS: toMap(raw.NASAL_CODA_ONSETS),
    COMBINATION_OVERRIDES: toMap(raw.COMBINATION_OVERRIDES), // key: nucleus KEY coda
    FINAL_COMBINATION_OVERRIDES: toMap(raw.FINAL_COMBINATION_OVERRIDES),
    REPAIR_POLICY: raw.REPAIR_POLICY,
    SPLIT_CODAS: new Set(raw.SPLIT_CODAS),
    SILENT_CODAS: new Set(raw.SILENT_CODAS),
    MARK_LONG: raw.MARK_LONG,
    GEMINATES: raw.GEMINATES,
    NULL_MAPPING: raw.NULL_MAPPING,
  };
  cache.set(key, rules);
  return rules;
}

export const comboKey = (nucleus, coda) => nucleus + KEY + coda;

// ----- IPA clean-up -----------------------------------------------------------

const COMMON_REPLACEMENTS = [["ɜ", "ə"], ["ᵻ", "ɪ"]];
const LANGUAGES_OF = new Set(INVENTORY.LANGUAGES_OF);

/**
 * eSpeak IPA -> the canonical IPA the parser reads (rules.clean_ipa). The steps, for every
 * language: prepareEarly, syllabic consonants and nasal tilde, prepareLate, common
 * replacements, the layer's IPA_REPLACEMENTS, length (vowel length kept, a consonant + ː
 * doubled, GEN-023). A layer with KEEPS_NASAL_VOWELS (Portuguese, Hindi) gets a nasal
 * consonant for a nasal vowel before a consonant (GEN-024) and keeps the other tildes. A family takes part by having
 * the hooks it needs in LAYER_HOOKS (langs.js). Raw `ipa` input has no hooks but applies
 * the replacements of every layer.
 */
export function cleanIpa(ipa, language, { preserveNasalization = false } = {}) {
  const raw = language === "ipa";
  let family = "";
  try { family = getLanguage(language).family; } catch { /* an unknown language: no layer */ }
  const hooks = raw ? {} : LAYER_HOOKS[family] ?? {};

  let text = ipa.replaceAll('"', "").replaceAll("ʔ", "");
  if (hooks.prepareEarly) text = hooks.prepareEarly(text);
  for (const consonant of ["n", "m", "l", "ŋ"]) {
    // syllabic consonant (combining vertical line below) -> schwa + consonant
    text = text.replaceAll(consonant + "̩", "ə" + consonant);
  }
  if (!raw && LANG[family]?.KEEPS_NASAL_VOWELS) {
    text = assimilate(text);
    preserveNasalization = true;
  }
  if (!preserveNasalization) text = text.replaceAll("̃", "");
  if (hooks.prepareLate) text = hooks.prepareLate(text);
  for (const [from, to] of COMMON_REPLACEMENTS) text = text.replaceAll(from, to);

  const layers = raw ? FAMILIES : LANG[family] ? [family] : [];
  for (const name of layers) {
    for (const [from, to] of LANG[name]?.IPA_REPLACEMENTS ?? []) {
      if (raw && LANGUAGES_OF.has(from)) continue;
      text = text.replaceAll(from, to);
    }
  }
  text = applyLength(text);
  return raw ? text : markStress(text); // GEN-022 (Russian already did it in prepareLate)
}
