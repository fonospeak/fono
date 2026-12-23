// Phrase lists that come with the site (tools/make_targets.py --lists, from practice/lists/*.tsv), their
// targets already built. A list has the shape of a learner's own (lists.js), plus `source` and the targets.

import { SCORER_LANGUAGE } from "./scorer.js";
import { letterTarget } from "./hangul.js";

const DIR = "practice/lists/";
const cache = new Map(); // file -> promise of its data; a failed load is dropped, so it is asked again

function load(file, shape) {
  if (!cache.has(file)) {
    cache.set(file, fetch(DIR + file)
      .then((response) => { if (!response.ok) throw new Error(`${file}: ${response.status}`); return response.json(); })
      .then(shape)
      .catch((error) => { cache.delete(file); console.warn(error); return null; }));
  }
  return cache.get(file);
}

/** The index entries ({ id, language, title, count, source }) judged as `language`; [] when they cannot be loaded. */
export async function shippedLists(language) {
  const index = await load("index.json", (data) => data);
  return (index ?? []).filter((list) => SCORER_LANGUAGE[list.language] === SCORER_LANGUAGE[language]);
}

/** The target the scorer reads, from the short form of a list file (tools/make_targets.py#slim). */
export const fullTarget = (words, lang, text) => ({ format: "pronunciada-target", version: 1, lang, text, warnings: [], words: words.map((word) => ({
  alternatives: [], uncertain: false, oov: false, ...word, syllables: word.syllables.map((syllable) => ({
    text: "", stress: null, tone: null, tone_lexical: null, tone_alts: [], ...syllable,
    phones: syllable.phones.map((phone) => ({ nucleus: false, alts: [], tense: null, length: null, ...phone })) })) })) });

const withTargets = (list) => ({ ...list, items: list.items.map((item) => {
  const target = fullTarget(item.target.words, list.scorer, item.text);
  return { ...item, target: list.scorer === "ko" ? letterTarget(target) : target };
}) });

/** The list with its targets, or null when there is none or it cannot be loaded. */
export async function openShipped(id) {
  return /^[a-z0-9-]+$/u.test(id) ? load(`${id}.json`, withTargets) : null;
}
