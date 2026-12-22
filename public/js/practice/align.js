// Which Vietify sound each Pronunciada sound is, so the map lines can be coloured by syllable (S14).
// The two transcriptions differ (other symbols, clusters, eSpeak vs dictionary readings), so the
// sounds are aligned by edit distance with a phonetic cost, not matched by position.
//
// A trace (api.js#textToVietifyTrace) gives the IPA units { key, norm } and the spelled columns
// { parts: [{ t, keys, epen }] }; a result gives words[].phones[] with prob (result.js).

import { PASS } from "./result.js";
import { VOWELS } from "./text/zipa.js";

// symbols the two sides write differently for the same sound
const SAME = { g: "ɡ", r: "ɹ", ɾ: "ɹ", ʁ: "ɹ", ʀ: "ɹ", ɻ: "ɹ", ɫ: "l", ɐ: "a", ɑ: "a" };
const LIGATURES = { ʦ: ["t", "s"], ʣ: ["d", "z"], ʧ: ["t", "ʃ"], ʤ: ["d", "ʒ"] };
const NASAL = "\u0303";
const GAP = 0.7;
// between syllables: hyphen, space, punctuation; not ' or : (close spelling marks inside a syllable)
const SEPARATOR = /([\s\-,.;!?…"“”«»()[\]¿¡—–]+)/u;

/** The base sounds of an IPA string: one per letter, modifiers and length dropped, nasal kept. */
export function soundsOf(ipa) {
  const out = [];
  for (const c of ipa.normalize("NFD")) {
    if (c === NASAL && out.length) out[out.length - 1] += NASAL;
    else if (LIGATURES[c]) out.push(...LIGATURES[c]);
    else if (/\p{L}/u.test(c) && !/\p{Lm}/u.test(c)) out.push(SAME[c] ?? c);
  }
  return out;
}

const isVowel = (sound) => VOWELS.has(sound[0]);

function cost(a, b) {
  if (a === b) return 0;
  if (a[0] === b[0]) return 0.2; // nasal or not
  const va = isVowel(a);
  if (va !== isVowel(b)) return 1.5; // more than two gaps: never pair a vowel with a consonant
  return va ? 0.5 : 0.6;
}

/** Edit-distance alignment: for each item of `b`, the indexes of `a` paired with it. */
function align(a, b) {
  const n = a.length;
  const m = b.length;
  const d = Array.from({ length: n + 1 }, (_, i) => Float64Array.from({ length: m + 1 }, (__, j) => (i + j) * GAP));
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      d[i][j] = Math.min(d[i - 1][j - 1] + cost(a[i - 1], b[j - 1]), d[i - 1][j] + GAP, d[i][j - 1] + GAP);
    }
  }
  const pairs = Array.from({ length: m }, () => []);
  for (let i = n, j = m; i > 0 && j > 0;) {
    if (d[i][j] === d[i - 1][j - 1] + cost(a[i - 1], b[j - 1])) pairs[--j].push(--i);
    else if (d[i][j] === d[i - 1][j] + GAP) i--;
    else j--;
  }
  return pairs;
}

/**
 * The lowest prob of the Pronunciada sounds paired with each IPA unit: Map key → prob. A unit no
 * sound is paired with is left out (not coloured). Sounds of an omitted word count as 0.
 */
export function unitProbs(result, units) {
  const heard = [];
  for (const word of result?.words ?? []) {
    for (const phone of word.phones ?? []) {
      for (const sound of soundsOf(phone.raw ?? phone.ipa)) heard.push({ sound, prob: word.omitted ? 0 : phone.prob });
    }
  }
  const said = units.flatMap((unit) => soundsOf(unit.norm).map((sound) => ({ sound, key: unit.key })));
  const pairs = align(heard.map((h) => h.sound), said.map((s) => s.sound));
  const probs = new Map();
  said.forEach(({ key }, j) => {
    for (const i of pairs[j]) probs.set(key, Math.min(probs.get(key) ?? 1, heard[i].prob));
  });
  return probs;
}

/**
 * A spelled column cut into syllables and the text between them: [{ t, keys }] for a syllable,
 * [{ t, sep: true }] for hyphens, spaces and punctuation. A syllable's keys are the units of its
 * letters; an added vowel (epen) is the Vietnamese repair, not a sound of the target, so it adds none.
 */
export function syllablesOf(column) {
  const out = [];
  let open = null;
  for (const part of column.parts) {
    for (const piece of part.t.split(SEPARATOR)) {
      if (!piece) continue;
      if (SEPARATOR.test(piece)) {
        out.push({ t: piece, sep: true });
        open = null;
        continue;
      }
      if (!open) out.push(open = { t: "", keys: [] });
      open.t += piece;
      if (!part.epen) for (const key of part.keys) if (!open.keys.includes(key)) open.keys.push(key);
    }
  }
  return out;
}

/** "ok", "bad" or null (no paired sound) for a syllable or unit, from the lowest prob of its keys. */
export function markOf(keys, probs) {
  const known = keys.filter((key) => probs.has(key)).map((key) => probs.get(key));
  if (!known.length) return null;
  return Math.min(...known) >= PASS ? "ok" : "bad";
}
