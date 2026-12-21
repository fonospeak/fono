// Brazilian Portuguese text front-end, ported from pronunciada 1.4.1 text/pt.py (spelling rules + a lexicon of
// per-word corrections extracted from WikiPron). Keep it line-for-line with the Python (tools/port_check.py).

import { EuG2P, P_COMMON, P_LOW, P_MED, addWordVariant, parseLexicon } from "./eu.js";
import { isNucleusIpa } from "./zipa.js";

const V_ACUTE = { á: "a", é: "ɛ", í: "i", ó: "ɔ", ú: "u", à: "a" };
const V_CIRC = { â: "ɐ", ê: "e", ô: "o" };
const V_TILDE = { ã: "ɐ̃", õ: "õ" };
const VOWEL_LETTERS = new Set("aeiouáéíóúâêôãõàü");
const STRONG = new Set("aeoáéóâêôãõàíú");
const VOICED = new Set("bdgvzʒmnɲlʎrɾ");
const FUNC = new Set(["o", "a", "os", "as", "um", "uns", "de", "do", "da", "dos", "das", "em", "no", "na", "nos", "nas",
  "e", "ou", "que", "se", "me", "te", "lhe", "lhes", "por", "com", "sem", "ao", "aos", "à", "às",
  "num", "numa", "pra", "pro", "mas", "nem", "the"]);
const has = (o, k) => Object.hasOwn(o, k);
const noOne = (s) => s.replace(/1+$/u, "");
const NASAL_C = new Set(["m", "n", "ɲ"]);

/** letters -> list of [kind, value, letter]; kind V (vowel letter) / C (consonant phone) / N (nasal coda marker). */
function units(word) {
  const w = [...word];
  const out = [];
  const n = w.length;
  let i = 0;
  const at = (k) => (k >= 0 && k < n ? w[k] : "");
  while (i < n) {
    const c = w[i];
    const c2 = w.slice(i, i + 2).join("");
    const nx = at(i + 1);
    if (VOWEL_LETTERS.has(c)) {
      if (c === "u" && "qg".includes(at(i - 1)) && ["e", "i", "é", "í", "ê"].includes(nx)) {
        i += 1;
        continue; // que, qui, gue, gui: silent u
      }
      out.push(["V", c === "ü" ? "u" : c, c]);
      i += 1;
      continue;
    }
    if ("qg".includes(c) && ["u", "ü"].includes(nx) && ["a", "o", "ã", "õ", "á", "ó", "â", "ô"].includes(at(i + 2))) {
      out.push(["C", c === "q" ? "k" : "g", c]); out.push(["C", "w", "u"]); i += 2; continue;
    }
    if ("qg".includes(c) && nx === "ü") {
      out.push(["C", c === "q" ? "k" : "g", c]); out.push(["C", "w", "u"]); i += 2; continue;
    }
    if (["ch", "lh", "nh"].includes(c2)) {
      out.push(["C", { ch: "ʃ", lh: "ʎ", nh: "ɲ" }[c2], c2]); i += 2; continue;
    }
    if (c2 === "rr") { out.push(["C", "R", c2]); i += 2; continue; }
    if (["ss", "sç"].includes(c2) || (c2 === "sc" && ["e", "i", "é", "í", "ê"].includes(at(i + 2)))
      || (c2 === "xc" && ["e", "i", "é", "í", "ê"].includes(at(i + 2)))) {
      out.push(["C", "s", c2]); i += 2; continue;
    }
    if (c === "ç") { out.push(["C", "s", c]); i += 1; continue; }
    if (c === "c") { out.push(["C", ["e", "i", "é", "í", "ê"].includes(nx) ? "s" : "k", c]); i += 1; continue; }
    if (c === "g") { out.push(["C", ["e", "i", "é", "í", "ê"].includes(nx) ? "ʒ" : "g", c]); i += 1; continue; }
    if (c === "q") { out.push(["C", "k", c]); i += 1; continue; }
    if (c === "h") { i += 1; continue; }
    if (c === "j") { out.push(["C", "ʒ", c]); i += 1; continue; }
    if (c === "x") {
      if (i > 0 && ["e", "ê", "ine", "he"].includes(w.slice(0, i).join("")) && VOWEL_LETTERS.has(nx)) {
        out.push(["C", "z", c]); // exame, exemplo, inexato
      } else if (i > 0 && "eê".includes(at(i - 1)) && nx && !VOWEL_LETTERS.has(nx)) {
        out.push(["C", "s", c]); // explicar, texto
      } else {
        out.push(["C", "ʃ", c]);
      }
      i += 1;
      continue;
    }
    if ("mn".includes(c)) {
      // coda nasal: before a consonant (not h) or at the end -> nasalises the vowel
      if (out.length && out.at(-1)[0] === "V" && (i === n - 1 || (!VOWEL_LETTERS.has(nx) && nx !== "h"))) {
        out.push(["N", "", c]); i += 1; continue;
      }
      out.push(["C", c, c]); i += 1; continue;
    }
    if (c === "r") {
      const strong = i === 0 || (out.length && ["C", "N"].includes(out.at(-1)[0]) && ["n", "l", "s", "m"].includes(out.at(-1)[2]));
      out.push(["C", strong ? "R" : "ɾ", c]); i += 1; continue;
    }
    if (c === "s") {
      const between = out.length && out.at(-1)[0] === "V" && VOWEL_LETTERS.has(nx);
      out.push(["C", between ? "z" : "s", c]); i += 1; continue;
    }
    if (c === "z") { out.push(["C", "z", c]); i += 1; continue; }
    const m = { b: "b", d: "d", f: "f", k: "k", l: "l", p: "p", t: "t", v: "v", w: "w", y: "i" }[c];
    if (m === "i") { out.push(["V", "i", c]); i += 1; continue; }
    if (m) {
      if (out.length && out.at(-1)[0] === "C" && out.at(-1)[1] === m) { i += 1; continue; }
      out.push(["C", m, c]);
    }
    i += 1;
  }
  return out;
}

