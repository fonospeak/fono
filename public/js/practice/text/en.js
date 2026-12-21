// US English text front-end, ported from pronunciada 1.4.1 text/en.py (CMUdict lexicon,
// letter-to-sound table for unknown words). Keep it line-for-line with the Python (tools/port_check.py).

import { EuG2P, P_COMMON, P_LOW, P_MED, addWordVariant, parsePhone, pySplit } from "./eu.js";
import { isNucleusIpa } from "./zipa.js";
import { num2words } from "./numbers-en.js";

const LETTERS = Object.fromEntries([..."abcdefghijklmnopqrstuvwxyz"].map((c) => [c, `${c}.`]));

// function words: canonical (weak) form first, other forms as [pron, prior]
const WEAK = {
  a: [["ɪ", 0], ["ə", P_COMMON], ["eɪ", P_LOW]],
  an: [["æ n", 0], ["ə n", P_COMMON], ["ɪ n", P_MED]],
  with: [["w ɪ θ", 0], ["w ɪ ð", P_COMMON]],
  on: [["ɔ n", 0], ["ɑ n", P_COMMON]],
  the: [["ð ə", 0], ["ð i", P_MED]],
  to: [["t u", 0], ["t ə", P_COMMON]],
  be: [["b i", 0], ["b ɪ", P_LOW]],
  do: [["d u", 0], ["d ə", P_LOW]],
  of: [["ə v", 0], ["ʌ v", P_MED], ["ə", P_MED]],
  and: [["ə n d", 0], ["ə n", P_COMMON], ["æ n d", P_LOW], ["n", P_LOW]],
  for: [["f ɔ ɹ", 0], ["f ɜ˞", P_COMMON], ["f ə˞", P_COMMON], ["f ɹ ɜ˞", P_COMMON]],
  from: [["f ɹ ə m", 0], ["f ɹ ʌ m", P_MED]],
  at: [["æ t", 0], ["ə t", P_MED]],
  as: [["æ z", 0], ["ə z", P_MED]],
  can: [["k æ n", 0], ["k ə n", P_COMMON]],
  have: [["h æ v", 0], ["h ə v", P_MED], ["ə v", P_MED]],
  has: [["h æ z", 0], ["h ə z", P_MED], ["ə z", P_MED]],
  had: [["h æ d", 0], ["h ə d", P_MED], ["ə d", P_MED]],
  was: [["w ɑ z", 0], ["w ə z", P_COMMON], ["w ʌ z", P_MED]],
  were: [["w ɜ˞", 0], ["w ə˞", P_COMMON]],
  you: [["j u", 0], ["j ə", P_MED]],
  your: [["j ɔ ɹ", 0], ["j ɜ˞", P_COMMON], ["j ʊ ɹ", P_MED]],
  them: [["ð ɛ m", 0], ["ð ə m", P_COMMON], ["ə m", P_LOW]],
  some: [["s ʌ m", 0], ["s ə m", P_COMMON]],
  than: [["ð æ n", 0], ["ð ə n", P_COMMON]],
  that: [["ð æ t", 0], ["ð ə t", P_MED]],
  but: [["b ʌ t", 0], ["b ə t", P_COMMON]],
  or: [["ɔ ɹ", 0], ["ɜ˞", P_MED]],
  are: [["ɑ ɹ", 0], ["ɜ˞", P_MED]],
  does: [["d ʌ z", 0], ["d ə z", P_COMMON]],
  just: [["dʒ ʌ s t", 0], ["dʒ ə s t", P_COMMON]],
  there: [["ð ɛ ɹ", 0], ["ð ɜ˞", P_MED]],
  he: [["h i", 0], ["i", P_MED]],
  him: [["h ɪ m", 0], ["ɪ m", P_MED], ["ə m", P_LOW]],
  his: [["h ɪ z", 0], ["ɪ z", P_MED]],
  her: [["h ɜ˞", 0], ["h ə˞", P_COMMON], ["ɜ˞", P_MED]],
  us: [["ʌ s", 0], ["ə s", P_MED]],
  into: [["ɪ n t u", 0], ["ɪ n t ə", P_COMMON]],
  by: [["b aɪ", 0], ["b ə", P_LOW]],
  my: [["m aɪ", 0], ["m ə", P_LOW]],
};
const isWeak = (w) => Object.hasOwn(WEAK, w);
const FUNCTION = new Set([...Object.keys(WEAK), ...("in on is it its it's with be been this these those they "
  + "we she not if so no do did will would should could shall may might must who whom which what when than then up out "
  + "all any each our their me nor off per via am upon own such how where why both while about over after before under").split(" ")]);

