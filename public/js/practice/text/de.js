// German text front-end, ported from pronunciada 1.4.1 text/de.py (ipa-dict lexicon, compound splitting with
// linking letters, letter-to-sound table; English readings of unknown words). Keep it line-for-line with the
// Python (tools/port_check.py). The round-19 text handling is on and the loan variants are the default
// "lts_en" (the PRONUNCIADA_DE_* switches of the Python are not ported).

import { English } from "./en.js";
import { EuG2P, P_COMMON, P_MED, addWordVariant, parsePhone } from "./eu.js";
import { isNucleusIpa, isValid } from "./zipa.js";

const FOREIGN_SOUNDS = new Set(["ʒ", "dʒ", "æ", "ɹ", "w", "θ", "ð", "ɜ", "ɜ˞", "ʌ"]);

const FUNC = new Set(["der", "die", "das", "den", "dem", "des", "ein", "eine", "einen", "einem", "einer", "eines", "und",
  "oder", "aber", "in", "im", "an", "am", "auf", "aus", "bei", "mit", "nach", "von", "vom", "zu", "zum",
  "zur", "für", "um", "durch", "über", "unter", "vor", "ist", "sind", "war", "hat", "es", "er", "sie",
  "wir", "ihr", "ich", "du", "man", "sich", "nicht", "als", "wie", "dass", "ob", "wenn", "so", "auch",
  "noch", "schon", "nur", "doch", "ja", "mir", "mich", "dir", "dich", "ihm", "ihn", "uns", "euch"]);
// weak forms (canonical stays the dictionary form)
const WEAK = {
  und: ["ʊ n", "n̩", "ʊ n t"], ist: ["ɪ s"], nicht: ["n ɪ ç", "n ɪ"], ein: ["n̩", "aɪ n"],
  eine: ["n ə", "aɪ n"], einen: ["n̩", "aɪ n ə n"], das: ["d a s", "s"], es: ["ə s", "s"],
  haben: ["h a m"], sie: ["z ə"], der: ["d ɐ", "d ɛ ɐ"], den: ["d ə n", "n̩"], dem: ["d ə m"],
};

// Function words: ZIPA's modal form on FLEURS de_de (canonical) + dictionary form (alt).
const FUNC_PRON = {
  mit: ["m iː t", ["m ɪ t"]], um: ["uː m", ["ʊ m"]], von: ["f oː n", ["f ɔ n"]],
  vom: ["f oː m", ["f ɔ m"]], dass: ["d ɑː s", ["d a s"]], das: ["d a s", ["d ɑː s"]],
  hat: ["h ɑː t", ["h a t"]], es: ["eː s", ["ɛ s", "ə s"]], des: ["d eː s", ["d ə s", "d ɛ s"]],
  er: ["eːɐ", ["eː ʀ", "ə ʀ", "ɛ ʀ"]], der: ["d eːɐ", ["d ə ʀ", "d eː ʀ", "d ɐ"]],
  den: ["d ə n", ["d eː n"]], und: ["ʊ n d", ["ʊ n t", "ʊ n"]], in: ["ɪ n", ["iː n"]],
  im: ["ɪ m", ["iː m"]], an: ["a n", ["aː n"]], für: ["f yːɐ", ["f yː ʀ", "f yː"]],
  war: ["v aːɐ", ["v ɑː ʀ"]], werden: ["v eː1 ʀ d ə n", ["v ə ʀ d ə n", "v eːɐ d n"]],
};

