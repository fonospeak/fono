// Shared machinery of Pronunciada's European text front-ends, ported from pronunciada 1.4.1
// (text/_eu_common.py, text/_eu_base.py, text/_eu_lts.py). Keep it line-for-line with the Python:
// tools/port_check.py compares the targets of both.

import { isNucleusIpa, isValid } from "./zipa.js";
import { num2words } from "./numbers.js";
import { log } from "./pylog.js";

export const P_COMMON = log(0.5);
export const P_MED = log(0.25);
export const P_LOW = log(0.1);
export const P_RARE = log(0.03);

// --------------------------------------------------------------------------- working types

export class Phone {
  constructor(ipa, nucleus = false, stress = null) {
    this.ipa = ipa;
    this.nucleus = nucleus;
    this.alts = []; // [ipa, log prior]
    this.stress = stress;
  }

  addAlt(ipa, prior) {
    ipa = ipa.normalize("NFD");
    if (ipa === this.ipa || (ipa && !isValid(ipa))) return;
    for (const alt of this.alts) {
      if (alt[0] === ipa) {
        if (prior > alt[1]) alt[1] = prior;
        return;
      }
    }
    this.alts.push([ipa, Math.min(0, prior)]);
  }
}

export class Word {
  constructor(text, span, phones = []) {
    this.text = text;
    this.span = span;
    this.phones = phones;
    this.syls = []; // [start, end, stress]
    this.norm = "";
    this.oov = false;
    this.info = {};
  }
}

// --------------------------------------------------------------------------- text helpers

export const APOS = "'’ʼ`´";
const DASHES = "-‐‑";
// Python's [^\W\d_]: a letter (or a numeric character that is not a decimal digit)
export const LETTER = "[\\p{L}\\p{Nl}\\p{No}]";
const MARK = "\\u0300-\\u036f";
const WORD = `${LETTER}[${MARK}]*(?:(?:[${APOS}]|[-‐‑]|\\.(?=${LETTER}\\.))?${LETTER}[${MARK}]*)*[${APOS}]?\\.?`;

export const pySplit = (s) => s.split(/\s+/u).filter(Boolean);
export const isAlpha = (s) => s.length > 0 && /^\p{L}+$/u.test(s);
export const isUpper = (s) => /[\p{Lu}\p{Lt}]/u.test(s) && !/\p{Ll}/u.test(s);
export const isLower = (s) => /\p{Ll}/u.test(s) && !/[\p{Lu}\p{Lt}]/u.test(s);
const codeLength = (s) => [...s].length;

export function makeTokenRe(thousandSpace, ordinals) {
  const grp = thousandSpace ? "(?:[,.\\u0020\\u00a0\\u202f]\\p{Nd}{3})+" : "(?:[,.]\\p{Nd}{3})+";
  const num = `\\p{Nd}+${grp}(?:[.,]\\p{Nd}+)?(?!\\p{Nd})|\\p{Nd}+(?:[.,]\\p{Nd}+)?`;
  const ords = ordinals ? `(?:${ordinals})(?!${LETTER})` : "(?!)";
  return new RegExp(`(?<num>(?:${num}))(?<ord>${ords})?|(?<word>${WORD})|(?<sym>[%&$€£+=@§°])`, "gu");
}

/** Word / number / symbol tokens with their [start, end) spans. */
export function tokenize(text, rx, abbrevDot = new Set()) {
  const toks = [];
  for (const m of text.matchAll(rx)) {
    const start = m.index;
    const end = start + m[0].length;
    if (m.groups.num !== undefined) {
      toks.push({ text: m[0], span: [start, end], kind: "num", ordinal: m.groups.ord ?? "", num: m.groups.num });
    } else if (m.groups.word !== undefined) {
      let s = start;
      let e = end;
      let w = text.slice(s, e);
      if (w.endsWith(".")) {
        const core = w.slice(0, -1);
        if (!(core.includes(".") || codeLength(core) === 1 || abbrevDot.has(core.toLowerCase()))) { w = core; e -= 1; }
      }
      while (w && (APOS + DASHES).includes(w[0])) { w = w.slice(1); s += 1; }
      if (!w) continue;
      toks.push({ text: w, span: [s, e], kind: "word", ordinal: "", num: "" });
    } else {
      toks.push({ text: m[0], span: [start, end], kind: "sym", ordinal: "", num: "" });
    }
  }
  return toks;
}

