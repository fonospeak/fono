// Russian text front-end, ported from pronunciada 1.4.1 text/ru.py (rule-based pronunciation driven by the stress
// position: accent mark or ё, stress lexicon, offline silero corrections, suffix model; measured vowel targets).
// Keep it line-for-line with the Python (tools/port_check.py).

import { EuG2P, P_COMMON, P_MED, parseLexicon, parseOnsets } from "./eu.js";
import { log } from "./pylog.js";
import { isNucleusIpa } from "./zipa.js";

const VOWELS = "аеёиоуыэюя";
const SOFT_V = "еёиюя";
const HARD_ONLY = new Set("жшц");
const SOFT_ONLY = new Set("чщй");
const CONS = {
  б: "b", в: "v", г: "g", д: "d", ж: "ʐ", з: "z", й: "j", к: "k", л: "l", м: "m",
  н: "n", п: "p", р: "r", с: "s", т: "t", ф: "f", х: "x", ц: "ts", ч: "tɕ",
  ш: "ʂ", щ: "ɕː",
};
const VOICED_PAIR = { b: "p", d: "t", g: "k", v: "f", z: "s", ʐ: "ʂ", "ʑː": "ɕː", dz: "ts", dʑ: "tɕ" };
const VOICELESS_PAIR = Object.fromEntries(Object.entries(VOICED_PAIR).map(([k, v]) => [v, k]));
const SONORANT = new Set("mnlrj");
const ACUTE = "\u0301";

// unstressed function words (proclitics / enclitics)
const CLITICS = new Set(["в", "во", "к", "ко", "с", "со", "без", "до", "из", "на", "над", "о", "об", "обо", "от", "по", "под",
  "при", "про", "у", "за", "не", "ни", "же", "ли", "бы", "и", "а", "но", "да", "что", "как", "из-за",
  "для", "или", "то", "ведь", "уж", "чтобы", "через", "перед", "между", "как", "так"]);

const has = (o, k) => Object.hasOwn(o, k);
const noOne = (s) => s.replace(/1+$/u, "");
const isDigits = (v) => /^[0-9]+$/u.test(v);
const dedupe = (xs) => [...new Set(xs)];
const BASE_VOWEL = { а: "a", о: "o", у: "u", ы: "ɨ", и: "i", э: "e", е: "e", ё: "o", ю: "u", я: "a" };