const LETTER_PRON = {
  "#aa": "ɑː1", "#ee": "eː1", "#ii": "iː1", "#oo": "oː1", "#uu": "uː1", "#be": "b eː1", "#ce": "ts eː1", "#de": "d eː1", "#ef": "ɛ1 f", "#ge": "g eː1", "#ha": "h ɑː1",
  "#jot": "j ɔ1 t", "#ka": "k ɑː1", "#el": "ɛ1 l", "#em": "ɛ1 m", "#en": "ɛ1 n", "#pe": "p eː1",
  "#ku": "k uː1", "#er": "ɛ1 ʀ", "#es": "ɛ1 s", "#te": "t eː1", "#vau": "f au1", "#we": "v eː1",
  "#ix": "ɪ1 k s", "#zet": "ts ɛ1 t", "#ä": "ɛː1", "#ö": "øː1", "#ü": "yː1",
};
const STRIP = ".,;:!?\"'„“”»«()";
const has = (o, k) => Object.hasOwn(o, k);
const pyStrip = (s, chars) => {
  const cs = [...s];
  let a = 0;
  let b = cs.length;
  while (a < b && chars.includes(cs[a])) a += 1;
  while (b > a && chars.includes(cs[b - 1])) b -= 1;
  return cs.slice(a, b).join("");
};
const LATIN_FRONT = "aeiouyøɛɪʊɔʏœ";

export class German extends EuG2P {
  /** data: { lexicon, lts, english: { lexicon, lts } } */
  constructor(data) {
    super(data);
    this.en = new English(data.english);
  }

  /** ZIPA conventions on FLEURS de_de: syllabic n̩/m̩/l̩ written ən/əm/əl, r as ʀ, vocalic ɐ after a vowel / in -er mostly as ʀ / əʀ, tense vowels written long. */
  rewrite(phones, word = "") {
    const out = [];
    for (const t of phones) {
      let [ipa, st] = parsePhone(t);
      const sd = st === null ? "" : String(st);
      if (["n̩", "m̩", "l̩"].includes(ipa)) {
        out.push(`ə${sd}`, [...ipa][0]);
        continue;
      }
      if (ipa === "ʁ" || ipa === "r") {
        out.push("ʀ");
        continue;
      }
      if (ipa === "ɐ") {
        out.push(`ə${sd}`, "ʀ");
        continue;
      }
      const cs = [...ipa];
      if (cs.length > 1 && ipa.endsWith("ɐ") && LATIN_FRONT.includes(cs[0])) {
        if (ipa.includes("ː")) out.push(ipa + sd); // long vowel + ɐ stays (deːɐ, vaːɐ)
        else out.push(cs.slice(0, -1).join("") + sd, "ʀ");
        continue;
      }
      if (["i", "e", "o", "u", "y", "ø"].includes(ipa)) ipa += "ː";
      ipa = { aɪ: "ai", aʊ: "au", "aː": "ɑː" }[ipa] ?? ipa;
      out.push(ipa + sd);
    }
    // word-final schwa (-e): ZIPA writes eː (49 %) more often than ə (37 %)
    if (out.length && out.at(-1) === "ə" && out.length > 2 && [...word].at(-1) === "e") out[out.length - 1] = "eː";
    return out;
  }

  lookup(w) {
    if (has(LETTER_PRON, w)) return [LETTER_PRON[w].split(" ")];
    if (has(FUNC_PRON, w)) return [FUNC_PRON[w][0].split(" ")];
    let r = super.lookup(w);
    if (r === null && [...w].length === 1 && has(this.letters, w)) r = super.lookup(this.letters[w]);
    return r;
  }

  pronUncached(norm) {
    // round 19: a hyphenated word whose pieces are not all in the lexicon is read piece by piece (each piece:
    // lexicon, compound split or letter rules) instead of sending the whole string, hyphen included, through the letter rules
    if (norm.includes("-") && this.lookupCompound(norm) === null) {
      const parts = norm.split("-").filter(Boolean);
      if (parts.length > 1) {
        const out = [];
        let oov = false;
        let complete = true;
        for (const p of parts) {
          const { prons, oov: o } = this.pron(p);
          if (!prons.length) { complete = false; break; }
          out.push(...prons[0]);
          oov ||= o;
        }
        if (complete) return { prons: [out], oov, how: "pieces" };
      }
    }
    return super.pronUncached(norm);
  }

