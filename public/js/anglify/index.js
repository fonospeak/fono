// anglify: IPA -> American English respelling ("HOR-muzz"), the second target next to the Vietnamese
// spelling. It shares everything before the spelling (eSpeak, engines, French liaison, trace); a context
// with `target: "en"` sends the clean-up and the spelling of a word here. No Python twin: the rules
// and their examples are in userGuide/anglify/*.md, tested by test/anglify.test.js.

import { warn } from "../core/context.js";
import { getLanguage } from "../core/languages.js";
import { EPENTHETIC, Tagged, addPiece, current, emit } from "../core/trace.js";
import { cleanIpa as clean } from "./clean.js";
import {
  BOOK_AS_U, CONSONANTS, CONSONANT_OVERRIDES, MISREAD, MISREAD_BOOK, OW_WORDS, RHOTICS, VOWELS, VOWEL_OVERRIDES, WITH_R, CHECKED, isNasal,
} from "./sounds.js";
import { syllabify, tokenize } from "./syllables.js";

/** The input languages with rules of their own; the others are not offered to English speakers yet. */
export const ANGLIFY_LANGUAGES = ["es-419", "es-es", "fr", "en-us", "en-gb"];

const familyOf = (language) => getLanguage(language).family;

/** eSpeak IPA of `language` -> the IPA convertItem reads. */
export const cleanIpa = (ipa, language) => clean(ipa, familyOf(language));

const pick = (entry, mode) => (Array.isArray(entry) ? entry[mode === "close" ? 0 : 1] : entry);

const GLIDE_CODAS = { a: "aɪ", e: "eɪ", ɛ: "eɪ", ɔ: "ɔɪ", o: "ɔɪ" };
const OBSTRUENTS = new Set([..."pbtdkɡfv"]);
const LIQUIDS = new Set(["ʁ", "l"]);

/**
 * French endings English has no single syllable for (AFR-107, AFR-108): vowel + j is a diphthong where
 * English has one; native gives table, montagne and fille a syllable more.
 */
function repairFinals(syllables, mode) {
  return syllables.flatMap((syllable, i) => {
    const [first, ...rest] = syllable.coda;
    const glide = first?.s === "j" && GLIDE_CODAS[syllable.vowel?.s];
    if (glide) return [{ ...syllable, vowel: { ...syllable.vowel, s: glide, b: first.b }, coda: rest }]; // travail, soleil
    if (mode === "close" || !syllable.vowel) return [syllable];
    const final = syllable.coda.at(-1)?.s;
    let moved = 0;
    if (LIQUIDS.has(final) && OBSTRUENTS.has(syllable.coda.at(-2)?.s)) moved = 2; // table, Notre-Dame
    else if (i === syllables.length - 1 && (final === "j" || final === "ɲ")) moved = 1; // fille, montagne
    if (!moved) return [syllable];
    return [
      { ...syllable, coda: syllable.coda.slice(0, -moved) },
      { onset: syllable.coda.slice(-moved), vowel: null, coda: [], added: true },
    ];
  });
}