export function foldApos(s) {
  for (const a of "’ʼ`´") s = s.replaceAll(a, "'");
  return s.replaceAll("‐", "-").replaceAll("‑", "-");
}

export function isAcronym(tok) {
  const t = tok.replaceAll(".", "");
  const n = codeLength(t);
  return n >= 2 && isUpper(t) && isAlpha(t) && n <= 6;
}

// --------------------------------------------------------------------------- lexicon

/** A lexicon file's text ("word \t pron [\t pron2]" lines, "#key \t value" metadata) as { lex, meta }. */
export function parseLexicon(text) {
  const lex = new Map();
  const meta = {};
  for (const line of text.split("\n")) {
    const tab = line.indexOf("\t");
    const k = tab < 0 ? line : line.slice(0, tab);
    const v = tab < 0 ? "" : line.slice(tab + 1);
    if (k.startsWith("#")) meta[k.slice(1)] = v;
    else if (k) lex.set(k, v);
  }
  return { lex, meta };
}

export const parseOnsets = (s) => s.split(" ").filter(Boolean).map((c) => c.split("+"));
export const splitProns = (raw) => raw.split("\t").filter(Boolean).map((p) => p.split(" "));

export function parsePhone(tok) {
  const last = tok[tok.length - 1];
  return "012".includes(last) ? [tok.slice(0, -1), Number(last)] : [tok, null];
}

const LADDER = [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2], [2, 3], [3, 3]];

/** The learned letter-to-sound table: most specific stored letter context wins. */
export class LTS {
  constructor(table) { this.table = table; }

  static parse(text) {
    const table = new Map();
    for (const line of text.split("\n")) {
      if (!line) continue;
      const tab = line.indexOf("\t");
      table.set(tab < 0 ? line : line.slice(0, tab), tab < 0 ? "" : line.slice(tab + 1));
    }
    return new LTS(table);
  }

  predict(word) {
    const padded = ["^", ...word, "$"];
    const out = [];
    for (let i = 1; i < padded.length - 1; i++) {
      let res = null;
      for (const [k, m] of [...LADDER].reverse()) {
        const key = `${padded.slice(Math.max(0, i - k), i).join("")}|${padded[i]}|${padded.slice(i + 1, i + 1 + m).join("")}`;
        const v = this.table.get(key);
        if (v !== undefined) { res = v; break; }
      }
      if (res) out.push(...res.split("_"));
    }
    return out;
  }
}

/** Suffix table predicting the stressed nucleus counted from the word end (0 = last). */
export class StressModel {
  constructor(table, dflt = 1) { this.table = table; this.dflt = dflt; }

  static parse(text) {
    const table = new Map();
    let dflt = 1;
    for (const line of text.split("\n")) {
      if (!line) continue;
      const tab = line.indexOf("\t");
      const k = tab < 0 ? line : line.slice(0, tab);
      const v = tab < 0 ? "" : line.slice(tab + 1);
      if (k === "#default") dflt = Number(v);
      else table.set(k, Number(v));
    }
    return new StressModel(table, dflt);
  }

  /** Index (from the start) of the stressed nucleus. */
  predict(word, nNuclei) {
    const w = [..."^" + word];
    let r = this.dflt;
    for (let k = Math.min(w.length, 8); k > 0; k--) {
      const v = this.table.get(w.slice(-k).join(""));
      if (v !== undefined) { r = v; break; }
    }
    r = Math.min(r, nNuclei - 1);
    return nNuclei - 1 - r;
  }
}

