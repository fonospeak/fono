// Text -> Pronunciada target in the browser (S13, S18): the port of pronunciada 1.4.1 core.phones_for for
// en fr es it pt ru de ko zh, so any typed sentence can be scored. Same JSON as tools/make_targets.py (checked by
// tools/port_check.py). The lexicon files are Pronunciada's, copied to public/practice/lex/.

import { num2words } from "./numbers.js";
import { isValid } from "./zipa.js";
import { JIEBA_URL, wordsLoaded } from "../../script/hanzi.js";

const MAX_TEXT_CHARS = 10000;
const MAX_WORD_LETTERS = 100;
const INVISIBLE = /[\u00ad\ufeff\u200b-\u200f\u202a-\u202e\u2060-\u2064]/gu;
const LONG_RUN = new RegExp(`[\\p{L}\\p{Nl}\\p{No}]{${MAX_WORD_LETTERS + 1},}`, "u");

export class TextError extends Error {
  name = "TextError";
}

/** The prompt as clean text (pronunciada.text.base.prepare_text). */
export function prepareText(text, lang) {
  if (text == null) throw new TextError("text is empty");
  text = String(text);
  if ([...text].length > MAX_TEXT_CHARS) throw new TextError(`text is longer than ${MAX_TEXT_CHARS} characters`);
  text = text.replace(INVISIBLE, "")
    .replace(/[\u0000-\u001f\u007f-\u009f]/gu, " ")
    .replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/gu, "");
  if (!text.trim()) throw new TextError("text is empty");
  if (lang === "zh") return text; // the rest is for languages written with spaces
  text = text.replace(/[\uff10-\uff19\uff21-\uff3a\uff41-\uff5a]/gu, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replaceAll("\u3000", " ");
  if (!text.trim()) throw new TextError("text is empty");
  const run = LONG_RUN.exec(text);
  if (run) throw new TextError(`text has a run of ${[...run[0]].length} letters with no space`);
  return text;
}

function validate(ref) {
  ref.words.forEach((w, wi) => {
    const [s0, s1] = w.syllables;
    const [p0, p1] = w.phones;
    if (!(s0 >= 0 && s0 <= s1 && s1 <= ref.syllables.length && p0 >= 0 && p0 < p1 && p1 <= ref.phones.length)) throw new TextError(`word ${wi} has bad spans`);
  });
  let end = 0;
  ref.syllables.forEach((s, si) => {
    const [p0, p1] = s.phones;
    if (p0 !== end || p1 <= p0) throw new TextError(`syllable ${si} phones not contiguous`);
    end = p1;
    if (ref.phones.slice(p0, p1).filter((p) => p.nucleus).length !== 1) throw new TextError(`syllable ${si} must have exactly one nucleus`);
  });
  if (end !== ref.phones.length) throw new TextError("phones not fully covered by syllables");
  for (const p of ref.phones) {
    if (!isValid(p.ipa)) throw new TextError(`phone ${p.ipa} is not valid ZIPA IPA`);
    for (const [alt] of p.alts) if (alt && !isValid(alt)) throw new TextError(`alt ${alt} is not valid ZIPA IPA`);
  }
}

const OOV_STRIP = /[^\p{L}\p{N}_\s-]/gu;

/** Per word: read by letter rules (pronunciada.word_lang.oov_words) and uncertain (uncertain_word.flags). */
function flags(ref) {
  const oovSet = new Set(ref.warnings.filter((w) => w.startsWith("oov:")).map((w) => w.slice(4)));
  const oov = ref.words.map((w) => oovSet.has(w.text.replace(OOV_STRIP, "").toLowerCase()) || oovSet.has(w.text.toLowerCase()));
  const mixed = ref.words.some((w) => /\p{Ll}/u.test(w.text));
  const upper = (s) => /[\p{Lu}\p{Lt}]/u.test(s) && !/\p{Ll}/u.test(s);
  const uncertain = ref.words.map((w, i) => oov[i] || /\p{Nd}/u.test(w.text) || (mixed && [...w.text].length > 1 && upper(w.text)));
  return { oov, uncertain };
}

const MAX_ALTS = 3;

/** r20.number_alternatives for Spanish (the only language whose round-20 number readings are on in 1.4.1). */
function numberAlternatives(text) {
  const m = /^(\p{Nd}[\p{Nd}\u00a0\u202f\u2009 ]*)([^\p{Nd}]*)$/u.exec(text.trim());
  if (!m) return [];
  const digits = m[1].replace(/[^\p{Nd}]/gu, "");
  if (!digits || digits.length > 7) return [];
  if (m[2] && !/^[^\p{L}\p{N}_]*$/u.test(m[2])) return []; // ordinals, units glued to the number: leave as they are
  const out = [];
  try {
    const card = num2words(BigInt(digits), "es");
    out.push(card);
    if (card.endsWith("uno")) out.push(card.slice(0, -1)); // "veintiún", "un" before a noun
  } catch {
    return [];
  }
  const seen = new Set();
  const res = [];
  for (let x of out) {
    x = x.replaceAll("-", " ").replaceAll(",", " ").trim();
    if (x && !seen.has(x)) { seen.add(x); res.push(x); }
  }
  return res;
}

/** r20.text_fragments for Spanish: the other readings of a number word, as references of their own. */
function textFragments(g2p, ref, wi) {
  const frags = [];
  const word = ref.words[wi];
  if (g2p.lang === "es" && /\p{Nd}/u.test(word.text)) {
    for (const alt of numberAlternatives(word.text).slice(0, MAX_ALTS + 1)) {
      let r;
      try {
        r = g2p.reference(alt);
      } catch {
        continue;
      }
      if (r.words.length && !r.warnings.length) frags.push(r);
    }
  }
  const key = (phones) => phones.map((p) => p.ipa).join("\u0000");
  const seen = new Set([key(ref.phones.slice(...word.phones))]);
  const out = [];
  for (const f of frags) {
    const k = key(f.phones);
    if (!seen.has(k)) { seen.add(k); out.push(f); }
  }
  return out.slice(0, MAX_ALTS);
}

