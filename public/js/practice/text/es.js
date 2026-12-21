// Latin American Spanish text front-end, ported from pronunciada 1.4.1 text/es.py (pronunciation by spelling
// rules; the ipa-dict es_MX word list only decides the "oov:" warning). Keep it line-for-line with the Python
// (tools/port_check.py).

import { EuG2P, P_COMMON, P_LOW, P_MED, P_RARE } from "./eu.js";
import { isNucleusIpa } from "./zipa.js";

const STRONG = new Set("aeoáéíóú");
const VOW = new Set("aeiouáéíóúü");
const ACC = { á: "a", é: "e", í: "i", ó: "o", ú: "u" };
const FUNC = new Set(["el", "la", "lo", "los", "las", "un", "de", "del", "en", "y", "e", "o", "u", "a", "al", "que",
  "se", "su", "sus", "mi", "mis", "tu", "tus", "me", "te", "le", "les", "nos", "por", "con",
  "sin", "ni", "si", "pues", "tan"]);
// words whose pronunciation departs from the spelling rules (phones space separated, digits = stress)
const EXCEPT = {
  méxico: "m e1 x i k o", mexicano: "m e x i k a1 n o", mexicana: "m e x i k a1 n a",
  mexicanos: "m e x i k a1 n o s", mexicanas: "m e x i k a1 n a s", texas: "t e1 x a s",
  oaxaca: "w a x a1 k a", xalapa: "x a l a1 p a", show: "tʃ o1 w", web: "w e1 b",
  wifi: "w a1 i f i", jazz: "dʒ a1 s", rock: "r o1 k", hockey: "x o1 k i",
};
const CONS_LETTER = { b: "b", v: "b", d: "d", f: "f", j: "x", k: "k", l: "l", m: "m", n: "n", ñ: "ɲ", p: "p", q: "k", s: "s", t: "t", w: "w", z: "s" };
const has = (o, k) => Object.hasOwn(o, k);
const noOne = (s) => s.replace(/1+$/u, "");

/** letters -> list of [kind, value]: kind 'C' consonant phone, 'V' vowel letter. */
function lettersToSegments(word) {
  const w = [...word];
  const out = [];
  let i = 0;
  const n = w.length;
  const nxt = (k) => (k < n ? w[k] : "");
  const isC = (e, v) => e[0] === "C" && e[1] === v;
  while (i < n) {
    const c = w[i];
    const c2 = w.slice(i, i + 2).join("");
    if (VOW.has(c)) {
      if (c === "u" && i > 0 && "qg".includes(w[i - 1]) && ["e", "i", "é", "í"].includes(nxt(i + 1))) {
        i += 1; // silent u in que/qui/gue/gui
        continue;
      }
      out.push(["V", c === "ü" ? "u" : c]);
      i += 1;
      continue;
    }
    if (c === "y") {
      // vowel when final after a vowel / standalone / before a consonant
      if (i === n - 1 || (nxt(i + 1) && !VOW.has(nxt(i + 1)))) out.push(["V", "i"]);
      else out.push(["C", "j"]);
      i += 1;
      continue;
    }
    if (c2 === "ch") { out.push(["C", "tʃ"]); i += 2; continue; }
    if (c2 === "ll") { out.push(["C", "ʎ"]); i += 2; continue; }
    if (c2 === "rr") { out.push(["C", "r"]); i += 2; continue; }
    if (c2 === "qu") { out.push(["C", "k"]); i += 1; continue; } // u handled as silent above
    if (c === "c") { out.push(["C", ["e", "i", "é", "í"].includes(nxt(i + 1)) ? "s" : "k"]); i += 1; continue; }
    if (c === "g") { out.push(["C", ["e", "i", "é", "í"].includes(nxt(i + 1)) ? "x" : "g"]); i += 1; continue; }
    if (c === "h") { i += 1; continue; }
    if (c === "x") { out.push(["C", "k"]); out.push(["C", "s"]); i += 1; continue; }
    if (c === "r") {
      const initial = i === 0 || (out.length && out.at(-1)[0] === "C" && ["n", "l", "s"].includes(out.at(-1)[1]));
      out.push(["C", initial ? "r" : "ɾ"]);
      i += 1;
      continue;
    }
    const m = has(CONS_LETTER, c) ? CONS_LETTER[c] : undefined;
    if (m) {
      if (out.length && isC(out.at(-1), m) && m !== "n" && m !== "l") { // doubled letters in loans
        i += 1;
        continue;
      }
      out.push(["C", m]);
    }
    i += 1;
  }
  return out;
}