const DECIMAL_WORD = { en: "point", de: "Komma", fr: "virgule", es: "punto", it: "virgola", pt_BR: "vírgula", pt: "vírgula" };

/** Digits -> list of words in `lang` (null if the number cannot be read): _eu_common.number_words. */
export function numberWords(tok, lang, decimalComma, warnings) {
  let s = (tok.num || tok.text).replaceAll("\u00a0", "").replaceAll("\u202f", "").replaceAll(" ", "");
  const dec = decimalComma ? "," : ".";
  const grp = decimalComma ? "." : ",";
  const esc = (c) => (c === "." ? "\\." : c);
  if (new RegExp(`^\\p{Nd}{1,3}(${esc(grp)}\\p{Nd}{3})+$`, "u").test(s)) s = s.replaceAll(grp, "");
  else if (s.includes(dec) && s.includes(grp)) s = s.replaceAll(grp, "");
  else if (s.includes(grp)) s = s.replaceAll(grp, dec);
  let out;
  try {
    const int = (x) => {
      if (!/^[0-9]+$/u.test(x)) throw new RangeError(`not a number: ${x}`);
      return BigInt(x);
    };
    if (s.includes(dec)) {
      const cut = s.indexOf(dec);
      const [ip, fp] = [s.slice(0, cut), s.slice(cut + 1)];
      if (lang === "ru") {
        out = num2words(floatOf(`${ip}.${fp}`), lang);
      } else {
        let word = DECIMAL_WORD[lang] ?? "point";
        if (lang === "es" && (tok.num || tok.text).includes(",")) word = "coma";
        let frac;
        if (lang === "en" || codeLength(fp) > 2) {
          frac = [...fp].map((d) => num2words(int(d), lang)).join(" ");
        } else {
          const zeros = codeLength(fp) - codeLength(fp.replace(/^0+/u, ""));
          frac = [...new Array(zeros).fill(num2words(0n, lang)), ...(fp.replace(/^0+|0+$/gu, "") ? [num2words(int(fp), lang)] : [])].join(" ");
        }
        out = `${num2words(int(ip), lang)} ${word} ${frac}`;
      }
    } else {
      const val = int(s);
      const n = codeLength(s);
      if (tok.ordinal === "s" && lang === "en") {
        const base = n === 4 ? num2words(val, lang, "year") : num2words(val, lang);
        out = base.endsWith("y") ? base.replace(/y$/u, "ies") : `${base}s`;
      } else if (tok.ordinal) {
        out = num2words(val, lang, "ordinal");
      } else if (lang === "en" && n === 4 && ((val >= 1100n && val <= 1999n) || (val >= 2010n && val <= 2099n))) {
        out = num2words(val, lang, "year");
      } else if (lang === "de" && n === 4 && val >= 1100n && val <= 1999n) {
        out = num2words(val / 100n, "de") + "hundert" + (val % 100n ? num2words(val % 100n, "de") : "");
      } else {
        out = num2words(val, lang);
      }
    }
  } catch {
    warnings.push(`number_failed:${tok.text}`);
    return null;
  }
  return pySplit(out.replaceAll(",", " "));
}

/** float(text) as Python would, for a decimal string; ValueError (here RangeError) when it is not finite. */
function floatOf(text) {
  if (!/^[0-9]+\.[0-9]+$/u.test(text)) throw new RangeError(`not a float: ${text}`);
  return Number(text);
}

// --------------------------------------------------------------------------- syllables

const SON = new Map([
  ...[..."ptkbdgqcɟʔ"].map((c) => [c, 1]), ...[..."fvszʃʒθðxɣçχʁhɸβɕʑʂʐ"].map((c) => [c, 2]),
  ...[..."mnɲŋɱ"].map((c) => [c, 3]), ...[..."lrɾɹʎɫɭɻʀ"].map((c) => [c, 4]), ...[..."jwɥ"].map((c) => [c, 5]),
]);
const sonority = (ipa) => (isNucleusIpa(ipa) ? 6 : SON.get([...ipa][0]) ?? 2);