  /** Round 19: English reading of a word the German lexicon does not know, when the English lexicon has it. */
  englishVariant(tokText, items) {
    if (items.length !== 1) return null;
    if (!["rules", "split", "pieces"].includes(this.pron(items[0]).how)) return null;
    const en = this.en;
    const norm = en.normaliseWord(pyStrip(tokText, STRIP));
    const out = [];
    for (const p of norm.split("-").filter(Boolean)) {
      const { prons, oov, how } = en.pron(p);
      if (!prons.length || oov || how !== "lex") return null;
      out.push(...prons[0].map((x) => parsePhone(x)[0]));
    }
    return out.length ? out : null;
  }

  /** Round 19 (default "lts_en"): a lexicon word whose German entry is a foreign reading also accepts the letter-rule reading and its English reading. */
  loanVariants(tokText, items, w) {
    if (items.length !== 1) return [];
    const canon = w.phones.map((p) => p.ipa);
    if (!canon.some((x) => x.includes("\u0303") || FOREIGN_SOUNDS.has(x))) return [];
    if (this.pron(items[0]).how !== "lex") return [];
    const out = [];
    if (this.lts !== null) {
      const ph = this.oovPhones(items[0]).filter((x) => x && isValid(parsePhone(x)[0]));
      if (ph.length) out.push(this.rewrite(this.fixStress(ph, items[0]), items[0]).map((x) => parsePhone(x)[0]));
    }
    const en = this.en;
    const { prons, oov, how } = en.pron(en.normaliseWord(pyStrip(tokText, STRIP)));
    if (prons.length && !oov && how === "lex") out.push(prons[0].map((x) => parsePhone(x)[0]));
    return out;
  }

  buildWord(tok, items, warnings) {
    const w = super.buildWord(tok, items, warnings);
    if (!w.phones.length) return w;
    const ev = this.englishVariant(tok.text, items);
    if (ev?.length) addWordVariant(w, ev, P_MED);
    for (const lv of this.loanVariants(tok.text, items, w)) addWordVariant(w, lv, P_MED);
    const single = items.length === 1;
    if (single && FUNC.has(items[0])) {
      if (w.syls.length === 1) w.syls = w.syls.map(([a, b]) => [a, b, 0]);
    } else if (w.syls.length && !w.syls.some(([, , st]) => st === 1)) {
      // ipa-dict leaves monosyllables unmarked; compounds of unmarked pieces: first syllable
      const [a, b] = w.syls[0];
      w.syls[0] = [a, b, 1];
    }
    if (single && has(WEAK, items[0])) for (const alt of WEAK[items[0]]) addWordVariant(w, alt.split(" "), P_MED);
    if (single && has(FUNC_PRON, items[0])) for (const alt of FUNC_PRON[items[0]][1]) addWordVariant(w, alt.split(" "), P_COMMON);
    const ph = w.phones;
    const n = ph.length;
    ph.forEach((p, k) => {
      const nxt = k + 1 < n ? ph[k + 1] : null;
      // -en / -em / -el: schwa + sonorant ~ syllabic sonorant
      if (p.ipa === "ə" && nxt !== null && ["n", "m", "l"].includes(nxt.ipa) && (k + 2 === n || !ph[k + 2].nucleus)) p.addAlt("", P_COMMON);
      // r: uvular trill / fricative / tap; vocalised (ɐ) or lost after a vowel
      if (p.ipa === "ʀ") {
        for (const a of ["ʁ", "ɾ", "r"]) p.addAlt(a, P_COMMON);
        if (k > 0 && ph[k - 1].nucleus && (nxt === null || !nxt.nucleus)) {
          p.addAlt("ɐ", P_COMMON);
          p.addAlt("", P_COMMON);
          if (ph[k - 1].ipa === "ə") ph[k - 1].addAlt("ɐ", P_COMMON);
        }
      }
      if (p.nucleus && p.ipa.endsWith("ː") && "ieouyø".includes([...p.ipa][0]) && !w.syls.some(([a, b, st]) => a <= k && k < b && st === 1)) {
        p.addAlt(p.ipa.slice(0, -1), P_COMMON); // unstressed tense vowels: short
      }
      if (p.ipa === "z") p.addAlt("s", P_COMMON); // southern voiceless s
      const alt = { ai: "aɪ", au: "aʊ", "ɑː": "aː", ç: "x" }[p.ipa];
      if (alt) p.addAlt(alt, P_COMMON);
      if (p.ipa === "eː" && k === n - 1 && p.nucleus && w.syls.at(-1)[2] === 0) p.addAlt("ə", P_COMMON);
      if (p.nucleus && p.ipa.endsWith("ɐ") && [...p.ipa].length > 1) {
        const stem = [...p.ipa].slice(0, -1).join("");
        p.addAlt(`${stem}ʀ`, P_COMMON);
        p.addAlt(stem, P_MED);
      }
      if ((p.ipa === "t" || p.ipa === "d") && k === n - 1 && k > 0 && ["n", "l", "ʀ"].includes(ph[k - 1].ipa)) p.addAlt(p.ipa === "t" ? "d" : "t", P_COMMON);
      if (p.ipa === "ʃ" && k + 1 < n && (ph[k + 1].ipa === "t" || ph[k + 1].ipa === "p") && (k === 0 || !ph[k - 1].nucleus)) p.addAlt("s", P_MED);
    });
    // optional glottal stop before a word-initial vowel
    if (ph[0].nucleus) ph[0].addAlt(`ʔ${ph[0].ipa}`, P_MED);
    return w;
  }