/** Cyrillic word (lower case, may contain ё) + stressed vowel index -> phones (Wiktionary-like notation; `zipa`: ZIPA conventions). */
export function rules(word, stress, zipa = false) {
  const w = word.replaceAll("-", "");
  const letters = [...w].filter((c) => VOWELS.includes(c) || has(CONS, c) || "ьъ".includes(c));
  const nv = letters.filter((c) => VOWELS.includes(c)).length;
  if (stress === null) stress = 0;
  const out = [];
  let vi = -1;
  const n = letters.length;
  letters.forEach((c, i) => {
    const prev = i > 0 ? letters[i - 1] : "";
    const nxt = i + 1 < n ? letters[i + 1] : "";
    if ("ьъ".includes(c)) return;
    if (VOWELS.includes(c)) {
      vi += 1;
      const stressed = vi === stress;
      let afterSoft = out.length > 0 && (out.at(-1).endsWith("ʲ") || ["tɕ", "ɕː", "j"].includes(out.at(-1)));
      const afterHardOnly = HARD_ONLY.has(prev);
      const iot = "еёюя".includes(c) && (i === 0 || VOWELS.includes(prev) || "ьъ".includes(prev));
      if ("еёюя".includes(c) && (iot || "ьъ".includes(prev))) {
        out.push("j");
        afterSoft = true;
      } else if (SOFT_V.includes(c) && out.length && has(CONS, prev) && !HARD_ONLY.has(prev) && !SOFT_ONLY.has(prev)) {
        if (!out.at(-1).endsWith("ʲ")) out[out.length - 1] += "ʲ";
        afterSoft = true;
      }
      const base = c === "и" && afterHardOnly ? "ɨ" : BASE_VOWEL[c];
      let v;
      if (stressed) {
        v = base;
        if (c === "е" && afterHardOnly) v = "e";
      } else {
        const pretonic1 = vi === stress - 1;
        const initial = i === 0 || (out.length === 1 && out[0] === "j" && "еёюя".includes(c));
        const final = vi === nv - 1;
        if (base === "a" || base === "o" || base === "e") {
          if (afterHardOnly && base === "e") v = "ɨ";
          else if (afterSoft) v = final && base === "a" ? "ə" : "ɪ";
          else if (afterHardOnly && base === "a" && !pretonic1) v = "ə";
          else if (pretonic1 || i === 0) v = "ɐ";
          else v = "ə";
        } else if (base === "u") {
          v = "ʊ";
        } else if (base === "i") {
          v = "ɪ";
        } else {
          v = "ɨ";
        }
        if (initial && (base === "a" || base === "o") && !out.length) v = "ɐ";
      }
      if (zipa) {
        // ZIPA conventions (FLEURS ru_ru): weak reduction - ɐ/ə heard as a (55-70 %), unstressed е as ɛ, и as i, у as u; stressed е as ɛ (75 %)
        if (stressed && v === "e") {
          v = "ɛ";
        } else if (!stressed) {
          v = { ɐ: "a", ə: "a", ʊ: "u" }[v] ?? v;
          if (v === "ɪ") v = "еэ".includes(c) ? "ɛ" : c === "я" ? "a" : "i";
        }
      }
      out.push(v + (stressed ? "1" : ""));
      return;
    }
    // consonant
    let ph = CONS[c];
    if (c === "г" && i + 2 <= n && (w.endsWith("ого") || w.endsWith("его")) && i === n - 2) ph = "v"; // -ого / -его genitive
    let soft = false;
    if (!HARD_ONLY.has(c) && !SOFT_ONLY.has(c)) {
      if (nxt === "ь" || (nxt && SOFT_V.includes(nxt))) soft = true;
    }
    if (soft) ph += "ʲ";
    if (c === "й") ph = "j";
    out.push(ph);
  });
  // cluster simplifications on the phone string
  let s = out.join(" ");
  for (const [a, b] of [["tʲ sʲ ɐ", "ts ə"], ["t sʲ ɐ", "ts ə"], ["tʲ s ə", "ts ə"], ["t s ə", "ts ə"],
    ["tʲ sʲ ə", "ts ə"], ["t sʲ ə", "ts ə"],
    ["s tɕ", "ɕː"], ["z tɕ", "ɕː"], ["sʲ tɕ", "ɕː"], ["s t n", "s n"], ["z d n", "z n"],
    ["l n ts", "n ts"], ["v s t v", "s t v"], ["t s", "ts"], ["d s", "ts"], ["tɕ n", "tɕ n"]]) {
    s = ` ${s} `.replaceAll(` ${a} `, ` ${b} `).trim();
  }
  const res = s.split(" ").filter(Boolean);
  // final devoicing and regressive voicing assimilation (right to left)
  let state = "end";
  for (let j = res.length - 1; j >= 0; j--) {
    const core = noOne(res[j]);
    const b = core.replaceAll("ʲ", "");
    const soft = core.includes("ʲ") ? "ʲ" : "";
    if (isNucleusIpa(core) || SONORANT.has(b)) {
      state = "son";
      continue;
    }
    if (b === "v") { // в devoices but does not trigger voicing
      if (state === "end" || state === "voiceless") {
        res[j] = `f${soft}`;
        state = "voiceless";
      } else {
        state = "son";
      }
      continue;
    }
    if ((state === "end" || state === "voiceless") && has(VOICED_PAIR, b)) res[j] = VOICED_PAIR[b] + soft;
    else if (state === "voiced" && has(VOICELESS_PAIR, b) && !zipa) res[j] = VOICELESS_PAIR[b] + soft;
    const nb = res[j].replaceAll("ʲ", "");
    state = has(VOICED_PAIR, nb) ? "voiced" : "voiceless";
  }
  return res;
}