const H_WEAK = new Set(["he", "him", "his", "her", "have", "has", "had", "hers", "himself", "herself"]);
// elided spellings of verse and older prose ("bless'd", "o'er")
const ELIDED = { "o'er": "ɔ1 ɹ", "e'er": "ɛ1 ɹ", "e'en": "i1 n", "ta'en": "t eɪ1 n", "th'": "ð ə", "o'": "ə", "i'": "ɪ" };
const VOICELESS = ["p", "k", "f", "θ", "s", "ʃ", "tʃ"];
const PREFIXES = [["un", "ʌ2 n"], ["mis", "m ɪ2 s"], ["non", "n ɑ2 n"], ["out", "aʊ2 t"], ["over", "oʊ2 v ə˞"], ["under", "ʌ2 n d ə˞"]];
const LIGATURES = { æ: "ae", œ: "oe" };
const len = (s) => [...s].length;

export class English extends EuG2P {
  rewrite(phones) {
    const n = phones.length;
    return phones.map((t, i) => {
      let [ipa, st] = parsePhone(t);
      if (ipa === "ʌ") ipa = "ə";
      else if (ipa === "ə˞") ipa = "ɜ˞";
      else if (ipa === "l" && (i === n - 1 || !isNucleusIpa(parsePhone(phones[i + 1])[0]))) ipa = "l̴";
      return ipa + (st === null ? "" : String(st));
    });
  }

  normaliseWord(w) {
    w = super.normaliseWord(w);
    for (const [lig, two] of Object.entries(LIGATURES)) w = w.replaceAll(lig, two);
    return w;
  }

  spellNumber(tok, warnings) {
    let s = (tok.num || tok.text).replaceAll(" ", "").replaceAll("\u00a0", "").replaceAll("\u202f", "");
    if (/^\p{Nd}{1,3}(,\p{Nd}{3})+$/u.test(s)) s = s.replaceAll(",", "");
    else if (s.includes(".") && s.includes(",")) s = s.replaceAll(",", "");
    else if (s.includes(",")) s = s.replaceAll(",", ".");
    let out;
    try {
      const int = (x) => {
        if (!/^[0-9]+$/u.test(x)) throw new RangeError(`not a number: ${x}`);
        return BigInt(x);
      };
      if (s.includes(".")) {
        const cut = s.indexOf(".");
        const [ip, fp] = [s.slice(0, cut), s.slice(cut + 1)];
        const frac = [...fp].map((d) => num2words(int(d))).join(" ");
        out = `${num2words(int(ip))} point ${frac}`;
      } else {
        const val = int(s);
        const n = len(s);
        if (tok.ordinal === "s") {
          const base = n === 4 ? num2words(val, "year") : num2words(val);
          out = base.endsWith("y") ? base.replace(/y$/u, "ies") : `${base}s`;
        } else if (tok.ordinal) {
          out = num2words(val, "ordinal");
        } else if (n === 4 && ((val >= 1100n && val <= 1999n) || (val >= 2010n && val <= 2099n))) {
          out = num2words(val, "year");
        } else {
          out = num2words(val);
        }
      }
    } catch {
      warnings.push(`number_failed:${tok.text}`);
      return null;
    }
    return pySplit(out.replaceAll(",", " "));
  }

  static past(base) {
    const last = parsePhone(base[base.length - 1])[0];
    return [...base, ...(["t", "d"].includes(last) ? ["ɪ", "d"] : VOICELESS.includes(last) ? ["t"] : ["d"])];
  }

