// Italian text front-end, ported from pronunciada 1.4.1 text/it.py (WikiPron Italian lexicon with stress added
// offline, letter-to-sound table + suffix stress model for unknown words). Keep it line-for-line with the
// Python (tools/port_check.py).

import { EuG2P, P_COMMON, P_LOW, P_MED, parsePhone } from "./eu.js";
import { isNucleusIpa } from "./zipa.js";

// elided clitics (written with an apostrophe) -> phones
const ELIDED = {
  l: "l", dell: "d e l l", all: "a l l", dall: "d a l l", nell: "n e l l", sull: "s u l l",
  coll: "k o l l", un: "u n", quest: "k w e s t", quell: "k w e l l", c: "tʃ", d: "d",
  s: "s", m: "m", t: "t", v: "v", n: "n", anch: "a n k", cent: "tʃ e n t",
  sant: "s a n t", bell: "b ɛ l l", tutt: "t u t t", nessun: "n e s s u n", buon: "b w ɔ n",
  grand: "g r a n d", senz: "s ɛ n ts", com: "k o m", dov: "d o v", ch: "k", gl: "ʎ",
  qual: "k w a l", po: "p ɔ1", mo: "m ɔ1", be: "b ɛ1", di: "d i", de: "d e",
};
const FUNC = new Set(["il", "lo", "la", "i", "gli", "le", "l'", "un", "uno", "una", "di", "a", "da", "in", "con", "su",
  "per", "tra", "fra", "e", "ed", "o", "od", "ma", "che", "se", "non", "mi", "ti", "si", "ci", "vi",
  "ne", "del", "al", "dal", "nel", "sul", "col", "dei", "ai", "dai", "nei", "sui", "coi", "degli",
  "agli", "dagli", "negli", "sugli", "ad"]);
// words triggering raddoppiamento sintattico (plus every word with final stress)
const RS_TRIGGER = new Set(["a", "e", "è", "da", "che", "tra", "fra", "più", "già", "può", "ma", "o", "se", "so", "sto",
  "va", "fa", "fu", "qua", "là", "lì", "sì", "né", "chi", "tre", "re", "blu", "su", "come",
  "dove", "qualche", "sopra", "contra"]);
const OPEN = { e: "ɛ", o: "ɔ", ɛ: "e", ɔ: "o" };

const ANTEPENULT_SUFFIXES = [
  "abile", "abili", "ibile", "ibili", "evole", "evoli", "esimo", "esima", "esimi", "esime",
  "issimo", "issima", "issimi", "issime", "errimo", "errima", "ologo", "ologa", "ologi", "ologhe",
  "ofono", "ofona", "ofoni", "ografo", "ografa", "ografi", "agine", "agini", "igine", "igini",
  "udine", "udini", "aggine", "aggini", "ico", "ica", "ici", "iche", "ichi", "ide", "idi",
  "ifero", "ifera", "ivoro", "ivora", "metro", "metri", "ssero", "ssimo", "rono", "ttero",
];
const PENULT_EXCEPT = new Set(["amico", "amica", "amici", "amiche", "antico", "antica", "antichi", "antiche", "fatica",
  "fatiche", "formica", "formiche", "pudico", "mendico", "lombrico", "ombelico", "panico",
  "chimico", "arrivederci", "dieci", "felice", "radice", "provincia", "provincie",
  "nemico", "nemica", "nemici", "nemiche", "tedesco", "ventidue", "ventitré"]);
const ANTEPENULT_EXCEPT = new Set(["panico", "chimico"]);

/** Number of nuclei from the end that carry the stress (0 final, 1 penult, 2 antepenult) for words without lexical evidence. */
function stressFromEnd(word, nNuclei) {
  if (nNuclei <= 1) return 0;
  const chars = [...word];
  if ("àèéìòóù".includes(chars.at(-1) ?? "")) return 0;
  if (ANTEPENULT_EXCEPT.has(word) && nNuclei >= 3) return 2;
  if (PENULT_EXCEPT.has(word)) return 1;
  if (nNuclei >= 3) {
    for (const suf of ANTEPENULT_SUFFIXES) {
      if (word.endsWith(suf)) {
        const idx = chars.length - suf.length - 1;
        const before = idx >= 0 ? chars[idx] : "";
        if (suf.startsWith("ic") && (!before || "aeiouc".includes(before))) continue; // -aico, -eico (laico), -cico are not reliable
        return 2;
      }
    }
  }
  return 1;
}