const EXC_VOWEL = { ɐ: "a", ə: "a", ɪ: "i", ʊ: "u", e: "ɛ", ɵ: "o", æ: "a", ʉ: "u" };
// ZIPA consonant conventions (FLEURS ru_ru) -> canonical, alternatives
const CONS_ZIPA = {
  l: ["ɭ", ["l"]], lʲ: ["ɭʲ", ["lʲ", "ɭ"]], rʲ: ["r", ["rʲ"]], mʲ: ["m", ["mʲ"]],
  tʲ: ["ts", ["tsʲ", "tʲ", "t"]], dʲ: ["dz", ["dzʲ", "dʲ", "zʲ", "d"]],
  tɕ: ["ʈʂ", ["tʂ", "tɕ", "tʃ", "tsʲ"]], "ɕː": ["ʂʲ", ["ʂ", "ɕ", "ɕː", "sʲ", "ʃ"]],
  "ʑː": ["ʐʲ", ["ʐ", "ʑ"]],
};
const PLAIN_BEFORE_V = new Set("kgxf");
const VOWEL_ALTS = { a: ["ɐ", "ə", "ɑ", "ʌ"], i: ["ɪ", "ɛ", "ɨ"], ɛ: ["ɪ", "i", "e"], u: ["ʊ"], ɨ: ["ɪ", "a"] };

// Round 8: reduction-aware targets (ru_vowels.json): for words whose stress is known the primary symbol becomes the
// most frequent realisation and an alternative is kept only if natives produce it in at least VOWEL_MIN of the cases.
const MEASURED_TARGETS = true;
const VOWEL_MIN = 0.15;
const CLASS_MIN_N = 30;
const KNOWN_STRESS = new Set(["lex", "accent", "yo", "mono", "clitic", "extra", "fix"]);
const EXTRA_STRESS = true;
const STRESS_FIX = true;

/** One [letter, position, context] per vowel letter of a Cyrillic word. */
export function vowelKeys(word, stressed) {
  const letters = [...word.toLowerCase()].filter((c) => VOWELS.includes(c) || has(CONS, c) || "ьъ".includes(c));
  const vpos = letters.flatMap((c, i) => (VOWELS.includes(c) ? [i] : []));
  return vpos.map((i, k) => {
    let pos;
    if (stressed === null) pos = "C";
    else if (k === stressed) pos = "S";
    else if (k === stressed - 1) pos = "P1";
    else if (k < stressed) pos = "P2";
    else if (k === vpos.length - 1) pos = "F";
    else pos = "T";
    const prev = i ? letters[i - 1] : "";
    const ctx = !prev || VOWELS.includes(prev) || "ьъ".includes(prev) ? "V" : HARD_ONLY.has(prev) ? "H" : "C";
    return [letters[i], pos, ctx];
  });
}

/** origin: 't' 'tʲ' 'd' 'dʲ'; next: Vi before и-type vowels, V other vowel, C consonant, # word end. */
function consKey(origin, nxt, nxtNucleus = false) {
  if (nxt === null) return [origin, "#"];
  if (nxtNucleus) return [origin, "iɪ".includes([...nxt][0]) ? "Vi" : "V"];
  return [origin, "C"];
}

const keyOf = (parts) => parts.join("|");