/** Maximal-onset syllables, one nucleus each; a word with no vowel gets its most sonorous consonant as nucleus. */
export function syllabify(phones, onsets, maxOnset = 3, defaultStress = null) {
  const n = phones.length;
  let nuc = phones.flatMap((p, i) => (p.nucleus ? [i] : []));
  if (!nuc.length) {
    let best = 0;
    for (let i = 1; i < n; i++) if (sonority(phones[i].ipa) > sonority(phones[best].ipa)) best = i;
    phones[best].nucleus = true;
    nuc = [best];
  }
  const bounds = [0];
  for (let q = 0; q + 1 < nuc.length; q++) {
    const [a, b] = [nuc[q], nuc[q + 1]];
    const cl = phones.slice(a + 1, b);
    let j = cl.length;
    for (let k = 0; k <= cl.length; k++) {
      const rest = cl.slice(k).map((p) => p.ipa);
      if (rest.length <= 1 || (rest.length <= maxOnset && onsets.has(rest.join(" ")))) { j = k; break; }
    }
    bounds.push(a + 1 + j);
  }
  bounds.push(n);
  return nuc.map((i, si) => [bounds[si], bounds[si + 1], phones[i].stress ?? defaultStress]);
}

export function wordFromProns(text, span, tokens, onsets, defaultStress = null) {
  const phones = tokens.map((t) => {
    const [ipa, stress] = parsePhone(t);
    return new Phone(ipa, isNucleusIpa(ipa), stress);
  });
  const w = new Word(text, span, phones);
  w.syls = syllabify(phones, onsets, 3, defaultStress);
  return w;
}

// --------------------------------------------------------------------------- alternatives

const sameClass = (a, b) => isNucleusIpa(a) === isNucleusIpa(b);
const subCost = (a, b) => (a === b ? 0 : sameClass(a, b) ? 1 : 1.5);

/** Per canonical phone, the string of `alt` that realises it ("" = dropped), by edit distance; null if identical. */
export function alignAlt(canon, alt) {
  if (canon.length === alt.length && canon.every((c, i) => c === alt[i])) return null;
  const n = canon.length;
  const m = alt.length;
  const d = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + subCost(canon[i - 1], alt[j - 1]));
    }
  }
  const out = new Array(n).fill("");
  let pending = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + subCost(canon[i - 1], alt[j - 1])) {
      out[i - 1] = alt[j - 1] + pending.reverse().join("");
      pending = [];
      i -= 1; j -= 1;
      continue;
    }
    if (i > 0 && d[i][j] === d[i - 1][j] + 1) {
      out[i - 1] = pending.reverse().join("");
      pending = [];
      i -= 1;
    } else {
      pending.push(alt[j - 1]);
      j -= 1;
    }
  }
  if (pending.length) out[0] = pending.reverse().join("") + out[0];
  return out;
}

/** A whole-word variant as per-phone alternatives. */
export function addWordVariant(w, altPhones, prior) {
  const al = alignAlt(w.phones.map((p) => p.ipa), altPhones);
  if (al === null) return;
  w.phones.forEach((p, k) => {
    const a = al[k];
    if (a !== p.ipa && (a === "" || isValid(a))) p.addAlt(a, prior);
  });
}

// --------------------------------------------------------------------------- the driver