const QU_W = ["frequen", "sequen", "consequen", "cinquen", "tranquil", "delinquen", "eloquen", "aguent",
  "linguiç", "pinguim", "bilíngu", "unguent", "quinquen", "arguir", "equestr", "equino"];

/** Orthographic BR Portuguese -> phone tokens with a stress digit; `openVowel` = "ɛ"/"ɔ"/"e"/"o" forces a stressed e/o (from the lexicon). */
export function rules(word, openVowel = null) {
  let w = word;
  for (const q of QU_W) {
    if (w.includes(q)) w = w.replace(q, q.replaceAll("qu", "qü").replaceAll("gu", "gü"));
  }
  const u = units(w);
  // nuclei groups over consecutive vowel letters
  let groups = [];
  let prevV = false;
  u.forEach(([kind, v], k) => {
    if (kind !== "V") {
      prevV = false;
      return;
    }
    if (prevV) {
      const g = groups.at(-1);
      const last = u[g.at(-1)][1];
      const weak = v === "i" || v === "u";
      // falling diphthong V + unaccented i/u; "ui", "iu"; else hiatus
      if (weak && g.length === 1 && (STRONG.has(last) || ((last === "i" || last === "u") && last !== v))
        && !(k + 1 < u.length && u[k + 1][1] === "ɲ")
        && !(v === "i" && k + 1 < u.length && u[k + 1][0] === "N" && k + 1 === u.length - 1)) {
        g.push(k);
      } else if (last === "ã" && (v === "o" || v === "e")) {
        g.push(k); // ão, ãe
      } else if (last === "õ" && v === "e") {
        g.push(k); // õe
      } else {
        groups.push([k]);
      }
    } else {
      groups.push([k]);
    }
    prevV = true;
  });
  if (!groups.length) return u.filter((x) => x[1]).map((x) => x[1]);
  // stress
  const acc = groups.flatMap((g, gi) => (g.some((k) => has(V_ACUTE, u[k][1]) || has(V_CIRC, u[k][1])) ? [gi] : []));
  const til = groups.flatMap((g, gi) => (g.some((k) => has(V_TILDE, u[k][1])) ? [gi] : []));
  let sg;
  if (acc.length) sg = acc.at(-1);
  else if (til.length) sg = til.at(-1);
  else if (groups.length === 1) sg = 0;
  else if (["a", "e", "o", "as", "es", "os", "am", "em", "ens"].some((x) => w.endsWith(x))) sg = groups.length - 2;
  else sg = groups.length - 1;
  // post-tonic final -ia/-io/-ua/-ue... (história, água, série): rising diphthong [ja] [wa]
  if (groups.length >= 2 && sg <= groups.length - 3 + 1 && sg !== groups.length - 1) {
    const a = groups.at(-2);
    const b = groups.at(-1);
    if (sg === groups.length - 3 && a.length === 1 && (u[a[0]][1] === "i" || u[a[0]][1] === "u") && b.length === 1 && a[0] + 1 === b[0]) {
      u[a[0]] = ["C", u[a[0]][1] === "i" ? "j" : "w", u[a[0]][2]];
      groups = [...groups.slice(0, -2), b];
    }
  }
  const gidx = new Map();
  groups.forEach((g, gi) => g.forEach((k) => gidx.set(k, gi)));
  const out = [];
  let k = 0;
  while (k < u.length) {
    const [kind, , ] = u[k];
    const v = u[k][1];
    if (kind === "C") {
      out.push(v);
      k += 1;
      continue;
    }
    if (kind === "N") {
      k += 1;
      continue;
    }
    const gi = gidx.get(k);
    const g = groups[gi];
    const stressed = gi === sg;
    const final = gi === groups.length - 1;
    const after = g.at(-1) + 1;
    const nasalNext = after < u.length && u[after][0] === "N";
    const beforeNasalC = after < u.length && u[after][0] === "C" && NASAL_C.has(u[after][1]);
    const vs = g.map((kk) => {
      const x = u[kk][1];
      return V_ACUTE[x] || V_CIRC[x] || V_TILDE[x] || x;
    });
    let nuc = vs[0];
    const rest = vs.slice(1);
    // vowel quality of the nucleus
    if (nuc === "ɛ" && nasalNext) nuc = "e"; // também, ninguém
    if (stressed && (nuc === "e" || nuc === "o") && openVowel) {
      const tab = { e: { ɛ: "ɛ", e: "e" }, o: { ɔ: "ɔ", o: "o" } }[nuc];
      nuc = has(tab, openVowel) ? tab[openVowel] : nuc;
    }
    if (!stressed && final && g.length === 1 && !nasalNext) {
      const tail = u.slice(after).map((x) => x[1]).join("");
      if (["", "s", "z"].includes(tail)) nuc = nuc === "e" ? "i" : nuc; // ZIPA keeps final -o as o (83 %), -e as i
    }
    // ZIPA writes BR nasal vowels as oral vowel + n/m (53 %+); a before a nasal onset as a
    let ph = nuc;
    for (const x of rest) {
      if (x === "o" && vs[0] === "ɐ̃") ph = "o"; // -ão / -am: ZIPA [on] (w mostly absent)
      else if (x === "e" && (vs[0] === "ɐ̃" || vs[0] === "õ")) ph = `${vs[0] === "ɐ̃" ? "a" : "o"}j`;
      else if (x === "i" || x === "e") ph += "j";
      else if (x === "u" || x === "o") ph += "w";
    }
    if (ph === "ɐ̃") ph = "a";
    else if (ph === "õ") ph = "o";
    const nasalCoda = nasalNext || (g.length > 1 && (vs[0] === "ɐ̃" || vs[0] === "õ"))
      || (g.length === 1 && (vs[0] === "ɐ̃" || vs[0] === "õ") && !beforeNasalC);
    if (nasalNext && g.length === 1) {
      const tail = u.slice(after).map((x) => x[2]).join("");
      if (final && vs[0] === "a" && !stressed && tail === "m") ph = "o"; // foram, ficam -> [on]
    }
    out.push(ph + (stressed ? "1" : ""));
    if (nasalCoda) {
      const nxtLetter = u.slice(after).find((x) => x[0] === "C")?.[2] ?? "";
      out.push(nxtLetter[0] === "p" || nxtLetter[0] === "b" ? "m" : "n");
      out.push("N"); // marker: preceding n/m is a nasal coda
    }
    k = after;
  }
  // consonant context rules
  const res = [];
  const flat = out.filter((t) => t !== "N");
  flat.forEach((t0, j) => {
    let t = t0;
    const ipa = noOne(t);
    const nxt = j + 1 < flat.length ? noOne(flat[j + 1]) : "";
    const coda = !nxt || !isNucleusIpa(nxt);
    if ((ipa === "t" || ipa === "d") && ([...nxt][0] === "i" || [...nxt][0] === "ĩ")) t = ipa === "t" ? "tʃ" : "dʒ";
    else if (ipa === "R") t = j > 0 && isNucleusIpa(noOne(flat[j - 1])) ? "ʁ" : "ɾ"; // ZIPA: rr ʁ, #r ɾ
    else if (ipa === "ɾ" && coda) t = "r";
    else if ((ipa === "s" || ipa === "z") && coda && j > 0) t = nxt && VOICED.has([...nxt][0]) ? "z" : "s";
    res.push(t.normalize("NFD"));
  });
  return res;
}