function readVariants(text) {
  const out = new Map();
  if (text == null) return out;
  for (const line of text.split("\n")) {
    if (line[0] === "#" || !line.includes("\t")) continue;
    const tab = line.indexOf("\t");
    const k = line.slice(0, tab);
    const v = line.slice(tab + 1);
    out.set(k, v.split("|").map((x) => {
      const c = x.indexOf(":");
      const [a, b] = c < 0 ? [x, ""] : [x.slice(0, c), x.slice(c + 1)];
      return [Number.parseInt(a, 10), b || null];
    }));
  }
  return out;
}

export class Russian extends EuG2P {
  /** data: { stress: ru.tsv, stressModel: ru_stress.tsv, extra: ru_stress_extra.tsv, fix: ru_stress_fix.tsv, vowels: ru_vowels.json } */
  constructor(data) {
    super(data);
    const { lex, meta } = parseLexicon(data.stress);
    this.stress = lex;
    if (meta.onsets !== undefined) {
      this.onsets = parseOnsets(meta.onsets);
      this.onsetSet = new Set(this.onsets.map((o) => o.join(" ")));
    }
    this.keys = [...lex.keys()]; // the file is sorted: bisection and prefix scans for the stem search
    this.src = new Map(); // word -> where its stress came from
    this.vowelTable = new Map();
    for (const e of JSON.parse(data.vowels).classes) this.vowelTable.set(keyOf(e.key), [Number(e.n), e.dist]);
    this.vowelMin = VOWEL_MIN;
    this.extraStress = readVariants(data.extra);
    this.useExtraStress = EXTRA_STRESS;
    this.stressFix = readVariants(data.fix);
    this.useStressFix = STRESS_FIX;
    this.resp = new Map(); // word -> spelling with ё restored (extra lexicon)
    this.measuredTargets = MEASURED_TARGETS;
  }

  stripAccent(w) {
    const c = w.normalize("NFC");
    if (!c.includes(ACUTE)) return [w, null];
    let vi = -1;
    let idx = null;
    for (const ch of c) {
      if (VOWELS.includes(ch.toLowerCase())) vi += 1;
      else if (ch === ACUTE && vi >= 0) idx = vi;
    }
    return [c.replaceAll(ACUTE, "").normalize("NFC"), idx];
  }

  lookup(w) {
    const [w2, marked] = this.stripAccent(w);
    const v = this.stress.get(w2);
    this.src.set(w, v !== undefined ? "lex" : "stem");
    if (marked !== null) {
      this.src.set(w, "accent");
      if (v !== undefined && !isDigits(v)) {
        const ph = v.split(" ").filter(Boolean);
        const nuc = ph.flatMap((x, i) => (isNucleusIpa(noOne(x)) ? [i] : []));
        if (marked < nuc.length && ph[nuc[marked]].endsWith("1")) {
          return [ph.map((x) => (has(EXC_VOWEL, noOne(x)) ? EXC_VOWEL[noOne(x)] : noOne(x)) + (x.endsWith("1") ? "1" : ""))];
        }
      }
      return [rules(w2, marked, true)];
    }
    if (CLITICS.has(w2) && (v === undefined || isDigits(v))) {
      this.src.set(w, "clitic");
      return [rules(w2, -1, true)]; // unstressed: reduced vowels
    }
    const fx = this.useStressFix && (v === undefined || isDigits(v)) ? this.stressFix.get(w2) : undefined;
    if (fx?.length) {
      this.src.set(w, fx.length === 1 ? "fix" : "homograph");
      if (fx[0][1]) this.resp.set(w, fx[0][1]);
      return fx.map(([idx, resp]) => rules(resp || w2, idx, true));
    }
    if (v !== undefined) {
      if (isDigits(v)) return [rules(w2, Number.parseInt(v, 10), true)];
      return [v.split(" ").filter(Boolean).map((x) => (has(EXC_VOWEL, noOne(x)) ? EXC_VOWEL[noOne(x)] : noOne(x)) + (x.endsWith("1") ? "1" : ""))];
    }
    const vow = [...w2].filter((c) => VOWELS.includes(c));
    if (vow.includes("ё")) {
      this.src.set(w, "yo");
      return [rules(w2, vow.indexOf("ё"), true)];
    }
    if (vow.length <= 1) {
      this.src.set(w, "mono");
      return [rules(w2, 0, true)];
    }
    const ex = this.useExtraStress ? this.extraStress.get(w2) : undefined;
    if (ex?.length) {
      this.src.set(w, ex.length === 1 ? "extra" : "homograph");
      if (ex[0][1]) this.resp.set(w, ex[0][1]);
      return ex.map(([idx, resp]) => rules(resp || w2, idx, true));
    }
    const k = this.stemStress(w2, vow.length);
    if (k !== null) return [rules(w2, k, true)];
    return null;
  }