export class EuG2P {
  /** data: { lexicon: text of <lex>.tsv, lts: text of <lex>_lts.tsv, stressModel: text of <stress>.tsv } (each only when the language has it) */
  constructor(data) {
    const { lex, meta } = data.lexicon != null ? parseLexicon(data.lexicon) : { lex: new Map(), meta: {} };
    this.lex = lex;
    let onsets = this.onsets ?? [];
    if (!onsets.length && meta.onsets !== undefined) onsets = parseOnsets(meta.onsets);
    this.lts = this.useLts && data.lexicon != null && data.lts != null ? LTS.parse(data.lts) : null;
    this.stressModel = data.stressModel != null ? StressModel.parse(data.stressModel) : null;
    const keys = new Set(onsets.map((o) => o.join(" ")));
    for (const o of onsets) {
      const r = this.rewrite([...o], "").map((x) => parsePhone(x)[0]);
      if (r.length === o.length) keys.add(r.join(" "));
    }
    this.onsetSet = keys;
    this.rx = makeTokenRe(this.thousandSpace, this.ordinals);
    this.abbrevDot = new Set(Object.keys(this.abbrev));
    this.numberWords = new Set();
    this.cache = new Map(); // functools.lru_cache(maxsize=50000): a hit becomes the newest, the oldest goes first
  }

  // ----------------------------------------------------------------- hooks
  normaliseWord(w) { return foldApos(w).normalize("NFC").toLowerCase(); }

  baseLookup(w) {
    const raw = this.lex.get(w);
    return raw !== undefined ? splitProns(raw) : null;
  }

  lookup(w) { return this.baseLookup(w); }

  oovPhones(w) { return this.lts ? this.lts.predict(w) : []; }

  rewrite(phones) { return phones; }

  fixStress(phones, word = "") {
    const nuc = phones.flatMap((p, i) => (isNucleusIpa(parsePhone(p)[0]) ? [i] : []));
    if (!nuc.length || this.defaultStress === null) return phones;
    if (this.stressModel !== null) {
      const out = phones.map((p) => parsePhone(p)[0]);
      const k = this.stressModel.predict(word, nuc.length);
      out[nuc[k]] += "1";
      return out;
    }
    const prim = nuc.filter((i) => phones[i].endsWith("1"));
    const out = [...phones];
    if (!prim.length) out[nuc[0]] = `${parsePhone(out[nuc[0]])[0]}1`;
    for (const i of prim.slice(1)) out[i] = `${parsePhone(out[i])[0]}2`;
    return out;
  }

  connected() {}

  /** Homographs: the second reading as per-phone alternatives when the lengths agree. */
  wordAlts(w, prons) {
    if (prons.length > 1) {
      const a = prons[1].map((x) => parsePhone(x)[0]);
      if (a.length === w.phones.length) {
        w.phones.forEach((p, k) => { if (a[k] !== p.ipa && isValid(a[k])) p.addAlt(a[k], P_MED); });
      }
    }
  }

  // ----------------------------------------------------------------- core
  pron(norm) {
    const hit = this.cache.get(norm);
    if (hit !== undefined) {
      this.cache.delete(norm);
      this.cache.set(norm, hit);
      return hit;
    }
    const res = this.pronUncached(norm);
    this.cache.set(norm, res);
    if (this.cache.size > 50000) this.cache.delete(this.cache.keys().next().value);
    return res;
  }

  /** normalised word -> { prons, oov, how } */
  pronUncached(norm) {
    let prons = this.lookup(norm);
    if (prons?.length) return { prons: prons.map((p) => this.rewrite(p, norm)), oov: false, how: "lex" };
    let one = this.lookupCompound(norm);
    if (one?.length) return { prons: [this.rewrite(one, norm)], oov: false, how: "compound" };
    one = this.lookupInflected(norm);
    if (one?.length) return { prons: [this.rewrite(one, norm)], oov: false, how: "inflected" };
    if (codeLength(norm) >= this.splitMinLen || this.numberWords.has(norm)) {
      one = this.splitCompound(norm);
      if (one?.length) return { prons: [this.rewrite(one, norm)], oov: false, how: "split" };
    }
    const ph = this.oovPhones(norm).filter((p) => p && isValid(parsePhone(p)[0]));
    if (!ph.length) return { prons: [], oov: true, how: "none" };
    return { prons: [this.rewrite(this.fixStress(ph, norm), norm)], oov: true, how: "rules" };
  }

