// IPA word -> syllables of sounds for anglify. The Vietnamese parser (inputs/ipa/parser.js) makes a
// syllable of every extra consonant; English keeps clusters together, so consonants between two vowels
// are shared out here: the next syllable takes the longest onset its language allows (ANG-002).

import { CHECKED, ONSETS, RHOTICS, SYMBOLS, VOWEL_SYMBOLS } from "./sounds.js";

/** { tokens: [{ s, a, b, vowel, stress }], unknown }: the sounds of a word with their offsets in it. */
export function tokenize(ipa) {
  const tokens = [];
  const unknown = [];
  let stress = false;
  let at = 0;
  while (at < ipa.length) {
    if (ipa[at] === "ˈ") { stress = true; at++; continue; }
    const s = SYMBOLS.find((symbol) => ipa.startsWith(symbol, at));
    if (!s) {
      const char = String.fromCodePoint(ipa.codePointAt(at));
      unknown.push(char);
      at += char.length;
      continue;
    }
    const vowel = VOWEL_SYMBOLS.has(s);
    tokens.push({ s, a: at, b: at + s.length, vowel, stress: vowel && stress });
    if (vowel) stress = false;
    at += s.length;
  }
  return { tokens, unknown };
}

const legal = (run, family) => !run.length || (run.length === 1 ? run[0].s !== "ŋ" : ONSETS[family].has(run.map((t) => t.s).join(" ")));

const NOT_FINAL = new Set(["h", "w", "j", "ɥ"]);

/** How many of the consonants `run` between `vowel` and `next` stay with `vowel`. */
function codaLength(vowel, run, next, family) {
  if (!run.length) return 0;
  let split = 0;
  while (!legal(run.slice(split), family)) split++;
  if (family !== "en" || split) return split;
  const [first] = run;
  if (RHOTICS.has(first.s)) return !next.stress && ["ɑ", "ɛ", "ɪ", "ʊ", "ɔ", "æ", "ʌ", "ɒ"].includes(vowel.s) ? 1 : 0; // MERR-ee, dih-REK-shun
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

/** Syllables { onset, vowel, coda } of one word; a word without a vowel is one syllable of consonants. */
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
  return syllables.flatMap(splitTriphthong);
}