  /** Inflected form missing from the lexicon: reuse the stress of forms sharing the stem when it falls on the stem (fixed stem stress). */
  stemStress(w, nv) {
    const chars = [...w];
    for (const cut of [1, 2, 3]) {
      if (chars.length - cut < 3) break;
      const stem = chars.slice(0, chars.length - cut).join("");
      const sv = chars.slice(0, chars.length - cut).filter((c) => VOWELS.includes(c)).length;
      if (sv === 0) continue;
      let lo = 0;
      let hi = this.keys.length;
      while (lo < hi) { // bisect_left
        const mid = (lo + hi) >> 1;
        if (this.keys[mid] < stem) lo = mid + 1;
        else hi = mid;
      }
      const votes = new Map();
      for (let i = lo; i < this.keys.length && this.keys[i].startsWith(stem); i++) {
        const k = this.keys[i];
        const v = this.stress.get(k);
        if ([...k].length - [...stem].length <= 4 && isDigits(v)) votes.set(Number(v), (votes.get(Number(v)) ?? 0) + 1);
      }
      if (votes.size) {
        let best = null;
        for (const [key, count] of votes) if (best === null || count > votes.get(best)) best = key;
        const total = [...votes.values()].reduce((a, b) => a + b, 0);
        if (best < sv && votes.get(best) >= 0.7 * total) return best;
        return null;
      }
    }
    return null;
  }

  oovPhones(w) {
    this.src.set(w, "oov");
    const [w2] = this.stripAccent(w);
    if (w2.includes("ё")) return rules(w2, [...w2].filter((c) => VOWELS.includes(c)).indexOf("ё"), true);
    const nv = [...w2].filter((c) => VOWELS.includes(c)).length;
    if (nv === 0) return rules(w2, 0, true);
    const k = this.stressModel ? this.stressModel.predict(w2, nv) : nv - 1;
    return rules(w2, k, true);
  }

  fixStress(phones) { return phones; }

  rewrite(phones) { return phones; }