const syllablesOf = (ref, s0, s1) => ref.syllables.slice(s0, s1).map((sy) => ({
  text: sy.text ?? "", stress: sy.stress, tone: sy.tone ?? null, tone_lexical: sy.tone_lexical ?? null, tone_alts: [...(sy.tone_alts ?? [])],
  phones: ref.phones.slice(...sy.phones).map((p) => ({ ipa: p.ipa, nucleus: p.nucleus, alts: p.alts.map(([a, x]) => [a, x]), tense: p.tense ?? null, length: null })),
}));

/** The target of `text` (core.phones_for: target_from_reference with the round-20 number readings, on for Spanish only). */
export function phonesFor(g2p, text) {
  const ref = g2p.reference(prepareText(text, g2p.lang));
  validate(ref);
  const alts = ref.words.map((_, wi) => textFragments(g2p, ref, wi));
  const { oov, uncertain } = flags(ref);
  return {
    format: "pronunciada-target",
    version: 1,
    lang: ref.lang,
    text: ref.text,
    warnings: [...ref.warnings],
    words: ref.words.map((w, wi) => ({
      text: w.text,
      char_span: [...w.span],
      syllables: syllablesOf(ref, ...w.syllables),
      alternatives: alts[wi].map((f) => syllablesOf(f, 0, f.syllables.length)),
      uncertain: uncertain[wi],
      oov: oov[wi],
    })),
  };
}

// ------------------------------------------------------------------ front-ends: one module per language, loaded on demand

const FRONT_ENDS = {
  en: () => import("./en.js"),
  fr: () => import("./fr.js"),
  es: () => import("./es.js"),
  it: () => import("./it.js"),
  pt: () => import("./pt.js"),
  ru: () => import("./ru.js"),
  de: () => import("./de.js"),
  ko: () => import("./ko.js"),
  zh: () => import("./zh.js"),
};

/** Per Pronunciada language: the lexicon files of public/practice/lex/ the front-end is built from (nested = another language's, German reads English too). */
export const LEX_FILES = {
  en: { lexicon: "en.tsv.gz", lts: "en_lts.tsv.gz" },
  fr: { lexicon: "fr.tsv.gz", lts: "fr_lts.tsv.gz" },
  es: { words: "es_words.txt.gz" },
  it: { lexicon: "it.tsv.gz", lts: "it_lts.tsv.gz" },
  pt: { known: "pt.tsv.gz" },
  ru: { stress: "ru.tsv.gz", stressModel: "ru_stress.tsv.gz", extra: "ru_stress_extra.tsv.gz", fix: "ru_stress_fix.tsv.gz", vowels: "ru_vowels.json" },
  de: { lexicon: "de.tsv.gz", lts: "de_lts.tsv.gz", english: { lexicon: "en.tsv.gz", lts: "en_lts.tsv.gz" } },
  ko: {}, // Hangul is read by rules alone
  zh: {}, // its libraries are in vendor/ (zh.js)
};

export const TEXT_LANGUAGES = Object.keys(LEX_FILES);

/** A front-end from the text of its lexicon files (the same keys as LEX_FILES[lang]). */
export async function frontEndFor(lang, data) {
  const load = FRONT_ENDS[lang];
  if (!load) throw new RangeError(`no text front-end for ${lang}`);
  return (await load()).create(data);
}

/** { key: file name | nested files } -> { key: text }, `read` giving the text of one file. */
export async function readFiles(files, read) {
  const out = {};
  await Promise.all(Object.entries(files).map(async ([key, file]) => {
    out[key] = typeof file === "string" ? await read(file) : await readFiles(file, read);
  }));
  return out;
}

// ------------------------------------------------------------------ browser: load the lexicon once per language

const lexUrl = (name) => `practice/lex/${name}`;

async function fetchText(name) {
  const url = lexUrl(name);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  if (!name.endsWith(".gz")) return response.text();
  const stream = response.body.pipeThrough(new DecompressionStream("gzip")).pipeThrough(new TextDecoderStream());
  let text = "";
  for await (const piece of stream) text += piece;
  return text;
}

const loading = new Map();
const namesOf = (files) => Object.values(files).flatMap((file) => (typeof file === "string" ? [file] : namesOf(file)));

/** Whether loadFrontEnd(lang) needs no download: loaded on this page, or kept by the service worker. */
export async function frontEndDownloaded(lang) {
  if (loading.has(lang) || (lang === "zh" && wordsLoaded())) return true;
  const urls = lang === "zh" ? [JIEBA_URL] : namesOf(LEX_FILES[lang]).map(lexUrl);
  try {
    return (await Promise.all(urls.map((url) => caches.match(url)))).every(Boolean);
  } catch { return false; } // no Cache Storage
}

/**
 * The text front-end of one Pronunciada language code (one of TEXT_LANGUAGES), for phonesFor(g2p, text).
 * Downloads that language's lexicon once (the service worker keeps it) and imports only its module;
 * rejects with a RangeError for any other code (see TEXT_LANGUAGES).
 */
export function loadFrontEnd(lang = "en") {
  if (!Object.hasOwn(LEX_FILES, lang)) return Promise.reject(new RangeError(`no text front-end for ${lang}`));
  if (!loading.has(lang)) {
    const p = readFiles(LEX_FILES[lang], fetchText).then((data) => frontEndFor(lang, data));
    p.catch(() => loading.delete(lang));
    loading.set(lang, p);
  }
  return loading.get(lang);
}
