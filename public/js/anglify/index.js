// anglify: IPA -> American English respelling ("HOR-muzz"), the second target next to the Vietnamese
// spelling. It shares everything before the spelling (eSpeak, engines, French liaison, the pinyin, Hepburn
// and Hangul parsers, trace); a context with `target: "en"` sends the clean-up and the spelling of a word
// here: `convertItem` from inputs/ipa/frontend.js, `convertSlots` from core/pipeline.js. No Python twin: the rules
// and their examples are in userGuide/anglify/*.md, tested by test/anglify.test.js.

import { warn } from "../core/context.js";
import { getLanguage } from "../core/languages.js";
import { EPENTHETIC, Tagged, addPiece, current, emit } from "../core/trace.js";
import { LAYERS } from "./layers.js";
import {
  BOOK_AS_U, CHECKED, CONSONANTS, MISREAD, MISREAD_BOOK, MODIFIERS, OW_WORDS, RHOTICS, VOWELS, WITH_R, isNasal,
} from "./sounds.js";
import { fromSlots, syllabify, tokenize } from "./syllables.js";

const familyOf = (language) => getLanguage(language).family;

export { cleanIpa } from "./clean.js";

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

// desu, masu: the u of these endings is not said (AJA-104)
const SILENT_U = { d: "e", m: "a" };

function dropFinalU(syllables, mode) {
  const [stem, end] = syllables.slice(-2);
  const silent = mode === "native" && end?.onset.length === 1 && end.onset[0].s === "s" && end.vowel?.s === "ɯ" && !end.vowel.long
    && stem.onset.length === 1 && stem.vowel?.s === SILENT_U[stem.onset[0].s] && !stem.coda.length;
  return silent ? [...syllables.slice(0, -2), { ...stem, coda: end.onset }] : syllables;
}

// the vowel of zhi chi shi ri and of zi ci si (AZH-104)
const SYLLABIC = { ʈʂ: "ur", ʈʂʰ: "ur", ʂ: "ur", ʐ: "uh", ts: "uh", tsʰ: "uh", s: "uh" };
/** Mandarin tones, as a sign after the syllable (AZH-108). */
const TONE_SIGNS = { 1: "¯", 2: "ˊ", 3: "ˇ", 4: "ˋ" };

const HALF = { tʃ: "t", dʒ: "d", ts: "t", dz: "d" };

/** Writes one syllable: pieces [letters, tags], where a tag is the trace piece of a sound. */
function spellSyllable(syllable, { family, mode, last, next, pieceOf }) {
  const out = [];
  const put = (text, kind, token) => { if (text) out.push([text, token ? [pieceOf(token, kind)] : []]); };
  const layer = LAYERS[family];
  const consonant = ({ s, mod }) => pick(layer.consonants?.[s] ?? CONSONANTS[s], mode) + (mod && mode === "close" ? MODIFIERS[mod] : "");
  const { vowel, rhotic } = syllable;
  let { onset, coda } = syllable;
  if (mode === "native") {
    if (layer.singles && coda[0]?.half) coda = []; // AIT-101
    if (rhotic) coda = []; // AZH-105: wánr is wahr
  }

  // ---- the vowel, which decides some letters around it
  let letters = "";
  let vowelTokens = [vowel];
  let ending = "";
  if (vowel) {
    const s = vowel.s;
    const plain = s.replace("\u0303", "");
    const lastOnset = onset.at(-1)?.s;
    const closed = coda.length || (isNasal(s) && mode === "native") ? 1 : 0;
    if (s === "aɪɚ" || s === "aʊɚ") letters = pick(WITH_R[s.slice(0, -1)], mode);
    else if (RHOTICS.has(coda[0]?.s) && WITH_R[s]) {
      letters = pick(layer.withR?.[s] ?? WITH_R[s], mode);
      if (mode === "close" && coda[0].mod) letters += MODIFIERS[coda[0].mod];
      if (mode === "close" && coda[0].s === "ʁ") letters += "h"; // AFR-103
      vowelTokens = [vowel, coda[0]];
      coda = coda.slice(1);
    } else if (plain === "aɪ") {
      letters = !lastOnset || ["j", "ɲ", "ʎ"].includes(lastOnset) ? "eye" : "y"; // ANG-101
      if (letters === "y" && coda.length === 1 && !["s", "ʃ", "ç", "ts"].includes(coda[0].s)) ending = "e";
    } else if (s === "u" && lastOnset === "j" && onset.length > 1 && mode === "close" && family === "en") {
      letters = "ew"; // AEN-104: few, music
      vowelTokens = [onset.at(-1), vowel];
      onset = onset.slice(0, -1);
    } else if (family === "zh" && s === "ə" && rhotic && !coda.length) letters = pick(WITH_R.ə, mode); // èr
    else if (family === "zh" && s === "ɨ" && mode === "native") letters = SYLLABIC[lastOnset] ?? "uh"; // ng, hm
    else if (family === "zh" && s === "i" && coda[0]?.s === "ŋ") letters = "i"; // bing, not beeng
    else if (family === "zh" && s === "y" && !lastOnset && mode === "native") letters = "yew";
    else if (family === "ja" && s === "e" && vowel.long && mode === "native") letters = "ay"; // sensei
    else if (family === "en" && s === "ʊ" && mode === "native" && BOOK_AS_U.has(coda[0]?.s)) letters = "u"; // AEN-103: full, push
    else letters = pick((layer.vowels?.[s] ?? VOWELS[s])[closed], mode);
    if (layer.markLong && vowel.long && mode === "close") letters += ":"; // AJA-102
  } else if (syllable.added) letters = "uh";

  // Mandarin yi, yin, ying have no consonant but begin like English yeast
  if (family === "zh" && vowel?.s === "i" && !onset.length) letters = `y${letters}`;

  // ---- the onset
  onset.forEach((token, i) => {
    let text = consonant(token);
    if (token.s === "ɥ" && !i && family === "zh" && mode === "native") text = "yw"; // yue
    const after = i + 1 < onset.length ? consonant(onset[i + 1]) : letters;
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
    let text = layer.finals?.[token.s] ?? consonant(token);
    if (token.half) text = HALF[token.s] ?? text;
    const previous = i ? coda[i - 1].s : null;
    const end = last && i === coda.length - 1;
    if (token.s === "tʃ" && !previous && !token.half) text = "tch";
    const follows = coda[i + 1]?.s ?? next?.onset[0]?.s;
    if (token.s === "ŋ" && (coda[i + 1]?.s === "k" || (family !== "en" && ["k", "ɡ", "x"].includes(follows)))) text = "n"; // sink, danke
    if (token.s === "x" && mode === "native") text = "k";
    if (token.s === "s" && end && !["p", "t", "k", "f", "θ"].includes(previous)) text = "ss"; // ANG-102: not read as z
    if (token.s === "l" && last && coda.length === 1 && letters === "u" && vowel.s === "ʊ") text = "ll"; // full
    if (token.s === "z" && end && !previous && (CHECKED.has(vowel?.s) || vowel?.s === "ə")) text = "zz";
    put(text, "coda", token);
  });
  if (ending) out.push([ending, out.at(-1)[1]]);
  if (rhotic && !(vowel.s === "ə" && !syllable.coda.length)) put("r", "nucleus", vowel); // AZH-105

  // ---- a syllable that looks like another word (ANG-103)
  const text = out.map(([t]) => t).join("");
  const at = out.findIndex(([t, tags]) => t === letters && tags.length);
  // loud: the eye stops at low; found and owl are read right
  const seen = coda.length && !["n", "l"].includes(coda[0].s) ? out.slice(0, at + 1).map(([t]) => t).join("") : text;
  if (vowel?.s.startsWith("aʊ") && OW_WORDS.has(seen)) out[at][0] = "aow";
  const instead = (vowel?.s === "ʊ" ? MISREAD_BOOK : MISREAD)[text];
  if (instead) {
    // the change is in the middle: the letters around it keep their sounds
    return new Tagged(text, out.flatMap(([t, tags]) => Array(t.length).fill(tags))).map(() => instead);
  }
  return new Tagged(out.map(([t]) => t).join(""), out.flatMap(([t, tags]) => Array(t.length).fill(tags)));
}