  buildWord(tok, items, warnings) {
    const w = super.buildWord(tok, items, warnings);
    if (!w.phones.length) return w;
    if (items.length === 1 && CLITICS.has(items[0]) && w.syls.length <= 2) {
      w.syls = w.syls.map(([a, b]) => [a, b, 0]);
      for (const p of w.phones) {
        if (p.ipa === "a") {
          p.ipa = "ɑ"; // ZIPA: на, за, как, так, а -> ɑ (60-77 %)
          p.addAlt("a", P_COMMON);
        }
      }
    }
    const stressed = new Set();
    for (const [a, b, st] of w.syls) if (st === 1) for (let k = a; k < b; k++) stressed.add(k);
    const n = w.phones.length;
    const origin = new Map();
    w.phones.forEach((p, k) => { if (["t", "tʲ", "d", "dʲ"].includes(p.ipa)) origin.set(k, p.ipa); });
    for (let k = 0; k < n; k++) {
      const p = w.phones[k];
      if (!p.nucleus && (p.ipa.includes("ˠ") || (p.ipa.includes("ː") && p.ipa !== "ɕː"))) {
        const base = p.ipa.replaceAll("ˠ", "").replaceAll("ː", "");
        p.ipa = base;
        p.addAlt([...base].length === 1 ? base + base : base, P_MED);
      }
      const nxt = k + 1 < n ? w.phones[k + 1] : null;
      const beforeC = nxt === null || !nxt.nucleus;
      const beforeI = nxt !== null && nxt.nucleus && "iɪ".includes([...nxt.ipa][0]);
      if (p.ipa.endsWith("ʲ") && !p.nucleus && p.ipa !== "ɕː" && p.ipa !== "ʑː") {
        // ZIPA marks palatalisation before e/a/o/u vowels (written ʲ), not before i and rarely before a consonant
        const soft = p.ipa;
        const plain = soft.slice(0, -1);
        const mapped = { t: "ts", d: "dz", l: "ɭ", tɕ: "ʈʂ" }[plain] ?? plain;
        p.ipa = beforeC || beforeI || PLAIN_BEFORE_V.has(plain) ? mapped : `${mapped}ʲ`;
        for (const x of dedupe([soft, mapped, `${mapped}ʲ`, plain])) p.addAlt(x, P_COMMON);
        continue;
      }
      if (has(CONS_ZIPA, p.ipa)) {
        const [can, alts] = CONS_ZIPA[p.ipa];
        p.ipa = can;
        for (const x of alts) p.addAlt(x, P_COMMON);
      } else if (p.nucleus && !stressed.has(k) && has(VOWEL_ALTS, p.ipa)) {
        for (const x of VOWEL_ALTS[p.ipa]) p.addAlt(x, P_COMMON);
      } else if (p.nucleus && ["ɛ", "o", "a"].includes(p.ipa)) {
        p.addAlt({ ɛ: "e", o: "ʌ", a: "ɑ" }[p.ipa], P_COMMON);
      } else if (p.ipa === "j" && k > 0 && k < n - 1 && w.phones[k - 1].nucleus && w.phones[k + 1].nucleus) {
        p.addAlt("", P_MED);
      }
    }
    if (this.measuredTargets && this.vowelTable.size && items.length === 1 && KNOWN_STRESS.has(this.src.get(items[0]))) {
      this.measuredTargetsOf(w, this.resp.get(items[0]) ?? items[0], origin);
    }
    return w;
  }

  setTarget(p, key) {
    const e = this.vowelTable.get(keyOf(key));
    if (e === undefined || e[0] < CLASS_MIN_N) return false;
    const dist = e[1];
    let prim = null;
    for (const a of Object.keys(dist)) if (prim === null || dist[a] > dist[prim]) prim = a;
    const top = dist[prim];
    const keepDrop = p.alts.filter(([a]) => a === "");
    p.ipa = prim;
    p.alts = [
      ...Object.entries(dist).sort((x, y) => y[1] - x[1]).filter(([a, s]) => a !== prim && a && s >= this.vowelMin).map(([a, s]) => [a, log(s / top)]),
      ...keepDrop,
    ];
    return true;
  }

  /** Round 8: measured primary + alternatives for vowels and t/d (see VOWEL_MIN). */
  measuredTargetsOf(w, word, origin) {
    const st = w.syls.flatMap(([, , s], i) => (s === 1 ? [i] : []));
    const nuc = w.phones.filter((p) => p.nucleus);
    const keys = vowelKeys(word, st.length ? st[0] : null);
    if (keys.length === nuc.length && nuc.length === w.syls.length) nuc.forEach((p, i) => this.setTarget(p, keys[i]));
    const n = w.phones.length;
    for (const [k, o] of origin) {
      const nx = k + 1 < n ? w.phones[k + 1] : null;
      this.setTarget(w.phones[k], consKey(o, nx ? nx.ipa : null, Boolean(nx && nx.nucleus)));
    }
  }