// weak forms of clitics: canonical + alternatives (prior)
const WEAK = {
  de: ["d i", [["d e", P_COMMON], ["d ɛ", P_COMMON], ["dʒ i", P_COMMON]]],
  e: ["i", [["e", P_MED], ["ɛ", P_MED]]],
  que: ["k e", [["k i", P_COMMON], ["k ɛ", P_COMMON]]],
  se: ["s i", [["s e", P_MED], ["s ɛ", P_MED]]],
  me: ["m i", [["m e", P_MED]]],
  te: ["tʃ i", [["t e", P_MED], ["t i", P_MED]]],
  lhe: ["l i", [["ʎ i", P_COMMON], ["ʎ e", P_MED]]],
  em: ["i n", [["e n", P_COMMON], ["ɛ n", P_COMMON], ["ej n", P_COMMON]]],
  não: ["n ow1", [["n o n", P_COMMON], ["n ow n", P_COMMON], ["n ɐ̃w̃", P_COMMON]]],
  o: ["o", [["u", P_MED]]], os: ["o s", [["u s", P_MED]]],
  do: ["d o", [["d u", P_MED]]], dos: ["d o s", [["d u s", P_MED]]],
  no: ["n o", [["n u", P_MED]]], nos: ["n o s", [["n u s", P_MED]]],
  como: ["k o1 m o", [["k o m u", P_MED]]], para: ["p a1 ɾ a", [["p ɾ a", P_MED]]],
  a: ["a", []], as: ["a s", []], da: ["d a", []], das: ["d a s", []], na: ["n a", []],
  nas: ["n a s", []], um: ["u n", [["ũ", P_MED]]], com: ["k o n", [["k õ", P_MED], ["k u n", P_MED]]],
  por: ["p o r", [["p u r", P_MED], ["p o", P_MED]]], ao: ["a w", [["a o", P_MED], ["a u", P_MED]]],
};