export function rules(word) {
  const seg = lettersToSegments(word);
  // group vowels into nuclei
  const groups = []; // indices into seg of vowels in each nucleus group
  let prevV = false;
  seg.forEach(([kind, v], k) => {
    if (kind !== "V") {
      prevV = false;
      return;
    }
    if (prevV) {
      const g = groups.at(-1);
      const last = seg[g.at(-1)][1];
      if ((STRONG.has(last) && STRONG.has(v)) || g.length >= 3) groups.push([k]);
      else g.push(k);
    } else {
      groups.push([k]);
    }
    prevV = true;
  });
  if (!groups.length) return seg.map(([, v]) => v);
  // nucleus of each group
  const nucOf = groups.map((g) => {
    const strong = g.filter((k) => STRONG.has(seg[k][1]));
    return strong.length ? strong[0] : g.at(-1);
  });
  // stress
  const w = [...word];
  const acc = groups.flatMap((g, gi) => (g.some((k) => has(ACC, seg[k][1])) ? [gi] : []));
  let sg;
  if (acc.length) sg = acc.at(-1);
  else if (groups.length === 1) sg = 0;
  else {
    const last = w.at(-1);
    sg = VOW.has(last) || last === "n" || last === "s" ? groups.length - 2 : groups.length - 1;
  }
  const out = [];
  const gidx = new Map();
  groups.forEach((g, gi) => g.forEach((k) => gidx.set(k, gi)));
  let k = 0;
  while (k < seg.length) {
    const [kind, v] = seg[k];
    if (kind === "C") {
      out.push(v);
      k += 1;
      continue;
    }
    const gi = gidx.get(k);
    const g = groups[gi];
    let pend = "";
    const nk = nucOf[gi];
    const st = gi === sg ? "1" : "";
    for (const kk of g) {
      const vv = has(ACC, seg[kk][1]) ? ACC[seg[kk][1]] : seg[kk][1];
      if (kk < nk) {
        if (vv === "i" && out.length && !isNucleusIpa(noOne(out.at(-1))) && kk === g[0] && k > 0) {
          pend = "i"; // rising diphthong after a consonant: one phone "ie", "ia" ...
          continue;
        }
        out.push(vv === "i" ? "j" : "w");
      } else if (kk === nk) {
        out.push(pend + vv + st);
        pend = "";
      } else { // falling diphthong: glide glued to the nucleus phone
        out[out.length - 1] = st ? noOne(out.at(-1)) + vv + st : out.at(-1) + vv;
      }
    }
    k = g.at(-1) + 1;
  }
  return out;
}

const VOICED_STOP_WEAK = { b: "β", d: "ð", g: "ɣ" };
const ONSETS = [
  ...["p ɾ", "p l", "b ɾ", "b l", "t ɾ", "d ɾ", "k ɾ", "k l", "g ɾ", "g l", "f ɾ", "f l", "t l", "p r", "b r", "t r", "d r", "k r", "g r", "f r"].map((x) => x.split(" ")),
  ...[..."pbtdkgfsxmnlrɾʎɲjʝ"].map((c) => [c, "w"]),
  ["tʃ", "w"],
  ...[["p", "r"], ["b", "r"], ["t", "r"], ["d", "r"], ["k", "r"], ["g", "r"], ["f", "r"], ["k", "l"], ["g", "l"], ["f", "l"], ["p", "l"], ["b", "l"]].map(([a, b]) => [a, b, "w"]),
];

export class Spanish extends EuG2P {
  /** data: { words: text of es_words.txt } */
  constructor(data) {
    super(data);
    this.wordsKnown = new Set(data.words.split("\n"));
  }

  lookup(w) {
    if (has(EXCEPT, w)) return [EXCEPT[w].split(" ")];
    if (this.wordsKnown.has(w) || [...w].length === 1) return [rules(w)];
    return null;
  }

  oovPhones(w) { return rules(w); }

  /** ZIPA convention on FLEURS es_419: the tap is written r (86 %) and the trill ɾ (71 %). */
  rewrite(phones) {
    return phones.map((p) => (p === "ɾ" ? "r" : p === "r" ? "ɾ" : p));
  }

  fixStress(phones) { return phones; }

  buildWord(tok, items, warnings) {
    const w = super.buildWord(tok, items, warnings);
    if (items.length === 1 && w.syls.length === 1 && FUNC.has(items[0])) w.syls = w.syls.map(([a, b]) => [a, b, 0]);
    return w;
  }