/** Spells the syllables of one word and joins them. `register(token, kind)` gives the trace piece of a sound. */
function spellSyllables(syllables, ctx, { family, stressed = null, register }) {
  if (family === "fr") syllables = repairFinals(syllables, ctx.mode);
  if (family === "ja") syllables = dropFinalU(syllables, ctx.mode);
  const trace = current();
  const pieceOf = (token, kind) => (trace ? register(token, kind) : null);
  const parts = syllables.map((syllable, i) => {
    let tagged = spellSyllable(syllable, { family, mode: ctx.mode, last: i === syllables.length - 1, next: syllables[i + 1], pieceOf });
    if (stressed && syllable.vowel?.a === stressed.a) tagged = tagged.map((text) => text.toUpperCase());
    if (TONE_SIGNS[syllable.tone]) tagged = tagged.map((text) => text + TONE_SIGNS[syllable.tone]);
    if (trace) emit(tagged);
    return tagged.text;
  });
  return parts.filter(Boolean).join("-");
}

/** Spells one IPA word (no spaces): the same result shape as core/pipeline.js#spellWord. */
export function convertItem(item, ctx) {
  const family = familyOf(ctx.language);
  const { tokens, unknown } = tokenize(item, family);
  if (unknown.length) warn(ctx, "unknown-symbol", `unknown IPA symbols dropped from "${item}": ${unknown.join(" ")}`, item);
  const syllables = syllabify(tokens, family);
  // capitals mark one syllable, and only where there is a choice (ANG-003)
  const stressed = syllables.length > 1 && ctx.uppercaseStress ? tokens.find((t) => t.stress) : null;
  const trace = current();
  const ids = new Map();
  const register = (token, kind) => {
    if (!ids.has(token.a)) {
      const slot = { [kind === "nucleus" ? "vowel" : kind]: token.s + token.mod };
      ids.set(token.a, addPiece({ kind, a: trace.base + token.a, b: trace.base + token.b, norm: token.s, slot }));
    }
    return ids.get(token.a);
  };
  return { vie: spellSyllables(syllables, ctx, { family, stressed, register }), slots: syllables, violations: [], source: item, unknown };
}

/** Spells the slots of one written word (pinyin, Hepburn, Hangul), whose pieces the IPA line registered. */
export function convertSlots(slots, ctx, { source = "", unknown = [] } = {}) {
  const vie = spellSyllables(fromSlots(slots), ctx, { family: familyOf(ctx.language), register: (token) => token.piece });
  return { vie, slots, violations: [], source, unknown };
}