  connected(words) {
    for (let i = 0; i < words.length - 1; i++) {
      const w = words[i];
      const nx = words[i + 1];
      const last = w.phones.at(-1);
      const first = nx.phones[0];
      const fb = first.ipa.replaceAll("ʲ", "");
      const lb = last.ipa.replaceAll("ʲ", "");
      const soft = last.ipa.includes("ʲ") ? "ʲ" : "";
      // voicing assimilation across the word boundary
      if (has(VOICED_PAIR, fb) && fb !== "v" && has(VOICELESS_PAIR, lb)) last.addAlt(VOICELESS_PAIR[lb] + soft, w.phones.length <= 2 ? P_COMMON : P_MED);
      if (has(VOICELESS_PAIR, fb) && has(VOICED_PAIR, lb)) last.addAlt(VOICED_PAIR[lb] + soft, P_MED);
      // one-consonant prepositions take the voicing of the next word
      const it = w.info.items;
      if (it?.length === 1 && ["в", "к", "с"].includes(it[0]) && w.phones.length === 1) {
        const voiced = { в: "v", к: "g", с: "z" }[it[0]];
        const voiceless = { в: "f", к: "k", с: "s" }[it[0]];
        let can;
        if (has(VOICELESS_PAIR, fb) || (["x", "ts", "ʈʂ", "ʂʲ", "tɕ", "ɕː", "dz"].includes(fb) && fb !== "dz")) can = voiceless;
        else if (has(VOICED_PAIR, fb) || fb === "dz") can = it[0] !== "в" ? voiced : "v";
        else can = { в: "v", к: "k", с: "s" }[it[0]];
        if (last.ipa !== can) {
          const old = last.ipa;
          last.ipa = can;
          last.alts = last.alts.filter(([a]) => a !== can);
          last.addAlt(old, P_MED);
        }
        // cross-word geminate after a one-consonant preposition ("в воскресенье", "с сыном", "к кому"): put the
        // drop option on the second word's onset so a fully omitted preposition is still caught
        if (last.ipa === fb && nx.phones.length > 1) {
          first.addAlt("", P_COMMON);
          if (first.ipa !== last.ipa) last.addAlt(first.ipa, P_COMMON);
        }
      }
    }
    for (const w of words) {
      const ph = w.phones;
      for (let k = 0; k < ph.length - 1; k++) {
        // optional assimilative softening (сн, ст, зд, нт ... before a soft consonant)
        const a = ph[k];
        const b = ph[k + 1];
        if (["s", "z", "n", "t", "d"].includes(a.ipa) && b.ipa.endsWith("ʲ") && !b.nucleus) a.addAlt(`${a.ipa}ʲ`, P_MED);
      }
    }
  }
}

Object.assign(Russian.prototype, {
  lang: "ru",
  decimalComma: true,
  thousandSpace: true,
  ordinals: "-?(?:й|го|му|м|я|е|х|ми|ю|ое|ая|ой)",
  numLang: "ru",
  letters: {
    а: "а", б: "бэ", в: "вэ", г: "гэ", д: "дэ", е: "е", ж: "жэ", з: "зэ", и: "и",
    к: "ка", л: "эль", м: "эм", н: "эн", о: "о", п: "пэ", р: "эр", с: "эс",
    т: "тэ", у: "у", ф: "эф", х: "ха", ц: "цэ", ч: "чэ", ш: "ша", э: "э", ю: "ю",
    я: "я",
  },
  symbols: { "%": "процентов", "&": "и", $: "долларов", "€": "евро", "+": "плюс", "=": "равно", "№": "номер", "°": "градусов" },
  abbrev: {
    "т.е": "то есть", "т.д": "так далее", "т.п": "тому подобное", г: "год", гг: "годы",
    км: "километров", кг: "килограммов", см: "сантиметров", млн: "миллионов",
    млрд: "миллиардов", тыс: "тысяч", др: "другие", им: "имени", ул: "улица",
  },
});

export const create = (data) => new Russian(data);