  /** stem + 'd (lov'd, bless'd): the dictionary's -ed form without a syllabic ending, else the regular past. */
  elidedEd(stem) {
    if (len(stem) < 2) return null;
    const full = this.baseLookup(`${stem}ed`);
    if (full?.length) {
      if ("td".includes(stem.at(-1))) return [...full[0]];
      const short = full.filter((p) => !(p.length > 2 && parsePhone(p.at(-1))[0] === "d" && ["ɪ", "ə"].includes(parsePhone(p.at(-2))[0])));
      if (short.length) return [...short[0]];
    }
    const doubled = len(stem) > 3 && stem.at(-1) === stem.at(-2) ? stem.slice(0, -1) : null;
    for (const cand of [stem, `${stem}e`, doubled]) {
      const base = cand ? this.baseLookup(cand) : null;
      if (base?.length) return English.past([...base[0]]);
    }
    for (const [pre, ph] of PREFIXES) {
      if (stem.startsWith(pre) && len(stem) - len(pre) >= 3) {
        const r = this.elidedEd(stem.slice(pre.length));
        if (r?.length) return [...ph.split(" "), ...r];
      }
    }
    return null;
  }

  lookupCompound(w) {
    if (w.endsWith("'d")) return null;
    return super.lookupCompound(w);
  }

  lookupInflected(w) {
    if (w.startsWith("ae") && len(w) > 5 && !w.includes("'")) {
      const r = this.baseLookup(w.slice(1));
      if (r?.length) return [...r[0]];
    }
    return super.lookupInflected(w);
  }

  oovPhones(w) {
    if (w.endsWith("'d") && len(w) > 4) {
      const base = super.oovPhones(w.slice(0, -2).replaceAll("'", ""));
      return base.length ? English.past([...base]) : base;
    }
    return super.oovPhones(w);
  }

  lookup(w) {
    if (isWeak(w)) return [WEAK[w][0][0].split(" ")];
    const r = this.baseLookup(w);
    if (r === null && Object.hasOwn(ELIDED, w)) return [ELIDED[w].split(" ")];
    if (r === null && w.endsWith("'d") && len(w) > 3) {
      const e = this.elidedEd(w.slice(0, -2));
      if (e?.length) return [e];
    }
    if (r === null && w.endsWith("e'er") && len(w) > 6) {
      const b = this.baseLookup(w.slice(0, -4));
      if (b?.length) return [[...b[0], "ɛ2", "ɹ"]];
    }
    if (r === null && w.replace(/^'+|'+$/gu, "").includes("'") && !w.endsWith("'s") && !w.endsWith("'d")) {
      for (const v of "eoaiu") {
        const b = this.baseLookup(w.replace("'", v));
        if (b?.length && w.split("'").length === 2) return [[...b[0]]];
      }
    }
    if (r === null && w.endsWith("'s") && len(w) > 2) {
      const b = this.baseLookup(w.slice(0, -2));
      if (b?.length) {
        const last = parsePhone(b[0].at(-1))[0];
        const suf = ["s", "z", "ʃ", "ʒ", "tʃ", "dʒ"].includes(last) ? ["ɪ", "z"] : ["p", "t", "k", "f", "θ"].includes(last) ? ["s"] : ["z"];
        return [[...b[0], ...suf]];
      }
    }
    if (r === null && w.endsWith("'") && len(w) > 1) return this.baseLookup(w.slice(0, -1));
    return r;
  }