const INFLECTED = [["s", ""], ["es", ""], ["ões", "ão"], ["ães", "ão"], ["ais", "al"], ["éis", "el"],
  ["eis", "el"], ["óis", "ol"], ["is", "il"], ["ns", "m"], ["a", "o"], ["as", "o"],
  ["as", "a"], ["os", "o"], ["ram", "r"], ["m", ""], ["da", "do"], ["das", "do"]];

export class Portuguese extends EuG2P {
  /** data: { known: text of pt.tsv } */
  constructor(data) {
    super(data);
    this.known = parseLexicon(data.known).lex;
  }

  lookup(w) {
    if (has(WEAK, w)) return [WEAK[w][0].split(" ")];
    let v = this.known.get(w);
    if (v === undefined) {
      // inflected forms: plural / feminine of a listed word (only affects the oov flag and the stressed-vowel
      // quality; the pronunciation comes from the rules)
      const chars = [...w];
      for (const [a, b] of INFLECTED) {
        if (w.endsWith(a) && chars.length > [...a].length + 2) {
          const base = chars.slice(0, chars.length - [...a].length).join("") + b;
          if (this.known.has(base)) {
            v = this.known.get(base);
            v = (v === "ɛ" || v === "ɔ") && ["s", "es", "a", "as", "os"].includes(a) ? v : "";
            break;
          }
        }
      }
    }
    if (v === undefined) return null;
    if (["ɛ", "ɔ", "e", "o"].includes(v)) return [rules(w, v)];
    if (v) return [v.split(" ")];
    return [rules(w)];
  }