/** Writes one syllable: pieces [letters, tags], where a tag is the trace piece of a sound. */
function spellSyllable(syllable, { family, mode, last, next, pieceOf }) {
  const out = [];
  const put = (text, kind, token) => { if (text) out.push([text, token ? [pieceOf(token, kind)] : []]); };
  const consonant = (s) => pick(CONSONANT_OVERRIDES[family][s] ?? CONSONANTS[s], mode);
  const { vowel } = syllable;
  let { onset, coda } = syllable;

  // ---- the vowel, which decides some letters around it
  let letters = "";
  let vowelTokens = [vowel];
  let ending = "";
  if (vowel) {
    const { s } = vowel;
    const lastOnset = onset.at(-1)?.s;
    if (s === "aɪɚ" || s === "aʊɚ") letters = pick(WITH_R[s.slice(0, -1)], mode);
    else if (RHOTICS.has(coda[0]?.s) && WITH_R[s]) {
      letters = pick(WITH_R[s], mode);
      if (mode === "close" && coda[0].s === "ʁ") letters += "h"; // AFR-103
      vowelTokens = [vowel, coda[0]];
      coda = coda.slice(1);
    } else if (s === "aɪ") {
      letters = !lastOnset || lastOnset === "j" ? "eye" : "y"; // ANG-101
      if (letters === "y" && coda.length === 1 && coda[0].s !== "s") ending = "e";
    } else if (s === "u" && lastOnset === "j" && onset.length > 1 && mode === "close" && family === "en") {
      letters = "ew"; // AEN-104: few, music
      vowelTokens = [onset.at(-1), vowel];
      onset = onset.slice(0, -1);
    } else if (s === "ʊ" && mode === "native" && BOOK_AS_U.has(coda[0]?.s)) letters = "u"; // AEN-103: full, push
    else letters = pick((VOWEL_OVERRIDES[family][s] ?? VOWELS[s])[coda.length ? 1 : 0], mode);
  } else if (syllable.added) letters = "uh";

  // ---- the onset
  onset.forEach((token, i) => {
    let text = consonant(token.s);
    const after = i + 1 < onset.length ? consonant(onset[i + 1].s) : letters;
    if (text === "g" && /^[eiy]/u.test(after)) text = "gh"; // ANG-102
    put(text, "onset", token);
  });

  if (vowel) {
    const tags = vowelTokens.map((token) => pieceOf(token, token.vowel ? "nucleus" : onset.includes(token) || token.s === "j" ? "onset" : "coda"));
    out.push([letters, tags]);
    if (isNasal(vowel.s)) {
      const following = coda[0]?.s ?? next?.onset[0]?.s; // AFR-101
      out.push([mode === "close" ? "ⁿ" : ["p", "b"].includes(following) ? "m" : "n", [pieceOf(vowel, "nucleus")]]);
    }
  } else if (syllable.added) out.push([letters, [EPENTHETIC, pieceOf(onset.at(-1), "coda")]]);

  // ---- the final
  coda.forEach((token, i) => {
    let text = consonant(token.s);
    const previous = i ? coda[i - 1].s : null;
    const end = last && i === coda.length - 1;
    if (token.s === "tʃ" && !previous) text = "tch";
    if (token.s === "ŋ" && coda[i + 1]?.s === "k") text = "n"; // sink
    if (token.s === "x" && mode === "native") text = "k";
    if (token.s === "s" && end && !["p", "t", "k", "f", "θ"].includes(previous)) text = "ss"; // ANG-102: not read as z
    if (token.s === "l" && last && coda.length === 1 && letters === "u" && vowel.s === "ʊ") text = "ll"; // full
    if (token.s === "z" && end && !previous && (CHECKED.has(vowel?.s) || vowel?.s === "ə")) text = "zz";
    put(text, "coda", token);
  });
  if (ending) out.push([ending, out.at(-1)[1]]);

  // ---- a syllable that looks like another word (ANG-103)
  const text = out.map(([t]) => t).join("");
  const at = out.findIndex(([t, tags]) => t === letters && tags.length);
  // loud: the eye stops at low; found and owl are read right
  const seen = coda.length && !["n", "l"].includes(coda[0].s) ? out.slice(0, at + 1).map(([t]) => t).join("") : text;
  if (vowel?.s === "aʊ" && OW_WORDS.has(seen)) out[at][0] = "aow";
  const instead = (vowel?.s === "ʊ" ? MISREAD_BOOK : MISREAD)[text];
  if (instead) {
    // the change is in the middle: the letters around it keep their sounds
    return new Tagged(text, out.flatMap(([t, tags]) => Array(t.length).fill(tags))).map(() => instead);
  }
  return new Tagged(out.map(([t]) => t).join(""), out.flatMap(([t, tags]) => Array(t.length).fill(tags)));
}

/** Spells one IPA word (no spaces): the same result shape as core/pipeline.js#spellWord. */
export function convertItem(item, ctx) {
  const family = familyOf(ctx.language);
  const { tokens, unknown } = tokenize(item);
  if (unknown.length) warn(ctx, "unknown-symbol", `unknown IPA symbols dropped from "${item}": ${unknown.join(" ")}`, item);
  let syllables = syllabify(tokens, family);
  // capitals mark one syllable, and only where there is a choice (ANG-003)
  const stressed = syllables.length > 1 && ctx.uppercaseStress ? tokens.find((t) => t.stress) : null;
  if (family === "fr") syllables = repairFinals(syllables, ctx.mode);

  const trace = current();
  const ids = new Map();
  const pieceOf = (token, kind) => {
    if (!trace) return null;
    if (!ids.has(token.a)) {
      const slot = { [kind === "nucleus" ? "vowel" : kind]: token.s };
      ids.set(token.a, addPiece({ kind, a: trace.base + token.a, b: trace.base + token.b, norm: token.s, slot }));
    }
    return ids.get(token.a);
  };

  const parts = syllables.map((syllable, i) => {
    let tagged = spellSyllable(syllable, { family, mode: ctx.mode, last: i === syllables.length - 1, next: syllables[i + 1], pieceOf });
    if (stressed && syllable.vowel?.a === stressed.a) tagged = tagged.map((text) => text.toUpperCase());
    if (trace) emit(tagged);
    return tagged.text;
  });
  return { vie: parts.filter(Boolean).join("-"), slots: syllables, violations: [], source: item, unknown };
}
