// French text front-end (no word stress), ported from pronunciada 1.4.1 text/fr.py (ipa-dict fr_FR lexicon,
// letter-to-sound table for unknown words). Keep it line-for-line with the Python (tools/port_check.py).

import { EuG2P, P_COMMON, P_LOW, P_MED, Phone } from "./eu.js";

const ELIDED = {
  l: "l", d: "d", j: "ʒ", m: "m", t: "t", s: "s", n: "n", c: "s", ç: "s",
  qu: "k", jusqu: "ʒ y s k", lorsqu: "l ɔ ʁ s k", puisqu: "p ɥ i s k", quoiqu: "k w a k",
  presqu: "p ʁ ɛ s k", quelqu: "k ɛ l k",
};
const FUNC_PRON = {
  est: "ɛ s t", plus: "p l y", tous: "t u", fils: "f i s", as: "a", couvent: "k u v",
  t: "t", "-t-": "t", ce: "s ə", que: "k ə", de: "d ə", le: "l ə", je: "ʒ ə",
  me: "m ə", te: "t ə", se: "s ə", ne: "n ə", un: "y n", en: "ɑ̃", dix: "d i s",
  six: "s i s", huit: "ɥ i t", cent: "s ɑ̃", vingt: "v ɛ̃", neuf: "n œ f", os: "ɔ s",
};
const LATENT = { s: "z", x: "z", z: "z", t: "t", d: "t", n: "n", p: "p", r: "ʁ" };
const OBLIGATORY = new Set(["les", "des", "ces", "mes", "tes", "ses", "nos", "vos", "leurs", "aux", "un", "aucun", "mon",
  "ton", "son", "quels", "quelles", "certains", "certaines", "plusieurs", "deux", "trois",
  "six", "dix", "nous", "vous", "ils", "elles", "on", "en", "dans", "chez", "sans", "sous",
  "très", "tout", "quand", "dont", "bien", "rien", "aucuns", "toutes", "tous", "grands",
  "petits", "grand", "petit", "gros", "premier", "dernier", "vingt", "cent", "c'est", "lesquels"]);
const OPTIONAL = new Set(["est", "sont", "ont", "était", "étaient", "avait", "avaient", "sera", "seront", "pas", "plus",
  "mais", "toujours", "jamais", "après", "avant", "depuis", "assez", "trop", "beaucoup", "souvent",
  "peu", "font", "vont", "doit", "peut", "fait", "étant", "comment", "alors", "pendant", "devant"]);
const H_ASPIRE = new Set(["haut", "haute", "hauts", "hautes", "héros", "hibou", "hache", "haine", "hall", "hameau", "hamster",
  "hanche", "handicap", "hangar", "hareng", "haricot", "hasard", "hâte", "hausse", "hollande",
  "hongrois", "honte", "hors", "huit", "huitième", "hurler", "hockey", "hiérarchie", "hamac", "harpe",
  "hérisson", "héron", "hêtre", "hibou", "homard", "hublot", "huer", "hutte", "hongrie", "hauteur",
  "hollandais", "halte", "hareng", "honteux", "haïr", "harceler", "hardi"]);
const LETTER_PRON = {
  "#a": "a", "#bé": "b e", "#cé": "s e", "#dé": "d e", "#e": "ə", "#effe": "ɛ f", "#gé": "ʒ e",
  "#ache": "a ʃ", "#i": "i", "#ji": "ʒ i", "#ka": "k a", "#elle": "ɛ l", "#emme": "ɛ m", "#enne": "ɛ n",
  "#o": "o", "#pé": "p e", "#qu": "k y", "#erre": "ɛ ʁ", "#esse": "ɛ s", "#té": "t e", "#u": "y",
  "#vé": "v e", "#double": "d u b l", "#ixe": "i k s", "#grec": "g ʁ ɛ k", "#zède": "z ɛ d",
};
const CLITIC_SCHWA = new Set(["le", "de", "ce", "je", "me", "te", "se", "ne", "que"]);
const VOWEL_LETTERS = new Set("aeiouyéèêëàâîïôûùœæ");
const ALT_VOWEL = { "œ̃": "ɛ̃", e: "ɛ", ɛ: "e", o: "ɔ", ɔ: "o", ø: "œ", œ: "ø", a: "ɑ", ɑ: "a" };
const has = (o, k) => Object.hasOwn(o, k);

export class French extends EuG2P {
  expandToken(tok, warnings) {
    const items = super.expandToken(tok, warnings);
    if (items && items.length === 1 && items[0].includes("'") && !this.lex.has(items[0])) {
      const cut = items[0].indexOf("'");
      const head = items[0].slice(0, cut);
      const tail = items[0].slice(cut + 1);
      if (has(ELIDED, head) && tail) return [`${head}'`, tail];
    }
    return items;
  }

  lookup(w) {
    if (has(LETTER_PRON, w)) return [LETTER_PRON[w].split(" ")];
    if (has(FUNC_PRON, w)) return [FUNC_PRON[w].split(" ")];
    if (w.endsWith("'") && has(ELIDED, w.slice(0, -1))) return [ELIDED[w.slice(0, -1)].split(" ")];
    let prons = super.lookup(w);
    // Lexicon compounds ending in -un / 'un (vingt-et-un, quelqu'un, ...) bypass FUNC_PRON["un"] = "y n",
    // while ZIPA still emits [y n] for the final "un" piece.
    if (prons?.length && (w.endsWith("-un") || w.endsWith("'un"))) {
      prons = prons.map((p) => (p.length && (p.at(-1) === "œ̃" || p.at(-1) === "ɛ̃") ? [...p.slice(0, -1), "y", "n"] : p));
    }
    return prons;
  }