  oovPhones(w) { return rules(w); }

  fixStress(phones) { return phones; }

  buildWord(tok, items, warnings) {
    const w = super.buildWord(tok, items, warnings);
    if (!w.phones.length) return w;
    if (items.length === 1 && FUNC.has(items[0]) && w.syls.length === 1) w.syls = w.syls.map(([a, b]) => [a, b, 0]);
    if (items.length === 1 && has(WEAK, items[0])) {
      for (const [alt, prior] of WEAK[items[0]][1]) addWordVariant(w, alt.split(" "), prior);
    }
    const ph = w.phones;
    const lastSylStress = w.syls.at(-1)[2];
    const n = ph.length;
    ph.forEach((p, k) => {
      const nxt = k + 1 < n ? ph[k + 1] : null;
      const coda = nxt === null || !nxt.nucleus;
      if (p.ipa === "ʎ") { // ZIPA writes lh as l (60 %)
        p.ipa = "l";
        for (const a of ["ʎ", "lj", "j"]) p.addAlt(a, a === "ʎ" ? P_COMMON : P_MED);
      } else if (p.ipa === "ɲ") {
        p.addAlt("n", P_MED);
        p.addAlt("j̃", P_LOW);
      } else if (p.ipa === "tʃ" || p.ipa === "dʒ") { // non-palatalising accents (NE Brazil), -tes
        p.addAlt([...p.ipa][0], k >= n - 3 ? P_MED : P_LOW);
      } else if (p.ipa === "ʁ" || p.ipa === "x" || (p.ipa === "ɾ" && k === 0)) { // strong r
        for (const a of ["ʁ", "x", "h", "r", "ɾ"]) p.addAlt(a, P_MED);
      } else if (p.ipa === "ɾ") {
        p.addAlt("r", P_COMMON);
      } else if (p.ipa === "r" && coda) { // coda r: r ɾ x h ɹ, final r often dropped
        for (const a of ["ɾ", "x", "h", "ɹ"]) p.addAlt(a, a === "ɾ" ? P_COMMON : P_MED);
        if (k === n - 1) p.addAlt("", P_COMMON);
      } else if (p.ipa === "s" && coda && k > 0) {
        p.addAlt("ʃ", P_MED); // carioca coda s
      } else if (p.ipa === "z" && coda && k > 0) {
        p.addAlt("ʒ", P_MED);
      } else if (p.ipa === "l" && coda && k > 0) {
        p.addAlt("w", P_COMMON); // l vocalisation
      } else if ((p.ipa === "n" || p.ipa === "m") && coda && k > 0 && ph[k - 1].nucleus) {
        // nasal coda: ZIPA writes V+n; a nasal vowel without consonant is the same sound. Round 16: natives drop
        // the coda in 7.5 % of word-medial and 16 % of word-final cases: the deletion stays accepted word-finally only.
        if (!(k < n - 1)) p.addAlt("", P_MED);
        p.addAlt("ŋ", P_LOW);
        const v = ph[k - 1];
        const base = v.ipa;
        if ((base === "ow" || base === "o") && k === n - 1) {
          v.addAlt("ɐ̃w̃", P_MED); v.addAlt("ɐw", P_MED); v.addAlt("aw", P_LOW);
          v.addAlt("õ", P_MED);
        } else if (base === "e" && k === n - 1) {
          v.addAlt("ej", P_COMMON); v.addAlt("ẽj̃", P_MED); v.addAlt("ɛj", P_MED);
        } else if (base === "aj" || base === "oj") {
          v.addAlt(base[0] === "o" ? "o\u0303j\u0303" : "ɐ̃j̃", P_MED);
        } else if ([...base].length === 1 && "aeiou".includes(base)) {
          v.addAlt(`${base === "a" ? "ɐ" : base}\u0303`, P_MED);
        }
      }
    });
    // final unstressed vowel reduction / raising (canonical i u a; full vowels and loss as alts)
    if (lastSylStress === 0 && w.syls.length > 1) {
      const [a, b] = w.syls.at(-1);
      for (let k = a; k < b; k++) {
        const p = ph[k];
        if (p.nucleus && (p.ipa === "i" || p.ipa === "o" || p.ipa === "a")) {
          for (const alt of { i: ["e", "ɛ"], o: ["u"], a: ["ɐ"] }[p.ipa]) p.addAlt(alt, P_COMMON);
          if (p.ipa === "i") p.addAlt("", P_LOW);
        }
      }
    }
    return w;
  }