const FUNC_PRON = {
  la: "l a", lo: "l o", le: "l e", il: "i l", i: "i", gli: "ʎ i", un: "u n", uno: "u1 n o",
  di: "d i", da: "d a", in: "i n", con: "k o n", su: "s u", per: "p e r", tra: "t r a",
  fra: "f r a", e: "ɛ", o: "o", ma: "m a", che: "k e", se: "s e", non: "n o n",
  mi: "m i", ti: "t i", si: "s i", ci: "tʃ i", vi: "v i", ne: "n e", ed: "e d",
  ad: "a d", è: "ɛ1",
};
for (const [b, ph] of [["de", "d e"], ["a", "a"], ["da", "d a"], ["ne", "n e"], ["su", "s u"]]) {
  Object.assign(FUNC_PRON, {
    [`${b}l`]: `${ph} l`, [`${b}lla`]: `${ph} l l a`, [`${b}llo`]: `${ph} l l o`, [`${b}lle`]: `${ph} l l e`,
    [`${b}i`]: `${ph} i`, [`${b}gli`]: `${ph} ʎ i`, [`${b}ll'`]: `${ph} l l`,
  });
}
Object.assign(FUNC_PRON, { col: "k o l", coi: "k o i", "sull'": "s u l l", "nell'": "n e l l" });
// ZIPA hears the articulated prepositions de- / ne- with open ɛ (FLEURS it_it)
for (const k of Object.keys(FUNC_PRON).filter((x) => ["de", "ne"].includes([...x].slice(0, 2).join("")) && x !== "di")) {
  FUNC_PRON[k] = FUNC_PRON[k].replace(" e", " ɛ");
}
// stress on the first vowel of the two-syllable articulated prepositions (della, dello ...)
for (const [k, v] of Object.entries(FUNC_PRON)) {
  const t = v.split(" ");
  const nuc = t.flatMap((x, i) => ("aeiouɛɔ".includes([...x][0]) ? [i] : []));
  if (nuc.length === 2 && k !== "uno") {
    t[nuc[0]] += "1";
    FUNC_PRON[k] = t.join(" ");
  }
}
const has = (o, k) => Object.hasOwn(o, k);

export class Italian extends EuG2P {
  expandToken(tok, warnings) {
    const items = super.expandToken(tok, warnings);
    if (items && items.length === 1 && items[0].includes("'") && !this.lex.has(items[0])) {
      const cut = items[0].indexOf("'");
      const head = items[0].slice(0, cut);
      const tail = items[0].slice(cut + 1);
      return [`${head}'`, ...(tail ? [tail] : [])];
    }
    return items;
  }

  fixStress(phones, word = "") {
    const out = phones.map((p) => parsePhone(p)[0]);
    const nuc = out.flatMap((p, i) => (isNucleusIpa(p) ? [i] : []));
    if (nuc.length) out[nuc[nuc.length - 1 - Math.min(nuc.length - 1, stressFromEnd(word, nuc.length))]] += "1";
    return out;
  }

  /** ZIPA conventions on FLEURS it_it: ʎ ɲ ʃ (always long between vowels) are written single, geminate affricates as one affricate. */
  rewrite(phones) {
    const out = [];
    for (let t of phones) {
      const [ipa, st] = parsePhone(t);
      if (ipa === "ɔ") t = `o${st === null ? "" : st}`; // ZIPA writes o for 62 % of open ɔ
      if (out.length && ["ʎ", "ɲ", "ʃ"].includes(ipa) && parsePhone(out.at(-1))[0] === ipa) continue;
      if (out.length && ["ts", "dz", "tʃ", "dʒ"].includes(ipa) && parsePhone(out.at(-1))[0] === ipa[0]) out.pop();
      out.push(t);
    }
    return out;
  }

  lookup(w) {
    if (has(FUNC_PRON, w)) return [FUNC_PRON[w].split(" ")];
    if (w.endsWith("'") && [...w].length > 1) {
      const head = w.slice(0, -1);
      if (has(ELIDED, head)) return [ELIDED[head].split(" ")];
      for (const v of ["", "o", "a", "e", "i"]) { // elided form of a known word: drop final vowel
        const r = super.lookup(head + v);
        if (r?.length) {
          let ph = r[0].map((x) => parsePhone(x)[0]);
          if (v && isNucleusIpa(ph.at(-1))) ph = ph.slice(0, -1);
          if (ph.some((x) => isNucleusIpa(x))) return [ph];
        }
      }
      return null;
    }
    return super.lookup(w);
  }