  connected(words) {
    for (let i = 0; i < words.length - 1; i++) {
      const w = words[i];
      const nx = words[i + 1];
      // word-final t after a consonant before a consonant ("ist das", "nicht so") may drop
      const last = w.phones.at(-1);
      if (last.ipa === "t" && w.phones.length > 1 && !w.phones.at(-2).nucleus && !nx.phones[0].nucleus) last.addAlt("", P_MED);
    }
  }
}

Object.assign(German.prototype, {
  lang: "de",
  decimalComma: true,
  thousandSpace: true,
  ordinals: "",
  numLang: "de",
  splitMinLen: 7,
  splitMinPiece: 3,
  splitPrimary: "first", // German compounds: primary stress on the first element
  splitLinks: ["s", "es", "n", "en", "e"],
  linkPhones: { s: ["s"], es: ["ə", "s"], n: ["n"], en: ["ə", "n"], e: ["ə"] },
  letters: {
    a: "#aa", b: "#be", c: "#ce", d: "#de", e: "#ee", f: "#ef", g: "#ge", h: "#ha", i: "#ii",
    j: "#jot", k: "#ka", l: "#el", m: "#em", n: "#en", o: "#oo", p: "#pe", q: "#ku", r: "#er",
    s: "#es", t: "#te", u: "#uu", v: "#vau", w: "#we", x: "#ix", y: "#ypsilon", z: "#zet",
    ä: "#ä", ö: "#ö", ü: "#ü",
  },
  symbols: { "%": "prozent", "&": "und", $: "dollar", "€": "euro", "+": "plus", "=": "gleich", "@": "at", "°": "grad", "§": "paragraf" },
  abbrev: {
    "z.b": "zum beispiel", "d.h": "das heißt", "u.a": "unter anderem", usw: "und so weiter",
    bzw: "beziehungsweise", ca: "circa", dr: "doktor", nr: "nummer", km: "kilometer",
    kg: "kilogramm", cm: "zentimeter", mio: "millionen", mrd: "milliarden", st: "sankt",
    prof: "professor", hr: "herr", fr: "frau", evtl: "eventuell", ggf: "gegebenenfalls",
  },
});

export const create = (data) => new German(data);