  lookupCompound(w) {
    for (const sep of ["-", "'"]) {
      if (w.includes(sep)) {
        const out = [];
        for (const part of w.split(sep).filter(Boolean)) {
          const r = this.lookup(part);
          if (!r?.length) return null;
          out.push(...r[0]);
        }
        return out;
      }
    }
    return null;
  }

  /** Inflection fallback: the word differs from a lexicon word only in its final vowel (it, pt ...). */
  lookupInflected(w) {
    const chars = [...w];
    for (const [old, news] of this.inflectFinals) {
      if (w.endsWith(old) && chars.length > codeLength(old) + 2) {
        const stem = chars.slice(0, chars.length - codeLength(old)).join("");
        for (const nw of news) {
          const r = this.lookup(stem + nw);
          if (r?.length) {
            const ph = [...r[0]];
            const newp = this.inflectPhones[nw];
            const oldp = this.inflectPhones[old];
            if (newp === undefined || oldp === undefined) continue;
            const n = newp.length;
            const tail = n ? ph.slice(ph.length - n).map((x) => parsePhone(x)[0]) : [];
            if (tail.length !== newp.length || tail.some((x, k) => x !== newp[k])) continue;
            const stemPh = ph.slice(0, ph.length - n);
            if (!stemPh.some((x) => isNucleusIpa(parsePhone(x)[0]) && x.endsWith("1"))) continue; // stress was on the replaced ending: unsafe
            return [...stemPh, ...oldp];
          }
        }
      }
    }
    return null;
  }

  /** Fewest-pieces split into lexicon words (optionally with linking letters); the keeper piece has the primary stress, the others secondary. */
  splitCompound(w) {
    const chars = [...w];
    const n = chars.length;
    const best = new Array(n + 1).fill(null);
    best[0] = [0, []];
    for (let i = 0; i < n; i++) {
      if (best[i] === null) continue;
      for (let j = i + this.splitMinPiece; j <= n; j++) {
        const piece = chars.slice(i, j).join("");
        if (this.lex.has(piece)) {
          const cand = [best[i][0] + 1, [...best[i][1], piece]];
          if (best[j] === null || cand[0] < best[j][0]) best[j] = cand;
          for (const link of this.splitLinks) {
            const k = j + codeLength(link);
            if (k < n && chars.slice(j, k).join("") === link) {
              const cand2 = [best[i][0] + 1.1, [...best[i][1], piece, link]];
              if (best[k] === null || cand2[0] < best[k][0]) best[k] = cand2;
            }
          }
        }
      }
    }
    if (best[n] === null || best[n][1].length < 2) return null;
    const pieces = best[n][1];
    const out = [];
    pieces.forEach((piece, pi) => {
      if (this.splitLinks.includes(piece)) {
        out.push(...this.linkPhones[piece]);
        return;
      }
      const keep = this.splitPrimary === "first"
        ? pieces.slice(0, pi).every((pp) => this.splitLinks.includes(pp))
        : pieces.slice(pi + 1).every((pp) => this.splitLinks.includes(pp));
      for (const x of this.lookup(piece)[0]) {
        let [ipa, st] = parsePhone(x);
        if (st === 1 && !keep) st = 2;
        out.push(ipa + (st === null ? "" : String(st)));
      }
    });
    return out;
  }

  /** Token -> normalised lexical items (null = drop). */
  expandToken(tok, warnings) {
    if (tok.kind === "num") {
      let ws = this.spellNumber(tok, warnings);
      if (ws?.length) {
        ws = ws.map((x) => this.normaliseWord(x));
        for (const x of ws) if (!this.lex.has(x)) this.numberWords.add(x);
      }
      return ws;
    }
    if (tok.kind === "sym") {
      const s = this.symbols[tok.text];
      return s ? pySplit(s) : null;
    }
    const t = tok.text;
    const low = this.normaliseWord(t.replace(/\.+$/u, ""));
    if (Object.hasOwn(this.abbrev, low) && (t.endsWith(".") || !this.lex.has(low))) return pySplit(this.abbrev[low]);
    if (isAcronym(t) && (t.includes(".") || this.lookup(low) === null) && Object.keys(this.letters).length) {
      return [...t.replaceAll(".", "")].map((ch) => this.letters[ch.toLowerCase()] ?? ch.toLowerCase());
    }
    return [low.replace(/\.+$/u, "")];
  }