  buildWord(tok, items, warnings) {
    const w = super.buildWord(tok, items, warnings);
    if (items.length === 1 && FUNCTION.has(items[0]) && w.syls.length === 1) w.syls = w.syls.map(([a, b]) => [a, b, 0]);
    if (!w.phones.length) return w;
    if (items.length === 1 && isWeak(items[0])) {
      for (const [pron, prior] of WEAK[items[0]].slice(1)) addWordVariant(w, this.rewrite(pron.split(" "), items[0]), prior);
    }
    const ph = w.phones;
    const stressOf = new Map();
    for (const [a, b, st] of w.syls) {
      for (let k = a; k < b; k++) {
        stressOf.set(k, st);
        const p = ph[k];
        // convention alternatives: both realisations are native
        if (p.ipa === "l̴") p.addAlt("l", P_COMMON);
        else if (p.ipa === "l") p.addAlt("l̴", P_COMMON);
        else if (p.ipa === "ɜ˞") p.addAlt("ə˞", P_COMMON);
        else if (p.ipa === "ə" && st) p.addAlt("ʌ", P_MED);
        else if (p.ipa === "ɔ") p.addAlt("ɑ", P_MED); // cot-caught merger
      }
    }
    // syllabic consonants: unstressed ə before word-final n / l / m (button, bottle)
    const n = ph.length;
    if (n >= 3 && ph[n - 2].ipa === "ə" && ["n", "l̴", "l", "m"].includes(ph[n - 1].ipa) && !ph[n - 3].nucleus && w.syls.at(-1)[2] === 0) {
      ph[n - 2].addAlt("", P_COMMON);
    }
    // -ing -> -in'
    if (items.length === 1 && items[0].endsWith("ing") && n >= 3 && ph[n - 1].ipa === "ŋ" && ph[n - 2].ipa === "ɪ") ph[n - 1].addAlt("n", P_LOW);
    // flapping inside the word: t/d between a vowel (or r) and an unstressed vowel
    for (let k = 1; k < n - 1; k++) {
      if (["t", "d"].includes(ph[k].ipa) && (ph[k - 1].nucleus || ["ɹ", "n"].includes(ph[k - 1].ipa)) && ph[k + 1].nucleus && !stressOf.get(k + 1)) {
        ph[k].addAlt("ɾ", P_MED);
        if (ph[k].ipa === "t") ph[k].addAlt("d", P_MED);
      }
    }
    return w;
  }

  connected(words) {
    words.forEach((w, i) => {
      const next = words[i + 1] ?? null;
      const last = w.phones.at(-1);
      const beforeV = next !== null && next.phones[0].nucleus;
      const beforeC = next !== null && !next.phones[0].nucleus;
      const prev = w.phones.at(-2);
      // flapping across the boundary: "get it", "what a"
      if (["t", "d"].includes(last.ipa) && w.phones.length > 1 && beforeV && (prev.nucleus || ["ɹ", "n"].includes(prev.ipa))) {
        last.addAlt("ɾ", P_MED);
        if (last.ipa === "t") last.addAlt("d", P_MED);
      }
      // t/d dropping in final clusters before a consonant ("mos(t) people") / at the end
      if (["t", "d"].includes(last.ipa) && w.phones.length > 1 && !prev.nucleus && prev.ipa !== "ɹ") last.addAlt("", beforeC ? P_MED : P_LOW);
      // glottal(ised) t before a consonant
      if (last.ipa === "t" && beforeC) last.addAlt("ʔ", P_LOW);
      const items = w.info.items ?? [];
      // h-dropping in weak pronouns / auxiliaries (not utterance-initial)
      if (i > 0 && items.length === 1 && H_WEAK.has(items[0]) && w.phones[0].ipa === "h") w.phones[0].addAlt("", P_COMMON);
      // "the" before a vowel: [ði]
      if (items.length === 1 && items[0] === "the" && beforeV) w.phones.at(-1).addAlt("i", P_COMMON);
    });
  }
}

Object.assign(English.prototype, {
  lang: "en",
  thousandSpace: false,
  ordinals: "st|nd|rd|th|s|'s",
  letters: LETTERS,
  symbols: { "%": "percent", "&": "and", $: "dollars", "€": "euros", "£": "pounds", "+": "plus", "=": "equals", "@": "at", "°": "degrees", "§": "section" },
  abbrev: {
    mr: "mister", mrs: "missus", ms: "miz", dr: "doctor", st: "saint", vs: "versus", etc: "et cetera", jr: "junior", sr: "senior",
    prof: "professor", mt: "mount", no: "number", approx: "approximately", "e.g": "for example", "i.e": "that is",
    km: "kilometers", kg: "kilograms", cm: "centimeters", mm: "millimeters",
  },
});
export const create = (data) => new English(data);