  connected(words) {
    // vowel sandhi: final unstressed vowel + initial vowel -> elision / glide
    for (let i = 0; i < words.length - 1; i++) {
      const w = words[i];
      const nx = words[i + 1];
      const a = w.phones.at(-1);
      const b = nx.phones[0];
      if (a.nucleus && b.nucleus && w.syls.at(-1)[2] !== 1) {
        a.addAlt("", P_MED);
        if (a.ipa === "i" || a.ipa === "u") a.addAlt(a.ipa === "i" ? "j" : "w", P_MED);
      }
    }
  }
}

Object.assign(Portuguese.prototype, {
  lang: "pt",
  useLts: false,
  decimalComma: true,
  thousandSpace: true,
  ordinals: "º|ª|°|o|a",
  numLang: "pt_BR",
  letters: {
    a: "á", b: "bê", c: "cê", d: "dê", e: "é", f: "efe", g: "gê", h: "agá",
    i: "i", j: "jota", k: "cá", l: "ele", m: "eme", n: "ene", o: "ó", p: "pê",
    q: "quê", r: "erre", s: "esse", t: "tê", u: "u", v: "vê", w: "dáblio",
    x: "xis", y: "ípsilon", z: "zê",
  },
  symbols: { "%": "por cento", "&": "e", $: "dólares", "€": "euros", "+": "mais", "=": "igual", "@": "arroba", "°": "graus" },
  abbrev: {
    sr: "senhor", sra: "senhora", dr: "doutor", dra: "doutora", etc: "etcétera",
    km: "quilômetros", kg: "quilos", cm: "centímetros", av: "avenida", pág: "página",
    nº: "número", eua: "estados unidos",
  },
  onsets: ["p ɾ", "p l", "b ɾ", "b l", "t ɾ", "d ɾ", "k ɾ", "k l", "g ɾ", "g l", "f ɾ", "f l", "v ɾ", "t l"].map((x) => x.split(" ")),
});

export const create = (data) => new Portuguese(data);