  spellNumber(tok, warnings) { return numberWords(tok, this.numLang || this.lang, this.decimalComma, warnings); }

  buildWord(tok, items, warnings) {
    const all = [];
    const first = [];
    let oovAny = false;
    for (const it of items) {
      for (const sub of pySplit(it)) {
        const { prons, oov } = this.pron(sub);
        if (!prons.length) { warnings.push(`no_pron:${sub}`); continue; }
        if (oov) { oovAny = true; warnings.push(`oov:${sub}`); }
        all.push(...prons[0]);
        first.push(prons.map((p) => [...p]));
      }
    }
    const w = all.length ? wordFromProns(tok.text, tok.span, all, this.onsetSet, this.defaultStress) : new Word(tok.text, tok.span);
    w.norm = items.join(" ");
    w.oov = oovAny;
    w.info.items = items;
    if (first.length === 1 && all.length) this.wordAlts(w, first[0]);
    return w;
  }

  words(text, warnings) {
    const out = [];
    const seen = new Uint8Array(text.length);
    for (const tok of tokenize(text, this.rx, this.abbrevDot)) {
      seen.fill(1, tok.span[0], tok.span[1]);
      const items = this.expandToken(tok, warnings);
      if (!items?.length) {
        if (tok.kind !== "sym") warnings.push(`skipped:${tok.text}`);
        continue;
      }
      const before = warnings.length;
      const w = this.buildWord(tok, items, warnings);
      if (w.phones.length) out.push(w);
      else if (warnings.length === before && tok.kind !== "sym") warnings.push(`skipped:${tok.text}`);
    }
    // letters the tokenizer never matched are not scored; say so
    let i = 0;
    while (i < text.length) {
      if (!seen[i] && isAlpha(text[i])) {
        let j = i;
        while (j < text.length && !seen[j] && isAlpha(text[j])) j += 1;
        warnings.push(`skipped:${text.slice(i, j)}`);
        i = j;
      } else {
        i += 1;
      }
    }
    return out;
  }

  /** text -> reference { lang, text, words, syllables, phones, warnings } (pronunciada.types.Reference). */
  reference(text) {
    const warnings = [];
    const ws = this.words(text, warnings);
    this.connected(ws);
    return assemble(this.lang, text, ws, warnings);
  }
}

Object.assign(EuG2P.prototype, {
  lang: "", useLts: true, thousandSpace: true, ordinals: "", letters: {}, symbols: {}, abbrev: {},
  defaultStress: 0, splitMinLen: 99, splitMinPiece: 3, splitLinks: [], linkPhones: {}, splitPrimary: "last",
  inflectFinals: [], inflectPhones: {}, decimalComma: true, numLang: "",
});

export function assemble(lang, text, words, warnings) {
  const ref = { lang, text, words: [], syllables: [], phones: [], warnings };
  for (const w of words) {
    if (!w.phones.length) { warnings.push(`skipped:${w.text}`); continue; }
    const wi = ref.words.length;
    const s0 = ref.syllables.length;
    const p0 = ref.phones.length;
    for (const [a, b, st] of w.syls) {
      const si = ref.syllables.length;
      ref.syllables.push({ word: wi, phones: [p0 + a, p0 + b], stress: st });
      for (let k = a; k < b; k++) {
        const p = w.phones[k];
        ref.phones.push({ ipa: p.ipa, word: wi, syllable: si, nucleus: p.nucleus, alts: p.alts.map(([x, y]) => [x, y]) });
      }
    }
    ref.words.push({ text: w.text, syllables: [s0, ref.syllables.length], phones: [p0, ref.phones.length], span: w.span });
  }
  return ref;
}
