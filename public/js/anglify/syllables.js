// A word as syllables of sounds: { onset: [token], vowel: token | null, coda: [token] }, where a token is
// { s: symbol, mod: "" | ʲ ʰ ʱ, long, stress, a, b (offsets in the IPA) or piece (its trace piece) }.
// They come from the IPA of a word (`tokenize`, `syllabify`) or from the slots of pinyin, Hepburn and
// Hangul (`fromSlots`).
//
// The Vietnamese parser (inputs/ipa/parser.js) makes a syllable of every extra consonant; English keeps
// clusters together, so consonants between two vowels are shared out here: the next syllable takes the
// longest onset its language allows (ANG-002).

import { LAYERS, isOnset } from "./layers.js";
import { CHECKED, MODIFIERS, RHOTICS, SYMBOLS, VOWEL_SYMBOLS } from "./sounds.js";

/** { tokens, unknown }: the sounds of a word. */
export function tokenize(ipa, family) {
  const tokens = [];
  const unknown = [];
  let stress = false;
  let at = 0;
  while (at < ipa.length) {
    if (ipa[at] === "ˈ") { stress = true; at++; continue; }
    // English t + s are two sounds: nights, outside
    const s = SYMBOLS.find((symbol) => ipa.startsWith(symbol, at) && !(family === "en" && (symbol === "ts" || symbol === "dz")));
    if (!s) {
      const char = String.fromCodePoint(ipa.codePointAt(at));
      unknown.push(char);
      at += char.length;
      continue;
    }
    const vowel = VOWEL_SYMBOLS.has(s);
    const token = { s, mod: "", long: false, a: at, b: at + s.length, vowel, stress: vowel && stress };
    if (vowel) stress = false;
    else if (ipa[token.b] in MODIFIERS) token.mod = ipa[token.b++];
    if (ipa[token.b] === "ː") { token.long = true; token.b++; }
    tokens.push(token);
    at = token.b;
  }
  return { tokens, unknown };
}

const legal = (run, family) => isOnset(run.map((t) => t.s), family);

const NOT_FINAL = new Set(["h", "w", "j", "ɥ"]);

/** How many of the consonants `run` between `vowel` and `next` stay with `vowel`. */
function codaLength(vowel, run, next, family) {
  if (!run.length) return 0;
  let split = 0;
  while (!legal(run.slice(split), family)) split++;
  if (!LAYERS[family].shortVowels || split) return split;
  const [first] = run;
  if (RHOTICS.has(first.s)) return family === "en" && !next.stress && ["ɑ", "ɛ", "ɪ", "ʊ", "ɔ", "æ", "ʌ", "ɒ"].includes(vowel.s) ? 1 : 0; // MERR-ee, dih-REK-shun
  if (!CHECKED.has(vowel.s) || NOT_FINAL.has(first.s) || !legal(run.slice(1), family)) return 0;
  if (!next.stress) return 1; // LET-ər
  // before a stressed vowel p t k and s + consonant open its syllable: ta-TOO, fruh-STRAY-shən
  if (["p", "t", "k"].includes(first.s) || (first.s === "s" && run.length > 1)) return 0;
  return ["æ", "ɒ", "ʊ"].includes(vowel.s) ? 1 : 0; // bal-AY; ih, eh and uh can end a syllable
}

// fire, hour are one syllable to the eye; power, dryer, iron are not (ANG-104)
const FUSED_OUR = new Set(["", "s", "f l", "s k"]);

/** power -> POW-er: a diphthong + er that no English spelling writes in one syllable is cut. */
function splitTriphthong({ onset, vowel, coda }) {
  const sounds = onset.map((t) => t.s).join(" ");
  const cut = vowel.s === "aʊɚ" ? !FUSED_OUR.has(sounds) || coda.length
    : vowel.s === "aɪɚ" && (sounds.endsWith("ɹ") || (!onset.length && coda.length));
  if (!cut) return [{ onset, vowel, coda }];
  const middle = vowel.b - 1;
  return [
    { onset, vowel: { ...vowel, s: vowel.s.slice(0, -1), b: middle }, coda: [] },
    { onset: [], vowel: { ...vowel, s: "ɚ", a: middle, stress: false }, coda },
  ];
}

/** The syllables of one word; a word without a vowel is one syllable of consonants. */
export function syllabify(tokens, family) {
  const vowels = tokens.map((t, i) => (t.vowel ? i : -1)).filter((i) => i >= 0);
  if (!vowels.length) return tokens.length ? [{ onset: tokens, vowel: null, coda: [] }] : [];
  const syllables = [];
  let start = 0;
  vowels.forEach((at, n) => {
    const nextVowel = vowels[n + 1] ?? null;
    const run = tokens.slice(at + 1, nextVowel ?? tokens.length);
    const keep = nextVowel === null ? run.length : codaLength(tokens[at], run, tokens[nextVowel], family);
    syllables.push({ onset: tokens.slice(start, at), vowel: tokens[at], coda: run.slice(0, keep) });
    start = at + 1 + keep;
  });
  // the first half of a doubled consonant closes the syllable before it (AIT-101)
  syllables.slice(1).forEach(({ onset }, i) => {
    if (onset[0]?.long && !syllables[i].coda.length) syllables[i].coda = [{ ...onset[0], half: true }];
  });
  return syllables.flatMap(splitTriphthong);
}

const DIPHTHONGS = { aɪ: "aɪ", aj: "aɪ", eɪ: "eɪ", ej: "eɪ", ɔɪ: "ɔɪ", oɪ: "ɔɪ", oj: "ɔɪ", aʊ: "aʊ", oʊ: "oʊ" };

/** The syllables of the slots of pinyin/slots.js, hepburn/slots.js or hangul/slots.js. */
export function fromSlots(slots) {
  return slots.flatMap((slot, i) => {
    const token = (s, piece, more) => ({ s, mod: "", long: false, piece: slot.pc?.[piece], ...more });
    const onset = [];
    if (slot.onset) onset.push(token(slot.onset, "onset"));
    if (slot.medial) onset.push(token(slot.medial, "nucleus"));
    const coda = slot.coda ? [token(slot.coda, "coda", { half: "ptkɡsfbdz".includes(slot.coda) })] : [];
    const { tone, rhotic } = slot;
    if (!slot.vowel) return [{ onset, vowel: null, coda, tone, rhotic }];
    const joined = slot.offglide ? DIPHTHONGS[slot.vowel + slot.offglide] : slot.vowel;
    if (joined) return [{ onset, vowel: token(joined, "nucleus", { vowel: true, long: slot.long }), coda, tone, rhotic }];
    // ui, 의: English has no such diphthong
    return [
      { onset, vowel: token(slot.vowel, "nucleus", { vowel: true }), coda: [] },
      { onset: [], vowel: token("i", "nucleus", { vowel: true }), coda, tone, rhotic },
    ];
  });
}