  buildWord(tok, items, warnings) {
    const w = super.buildWord(tok, items, warnings);
    if (!w.phones.length) return w;
    if (items.length === 1 && FUNC.has(items[0]) && w.syls.length === 1) w.syls = w.syls.map(([a, b]) => [a, b, 0]);
    const ph = w.phones;
    const stressed = new Set();
    for (const [a, b, st] of w.syls) if (st === 1) for (let k = a; k < b; k++) stressed.add(k);
    ph.forEach((p, k) => {
      const first = [...p.ipa][0];
      // open/closed e o vary regionally in stressed syllables
      if (p.nucleus && has(OPEN, first) && (stressed.has(k) || "eɛ".includes(first))) {
        p.addAlt(OPEN[first] + [...p.ipa].slice(1).join(""), stressed.has(k) ? P_COMMON : P_MED);
      }
      // intervocalic s voicing varies (north z, centre-south s)
      if ((p.ipa === "s" || p.ipa === "z") && k > 0 && k < ph.length - 1 && ph[k - 1].nucleus && ph[k + 1].nucleus) {
        p.addAlt(p.ipa === "s" ? "z" : "s", P_COMMON);
      }
      // z: ts ~ dz
      if (p.ipa === "ts" || p.ipa === "dz") p.addAlt(p.ipa === "ts" ? "dz" : "ts", P_MED);
      // geminates may be realised short in fast speech
      if (k + 1 < ph.length && !p.nucleus && ph[k + 1].ipa === p.ipa) p.addAlt("", P_LOW);
    });
    w.info.final_stress = Boolean(w.syls.length) && w.syls.at(-1)[2] === 1 && w.syls.length > 1;
    return w;
  }

  connected(words) {
    for (let i = 0; i < words.length - 1; i++) {
      const w = words[i];
      const nx = words[i + 1];
      const items = w.info.items ?? [];
      const first = nx.phones[0];
      // raddoppiamento sintattico: optional lengthening of the next word's initial consonant
      if (((items.length && RS_TRIGGER.has(items.at(-1))) || w.info.final_stress) && !first.nucleus
        && nx.phones.length > 1 && (nx.phones[1].nucleus || ["r", "l", "j", "w"].includes(nx.phones[1].ipa))
        && !["j", "w", "ʎ", "ɲ", "ʃ"].includes(first.ipa)) {
        first.addAlt([...first.ipa][0] + first.ipa, P_MED);
      }
      // vowel sandhi: final unstressed vowel before a vowel may be elided
      const last = w.phones.at(-1);
      if (last.nucleus && first.nucleus && w.syls.at(-1)[2] !== 1) last.addAlt("", P_MED);
    }
  }
}

Object.assign(Italian.prototype, {
  lang: "it",
  decimalComma: true,
  thousandSpace: true,
  ordinals: "º|ª|°",
  numLang: "it",
  letters: {
    a: "a", b: "bi", c: "ci", d: "di", e: "e", f: "effe", g: "gi", h: "acca",
    i: "i", j: "i lunga", k: "cappa", l: "elle", m: "emme", n: "enne", o: "o",
    p: "pi", q: "cu", r: "erre", s: "esse", t: "ti", u: "u", v: "vu",
    w: "doppia vu", x: "ics", y: "ipsilon", z: "zeta",
  },
  symbols: { "%": "per cento", "&": "e", $: "dollari", "€": "euro", "+": "più", "=": "uguale", "@": "chiocciola", "°": "gradi" },
  abbrev: {
    sig: "signor", sigg: "signori", "sig.ra": "signora", dott: "dottor", prof: "professor",
    ecc: "eccetera", km: "chilometri", kg: "chilogrammi", cm: "centimetri",
    n: "numero", pag: "pagina", st: "san", s: "san", usa: "u esse a",
  },
  inflectFinals: [["i", ["o", "e", "a"]], ["e", ["a", "o"]], ["a", ["o", "e"]], ["o", ["a", "e"]], ["he", ["a"]], ["hi", ["o"]]],
  inflectPhones: { a: ["a"], o: ["o"], e: ["e"], i: ["i"], he: ["e"], hi: ["i"] },
});

export const create = (data) => new Italian(data);