  connected(words) {
    const flat = words.flatMap((w, wi) => w.phones.map((p, k) => [wi, k, p]));
    // round 20 (on by default in 1.4.1): the recogniser writes the glides of rising diphthongs as vowels
    // (muy, cuando: w ~ u); a post-consonantal j likewise (j ~ i)
    flat.forEach(([, , p], j) => {
      const prev = j > 0 ? flat[j - 1][2] : null;
      if (p.ipa === "w") p.addAlt("u", P_COMMON);
      else if (p.ipa === "j" && prev !== null && !prev.nucleus) p.addAlt("i", P_COMMON);
    });
    flat.forEach(([wi, k, p], j) => {
      const prev = j > 0 ? flat[j - 1][2] : null;
      const nxt = j + 1 < flat.length ? flat[j + 1][2] : null;
      // b d g -> β ð ɣ after a vowel or a continuant (not after a nasal; d also not after l)
      if (has(VOICED_STOP_WEAK, p.ipa) && prev !== null && !(["m", "n", "ɲ", "ŋ"].includes(prev.ipa) || (p.ipa === "d" && prev.ipa === "l"))) {
        p.addAlt(VOICED_STOP_WEAK[p.ipa], P_COMMON);
      }
      // word-final d (verdad, ciudad) may be weak or dropped
      if (p.ipa === "d" && k === words[wi].phones.length - 1) p.addAlt("", P_MED);
      // syllable-final s: aspiration / loss (Caribbean-type accents), low prior
      if (p.ipa === "s" && (nxt === null || !nxt.nucleus)) {
        p.addAlt("h", P_RARE);
        p.addAlt("", P_RARE);
      }
      if (p.ipa === "x") p.addAlt("h", P_LOW);
      if ((p.ipa === "j" || p.ipa === "ʎ") && nxt !== null && nxt.nucleus && (prev === null || prev.nucleus || k === 0)) {
        // yeísmo: ll and y are the same sound; ZIPA writes ll mostly as ʎ, y as j
        for (const a of ["j", "ʎ", "ʝ", "ʒ", "ʃ", "dʒ"]) p.addAlt(a, a === "j" || a === "ʎ" ? P_COMMON : P_LOW);
      }
      const ch = [...p.ipa];
      if (ch[0] === "e" && p.nucleus) p.addAlt(`ɛ${ch.slice(1).join("")}`, P_COMMON); // ZIPA: e ~ ɛ (55/40 everywhere)
      if (ch.length === 2 && ch[0] === "i" && p.nucleus) { // rising diphthong ie ~ je
        p.addAlt(`j${ch[1]}`, P_COMMON);
        if (ch[1] === "e") { p.addAlt("jɛ", P_COMMON); p.addAlt("iɛ", P_COMMON); }
      }
    });
    // synalepha / vowel merging across words
    for (let wi = 0; wi < words.length - 1; wi++) {
      const a = words[wi].phones.at(-1);
      const b = words[wi + 1].phones[0];
      if (a.nucleus && b.nucleus) {
        a.addAlt("", [...a.ipa][0] === [...b.ipa][0] ? P_COMMON : P_MED);
        if (["e", "o", "i", "u"].includes(a.ipa)) a.addAlt({ e: "j", i: "j", o: "w", u: "w" }[a.ipa], P_LOW);
      }
    }
  }
}

Object.assign(Spanish.prototype, {
  lang: "es",
  useLts: false,
  decimalComma: false, // es_419: "3.5" and "1,000" are both common; default to point
  thousandSpace: true,
  ordinals: "º|ª|°|o|a|er|ra|do|da|to|ta|vo|va|no|na|mo|ma",
  numLang: "es",
  letters: {
    a: "a", b: "be", c: "ce", d: "de", e: "e", f: "efe", g: "ge", h: "hache",
    i: "i", j: "jota", k: "ka", l: "ele", m: "eme", n: "ene", ñ: "eñe", o: "o",
    p: "pe", q: "cu", r: "erre", s: "ese", t: "te", u: "u", v: "uve",
    w: "doble uve", x: "equis", y: "ye", z: "zeta",
  },
  symbols: { "%": "por ciento", "&": "y", $: "dólares", "€": "euros", "+": "más", "=": "igual", "@": "arroba", "°": "grados" },
  abbrev: {
    sr: "señor", sra: "señora", srta: "señorita", dr: "doctor", dra: "doctora",
    "ee.uu": "estados unidos", eeuu: "estados unidos", etc: "etcétera", km: "kilómetros",
    kg: "kilogramos", cm: "centímetros", pág: "página", núm: "número", aprox: "aproximadamente",
    ud: "usted", uds: "ustedes", av: "avenida",
  },
  onsets: ONSETS,
});

export const create = (data) => new Spanish(data);