  buildWord(tok, items, warnings) {
    const w = super.buildWord(tok, items, warnings);
    if (!w.phones.length) return w;
    const ph = w.phones;
    const n = ph.length;
    if (items.length === 1 && items[0] === "est") {
      ph[1].addAlt("", P_COMMON);
      ph[2].addAlt("", P_COMMON);
    }
    const lastIt = items.length ? items.at(-1) : "";
    if ((lastIt === "un" || lastIt.endsWith("-un") || lastIt.endsWith("'un")) && n >= 2 && ph[n - 2].ipa === "y" && ph[n - 1].ipa === "n") {
      ph[n - 2].addAlt("œ̃", P_COMMON);
      ph[n - 2].addAlt("ɛ̃", P_COMMON);
      ph[n - 1].addAlt("", P_COMMON);
    }
    // final orthographic -e / -es after a pronounced consonant: optional final schwa
    if ((lastIt.endsWith("e") || lastIt.endsWith("es"))
      && !["ée", "ées", "ie", "ies", "ue", "ues"].some((x) => lastIt.endsWith(x))
      && n > 1 && !ph[n - 1].nucleus) {
      ph[n - 1].addAlt(`${ph[n - 1].ipa}ə`, P_MED);
      ph[n - 1].addAlt(`${ph[n - 1].ipa}ɛ`, P_MED);
    }
    ph.forEach((p, k) => {
      if (p.ipa === "ə") {
        // schwa elision (le, de, que ...; samedi, petit)
        const last = items.length ? items.at(-1) : "";
        p.addAlt("", items.length === 1 && CLITIC_SCHWA.has(last) ? P_COMMON : P_MED);
      }
      if (p.ipa === "ʁ") {
        p.addAlt("ʀ", P_COMMON);
        if (k === n - 1 && k > 0 && !ph[k - 1].nucleus) p.addAlt("", P_MED); // final cluster -tre, -bre simplification
      }
      if (p.ipa === "l" && k === n - 1 && k > 0 && !ph[k - 1].nucleus) p.addAlt("", P_MED); // table, possible
      const alt = has(ALT_VOWEL, p.ipa) ? ALT_VOWEL[p.ipa] : undefined;
      if (alt) p.addAlt(alt, P_COMMON);
    });
    // latent final consonant for liaison (orthography vs pronunciation)
    const lastItem = items.length ? items.at(-1) : "";
    let latent = null;
    if (lastItem && has(LATENT, lastItem.at(-1))) {
      const cons = LATENT[lastItem.at(-1)];
      const lastPh = ph[n - 1].ipa;
      if (lastPh !== cons && (ph[n - 1].nucleus || "sxz".includes(lastItem.at(-1)))) {
        if (!(lastItem.at(-1) === "n" && !lastPh.includes("\u0303"))) {
          if (!(lastItem.at(-1) === "r" && !["premier", "dernier", "léger"].includes(lastItem))) latent = cons;
        }
      }
    }
    w.info.latent = latent;
    w.info.last_item = lastItem;
    return w;
  }

  connected(words) {
    for (let i = 0; i < words.length - 1; i++) {
      const w = words[i];
      const nx = words[i + 1];
      const latent = w.info.latent;
      if (!latent) continue;
      const firstItem = (nx.info.items ?? [""])[0] ?? "";
      if (H_ASPIRE.has(firstItem) || !firstItem) continue;
      const f0 = nx.phones[0];
      const startsV = f0.nucleus || (["j", "w", "ɥ"].includes(f0.ipa) && VOWEL_LETTERS.has([...firstItem][0]));
      if (!startsV || ([...firstItem][0] === "y" && f0.ipa === "j" && firstItem !== "y")) continue;
      const word = w.info.last_item ?? "";
      let prior;
      if (OBLIGATORY.has(word)) prior = P_LOW; // obligatory: in the canonical form, dropping is rare
      else if (OPTIONAL.has(word)) prior = P_COMMON; // optional: consonant may or may not be pronounced
      else continue;
      const last = w.phones.at(-1);
      const p = new Phone(latent, false);
      p.addAlt("", prior);
      w.phones.push(p);
      // the liaison consonant joins the last syllable of its word (enchaînement is free)
      const [a, b, st] = w.syls.at(-1);
      w.syls[w.syls.length - 1] = [a, b + 1, st];
      if (latent === "n" && last.ipa.includes("\u0303")) last.addAlt(last.ipa.replaceAll("\u0303", ""), P_MED); // bon ami: denasalised
    }
  }
}

Object.assign(French.prototype, {
  lang: "fr",
  defaultStress: null,
  decimalComma: true,
  thousandSpace: true,
  ordinals: "er|re|ère|e|ème|es|èmes",
  numLang: "fr",
  letters: {
    a: "#a", b: "#bé", c: "#cé", d: "#dé", e: "#e", f: "#effe", g: "#gé", h: "#ache",
    i: "#i", j: "#ji", k: "#ka", l: "#elle", m: "#emme", n: "#enne", o: "#o", p: "#pé",
    q: "#qu", r: "#erre", s: "#esse", t: "#té", u: "#u", v: "#vé", w: "#double #vé",
    x: "#ixe", y: "#i #grec", z: "#zède",
  },
  symbols: { "%": "pour cent", "&": "et", $: "dollars", "€": "euros", "+": "plus", "=": "égale", "@": "arobase", "°": "degrés" },
  abbrev: {
    m: "monsieur", mme: "madame", mlle: "mademoiselle", dr: "docteur", st: "saint",
    ste: "sainte", etc: "et cetera", km: "kilomètres", kg: "kilogrammes", cm: "centimètres",
    env: "environ", av: "avenue", bd: "boulevard", "n°": "numéro",
  },
});
export const create = (data) => new French(data);
