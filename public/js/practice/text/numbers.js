// Number speller for German, French, Spanish, Portuguese (Brazil), Italian and Russian, ported from
// pronunciada/text/numbers.py (1.4.1; English is numbers-en.js). Same strings, same limits, same failures
// (a throw here is the "number_failed" warning there). Integers are BigInt; a Russian decimal is a Number.

import { num2words as english } from "./numbers-en.js";
import { log } from "./pylog.js";

const LIMIT_36 = 10n ** 36n;

/** Groups of the number, lowest first: 1234567 -> [567, 234, 1]. */
function groups(n, size = 1000) {
  const big = BigInt(size);
  const out = [];
  for (;;) {
    out.push(Number(n % big));
    n /= big;
    if (!n) return out;
  }
}

function limit(n, max, Err = RangeError) {
  if (n >= max) throw new Err(`${n} is too large (limit ${max})`);
}

const words = (s) => s.split(" ");
const rsplitLast = (s) => s.slice(s.lastIndexOf(" ") + 1);

// =========================================================================== German

const DE_ONES = words("null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn "
  + "fünfzehn sechzehn siebzehn achtzehn neunzehn");
const DE_TENS = words("_ _ zwanzig dreißig vierzig fünfzig sechzig siebzig achtzig neunzig");
const DE_SCALES = words("Million Milliarde Billion Billiarde Trillion Trilliarde Quadrillion Quadrilliarde "
  + "Quintillion Quintilliarde").map((w) => [w, w + (w.endsWith("e") ? "n" : "en")]);

function deBelow1000(n) {
  const h = Math.floor(n / 100);
  const r = n % 100;
  let s = h ? `${h === 1 ? "ein" : DE_ONES[h]}hundert` : "";
  if (r < 20) {
    s += r ? DE_ONES[r] : "";
  } else {
    const u = r % 10;
    s += (u ? `${u === 1 ? "ein" : DE_ONES[u]}und` : "") + DE_TENS[Math.floor(r / 10)];
  }
  return s;
}

function deCardinal(n) {
  limit(n, LIMIT_36);
  if (n === 0n) return "null";
  const g = groups(n);
  const parts = [];
  for (let k = g.length - 1; k > 1; k--) {
    const c = g[k];
    if (c) {
      const [one, many] = DE_SCALES[k - 2];
      parts.push(c === 1 ? `eine ${one}` : `${deBelow1000(c)} ${many}`);
    }
  }
  let low = "";
  if (g.length > 1 && g[1]) low = `${g[1] === 1 ? "ein" : deBelow1000(g[1])}tausend`;
  if (g[0]) low += deBelow1000(g[0]);
  if (low) parts.push(low);
  return parts.join(" ");
}

const DE_SCALE_WORDS = new Map(DE_SCALES.flatMap(([s, p]) => [[s.toLowerCase(), s.toLowerCase()], [p.toLowerCase(), s.toLowerCase()]]));

function deOrdinal(n) {
  let s = deCardinal(n).toLowerCase();
  if (s === "einhundert" || s === "eintausend") s = s.slice(3);
  const last = rsplitLast(s);
  if (DE_SCALE_WORDS.has(last)) {
    const scale = DE_SCALE_WORDS.get(last);
    s = s.slice(0, s.length - last.length) + scale;
    if (s.endsWith(`eine ${scale}`)) s = s.slice(0, s.length - scale.length - 5) + scale;
    const i = s.lastIndexOf(" ");
    if (i >= 0) s = s.slice(0, i) + s.slice(i + 1);
    if (s.endsWith("e")) s = s.slice(0, -1);
    return `${s}ste`;
  }
  for (const [end, rep] of [["eins", "erste"], ["drei", "dritte"], ["sieben", "siebte"], ["acht", "achte"]]) {
    if (s.endsWith(end)) return s.slice(0, s.length - end.length) + rep;
  }
  if (["zig", "ßig", "hundert", "tausend"].some((e) => s.endsWith(e))) return `${s}ste`;
  return `${s}te`;
}

// =========================================================================== French

const FR_ONES = words("zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze "
  + "seize dix-sept dix-huit dix-neuf");
const FR_TENS = words("_ _ vingt trente quarante cinquante soixante");
const FR_SCALES = words("million milliard billion billiard trillion trilliard quadrillion quadrilliard "
  + "quintillion quintilliard");

function frBelow100(n, final) {
  if (n < 20) return FR_ONES[n];
  const t = Math.floor(n / 10);
  const u = n % 10;
  if (t <= 6) return FR_TENS[t] + (!u ? "" : u === 1 ? " et un" : `-${FR_ONES[u]}`);
  if (t === 7) return `soixante${u === 1 ? " et onze" : `-${FR_ONES[10 + u]}`}`;
  if (t === 8 && !u) return final ? "quatre-vingts" : "quatre-vingt";
  return `quatre-vingt-${FR_ONES[u + (t === 9 ? 10 : 0)]}`;
}

/** final: the group ends the number or comes before million / milliard, where 'cents' and 'quatre-vingts' keep the s. */
function frBelow1000(n, final) {
  const h = Math.floor(n / 100);
  const r = n % 100;
  if (!h) return frBelow100(r, final);
  const s = h === 1 ? "cent" : `${FR_ONES[h]} cent${final && !r ? "s" : ""}`;
  return s + (r ? ` ${frBelow100(r, final)}` : "");
}

function frCardinal(n) {
  limit(n, LIMIT_36);
  if (n === 0n) return "zéro";
  const g = groups(n);
  const parts = [];
  for (let k = g.length - 1; k > 1; k--) {
    const c = g[k];
    if (c) parts.push(`${frBelow1000(c, true)} ${FR_SCALES[k - 2]}${c > 1 ? "s" : ""}`);
  }
  if (g.length > 1 && g[1]) parts.push(g[1] === 1 ? "mille" : `${frBelow1000(g[1], false)} mille`);
  if (g[0]) parts.push(frBelow1000(g[0], true));
  return parts.join(" ");
}

function frOrdinal(n) {
  if (n === 1n) return "premier";
  const s = frCardinal(n);
  const cut = Math.max(s.lastIndexOf(" "), s.lastIndexOf("-")) + 1;
  const head = s.slice(0, cut);
  let last = s.slice(cut);
  if (last === "cinq") last = "cinqu";
  else if (last === "neuf") last = "neuv";
  else if (last.endsWith("e")) last = last.slice(0, -1);
  return `${head}${last}ième`;
}

// =========================================================================== Spanish

const ES_ONES = words("cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince "
  + "dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro "
  + "veinticinco veintiséis veintisiete veintiocho veintinueve");
const ES_TENS = words("_ _ _ treinta cuarenta cincuenta sesenta setenta ochenta noventa");
const ES_HUNDREDS = words("_ ciento doscientos trescientos cuatrocientos quinientos seiscientos setecientos "
  + "ochocientos novecientos");
const ES_SCALES = [["millón", "millones"], ["billón", "billones"], ["trillón", "trillones"], ["cuatrillón", "cuatrillones"]];

function esBelow1000(n) {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const low = r < 30 ? ES_ONES[r] : ES_TENS[Math.floor(r / 10)] + (r % 10 ? ` y ${ES_ONES[r % 10]}` : "");
  if (!h) return low;
  if (h === 1 && !r) return "cien";
  return ES_HUNDREDS[h] + (r ? ` ${low}` : "");
}

function esBelowMillion(n) {
  const k = Math.floor(n / 1000);
  const r = n % 1000;
  if (!k) return esBelow1000(r);
  return (k === 1 ? "mil" : `${esBelow1000(k)} mil`) + (r ? ` ${esBelow1000(r)}` : "");
}

export function esCardinal(n) {
  limit(n, 10n ** 27n);
  const g = groups(n, 10 ** 6);
  const parts = [];
  for (let k = g.length - 1; k > 0; k--) {
    const c = g[k];
    if (c) {
      const [one, many] = ES_SCALES[k - 1];
      parts.push(c === 1 ? `un ${one}` : `${esBelowMillion(c)} ${many}`);
    }
  }
  if (g[0] || !parts.length) parts.push(esBelowMillion(g[0]));
  return parts.join(" ");
}

const ES_ORD_ONES = words("_ primero segundo tercero cuarto quinto sexto séptimo octavo noveno");
const ES_ORD_TENS = words("_ décimo vigésimo trigésimo quadragésimo quincuagésimo sexagésimo septuagésimo octogésimo nonagésimo");
const ES_ORD_HUNDREDS = words("_ centésimo ducentésimo tricentésimo cuadrigentésimo quingentésimo sexcentésimo "
  + "septigentésimo octigentésimo noningentésimo");
const ES_ORD_SCALES = new Map([[10n ** 3n, "milésimo"], [10n ** 6n, "millonésimo"], [10n ** 9n, "billonésimo"],
  [10n ** 12n, "trillonésimo"], [10n ** 15n, "cuadrillonésimo"]]);

function esOrdinal(n) {
  if (n >= 10n ** 18n) return esCardinal(n);
  return esOrd(n, 0);
}

function esOrd(n, depth) {
  if (depth > 200) throw new RangeError("maximum recursion depth exceeded");
  if (n === 0n) return "";
  if (n < 10n) return ES_ORD_ONES[Number(n)];
  if (n < 20n) {
    const u = Number(n) - 10;
    if (n === 10n) return "décimo";
    if (n < 13n) return `décimo${ES_ORD_ONES[u]}`;
    return `décimo ${ES_ORD_ONES[u]}`;
  }
  if (n < 100n) {
    const t = Number(n / 10n);
    const u = Number(n % 10n);
    return ES_ORD_TENS[t] + (u ? ` ${ES_ORD_ONES[u]}` : "");
  }
  if (n < 1000n) {
    const h = Number(n / 100n);
    const r = n % 100n;
    return ES_ORD_HUNDREDS[h] + (r ? ` ${esOrd(r, depth + 1)}` : "");
  }
  const p = 10n ** (BigInt(Math.floor(log(Number(n)) / log(1000))) * 3n);
  const word = ES_ORD_SCALES.get(p);
  if (word === undefined) throw new RangeError(`no scale ${p}`);
  const c = n / p;
  const r = n % p;
  const s = (c === 1n ? "" : esCardinal(c)) + word;
  return s + (r ? ` ${esOrd(r, depth + 1)}` : "");
}

// =========================================================================== Portuguese (Brazil)

const PT_ONES = words("zero um dois três quatro cinco seis sete oito nove dez onze doze treze catorze quinze "
  + "dezesseis dezessete dezoito dezenove");
const PT_TENS = words("_ _ vinte trinta quarenta cinquenta sessenta setenta oitenta noventa");
const PT_HUNDREDS = words("_ cento duzentos trezentos quatrocentos quinhentos seiscentos setecentos oitocentos novecentos");
const PT_SCALES = [["milhão", "milhões"], ["bilhão", "bilhões"], ["trilhão", "trilhões"], ["quatrilhão", "quatrilhões"]];
const PT_COMMA_AFTER = ["mil", "milhão", "milhões", "bilhão", "bilhões", "trilhão", "trilhões", "quatrilhão", "quatrilhões"];

function ptBelow1000(n) {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const low = r < 20 ? PT_ONES[r] : PT_TENS[Math.floor(r / 10)] + (r % 10 ? ` e ${PT_ONES[r % 10]}` : "");
  if (!h) return low;
  if (h === 1 && !r) return "cem";
  return PT_HUNDREDS[h] + (r ? ` e ${low}` : "");
}

function ptCardinal(n) {
  limit(n, 10n ** 18n);
  const g = groups(n);
  const parts = [];
  for (let k = g.length - 1; k > 0; k--) {
    const c = g[k];
    if (!c) continue;
    if (k === 1) {
      parts.push(c === 1 ? "mil" : `${ptBelow1000(c)} mil`);
    } else {
      const [one, many] = PT_SCALES[k - 2];
      parts.push(c === 1 ? `um ${one}` : `${ptBelow1000(c)} ${many}`);
    }
  }
  if (g[0] || !parts.length) parts.push(ptBelow1000(g[0]));
  let s = parts.join(" e ");
  for (const w of PT_COMMA_AFTER) {
    if (new RegExp(`^.*${w} e [\\p{L}\\p{N}_]*entos? (?=.*e)`, "u").test(s)) s = s.replace(`${w} e`, `${w},`);
  }
  return s;
}

const PT_ORD_ONES = words("_ primeiro segundo terceiro quarto quinto sexto sétimo oitavo nono");
const PT_ORD_TENS = words("_ décimo vigésimo trigésimo quadragésimo quinquagésimo sexagésimo septuagésimo octogésimo nonagésimo");
const PT_ORD_HUNDREDS = words("_ centésimo ducentésimo tricentésimo quadrigentésimo quingentésimo seiscentésimo "
  + "septigentésimo octigentésimo nongentésimo");
const PT_ORD_SCALES = words("_ milésimo milionésimo bilionésimo trilionésimo quadrilionésimo");

function ptOrdBelow1000(n) {
  const h = Math.floor(n / 100);
  const t = Math.floor((n % 100) / 10);
  const u = n % 10;
  return [h ? PT_ORD_HUNDREDS[h] : "", t ? PT_ORD_TENS[t] : "", u ? PT_ORD_ONES[u] : ""].filter(Boolean).join(" ");
}

function ptOrdinal(n) {
  if (n >= 10n ** 18n) throw new RangeError("18");
  const g = groups(n);
  const parts = [];
  for (let k = g.length - 1; k >= 0; k--) {
    const c = g[k];
    if (!c) continue;
    if (k === 0) parts.push(ptOrdBelow1000(c));
    else if (c === 1 && k === g.length - 1) parts.push(PT_ORD_SCALES[k]);
    else parts.push(`${ptOrdBelow1000(c)} ${PT_ORD_SCALES[k]}`);
  }
  return parts.join(" ");
}

// =========================================================================== Italian

const IT_ONES = words("zero uno due tre quattro cinque sei sette otto nove dieci undici dodici tredici "
  + "quattordici quindici sedici diciassette diciotto diciannove");
const IT_TENS = words("_ _ venti trenta quaranta cinquanta sessanta settanta ottanta novanta");
const IT_SCALES = words("milione miliardo bilione biliardo trilione triliardo quadrilione quadriliardo "
  + "quintilione quintiliardo").map((w) => [w, `${w.slice(0, -1)}i`]);

/** The accent of a final -tre (ventitré) is switched at every step that joins a number to the words before it. */
function itFlipTre(s) {
  return s.split(" ").map((w) => {
    if (w.endsWith("tré")) return `${w.slice(0, -1)}e`;
    if (w.endsWith("tre") && w !== "tre") return `${w.slice(0, -1)}é`;
    return w;
  }).join(" ");
}

function itBelowMillion(n) {
  if (n < 20) return IT_ONES[n];
  if (n < 100) {
    const t = Math.floor(n / 10);
    const u = n % 10;
    let tens = IT_TENS[t];
    if (u === 1 || u === 8) tens = tens.slice(0, -1);
    return itFlipTre(tens + (u ? IT_ONES[u] : ""));
  }
  if (n < 1000) {
    const h = Math.floor(n / 100);
    const r = n % 100;
    const s = (h === 1 ? "" : IT_ONES[h]) + "cento" + (r ? itBelowMillion(r) : "");
    return itFlipTre(s.replace(/[aeiou](?=ott)/gu, ""));
  }
  const k = Math.floor(n / 1000);
  const r = n % 1000;
  const s = k === 1 ? "mille" : `${itBelowMillion(k).replaceAll("tré", "tre")}mila`;
  return itFlipTre(s + (r ? itBelowMillion(r) : ""));
}

/** [words, single part]. Parts are joined with ', ', the last one with ' e '. */
function itBig(n) {
  if (n < 10n ** 6n) return [itBelowMillion(Number(n)), true];
  const k = Math.floor((String(n).length - 1) / 3);
  const unit = 1000n ** BigInt(k);
  const c = n / unit;
  const r = n % unit;
  const [one, many] = IT_SCALES[k - 2];
  const s = c === 1n ? `un ${one}` : `${itFlipTre(itBelowMillion(Number(c)))} ${many}`;
  if (!r) return [s, true];
  const [rest, single] = itBig(r);
  return [s + (single ? " e " : ", ") + itFlipTre(rest), false];
}

function itCardinal(n) {
  limit(n, LIMIT_36);
  return itBig(n)[0];
}

const IT_ORD = words("zero primo secondo terzo quarto quinto sesto settimo ottavo nono decimo");

function itOrdinal(n) {
  if (n <= 10n) return IT_ORD[Number(n)];
  const s = itCardinal(n);
  if (s.endsWith("tre") || s.endsWith("tré")) return `${s.slice(0, -1)}eesimo`;
  if (s.endsWith("sei")) return `${s}esimo`;
  if (s.endsWith("mila")) return `${s.slice(0, -4)}millesimo`;
  return `${s.slice(0, -1)}esimo`;
}

// =========================================================================== Russian

const RU_ONES = words("ноль один два три четыре пять шесть семь восемь девять десять одиннадцать двенадцать "
  + "тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать");
const RU_TENS = words("_ _ двадцать тридцать сорок пятьдесят шестьдесят семьдесят восемьдесят девяносто");
const RU_HUNDREDS = words("_ сто двести триста четыреста пятьсот шестьсот семьсот восемьсот девятьсот");
const RU_SCALES = [["тысяча", "тысячи", "тысяч"], ...words("миллион миллиард триллион квадриллион квинтиллион секстиллион "
  + "септиллион октиллион нониллион").map((w) => [w, `${w}а`, `${w}ов`])];

function ruForm(n) {
  if (n % 100 >= 11 && n % 100 <= 14) return 2;
  return n % 10 === 1 ? 0 : n % 10 >= 2 && n % 10 <= 4 ? 1 : 2;
}

function ruBelow1000(n, fem) {
  const h = Math.floor(n / 100);
  let r = n % 100;
  const out = h ? [RU_HUNDREDS[h]] : [];
  if (r >= 20) {
    out.push(RU_TENS[Math.floor(r / 10)]);
    r %= 10;
  }
  if (r || !out.length) {
    let w = RU_ONES[r];
    if (fem && (r === 1 || r === 2)) w = r === 1 ? "одна" : "две";
    out.push(w);
  }
  return out;
}

function ruLimit(n) {
  if (n >= 10n ** 33n) throw new RangeError("11");
}

function ruCardinal(n) {
  ruLimit(n);
  if (n === 0n) return "ноль";
  const g = groups(n);
  let out = [];
  for (let k = g.length - 1; k >= 0; k--) {
    const c = g[k];
    if (c) {
      out = out.concat(ruBelow1000(c, k === 1));
      if (k) out.push(RU_SCALES[k - 1][ruForm(c)]);
    }
  }
  return out.join(" ");
}

const RU_ORD_ONES = words("нулевой первый второй третий четвёртый пятый шестой седьмой восьмой девятый");
const RU_ORD_TEENS = words("десятый одиннадцатый двенадцатый тринадцатый четырнадцатый пятнадцатый шестнадцатый "
  + "семнадцатый восемнадцатый девятнадцатый");
const RU_ORD_TENS = words("_ _ двадцатый тридцатый сороковой пятидесятый шестидесятый семидесятый восьмидесятый девяностый");
const RU_ORD_HUNDREDS = words("_ сотый двухсотый трёхсотый четырёхсотый пятисотый шестисотый семисотый восьмисотый девятисотый");
const RU_GEN_ONES = words("_ одно двух трёх четырёх пяти шести семи восьми девяти");
const RU_GEN_TEENS = words("десяти одиннадцати двенадцати тринадцати четырнадцати пятнадцати шестнадцати "
  + "семнадцати восемнадцати девятнадцати");
const RU_GEN_TENS = words("_ _ двадцати тридцати сорока пятидесяти шестидесяти семидесяти восьмидесяти девяносто");
const RU_GEN_HUNDREDS = words("_ сто двухсот трёхсот четырёхсот пятисот шестисот семисот восьмисот девятисот");

const RU_ORD_OF_WORD = new Map([
  ...RU_ONES.slice(10).map((w, i) => [w, RU_ORD_TEENS[i]]),
  ...RU_TENS.slice(2).map((w, i) => [w, RU_ORD_TENS[i + 2]]),
  ...RU_HUNDREDS.slice(1).map((w, i) => [w, RU_ORD_HUNDREDS[i + 1]]),
]);

function ruOrdBelow1000(n) {
  const h = Math.floor(n / 100);
  const r = n % 100;
  if (!r) return RU_ORD_HUNDREDS[h];
  const out = h ? [RU_HUNDREDS[h]] : [];
  if (r < 10) out.push(RU_ORD_ONES[r]);
  else if (r < 20) out.push(RU_ORD_TEENS[r - 10]);
  else if (r % 10 === 0) out.push(RU_ORD_TENS[r / 10]);
  else out.push(RU_TENS[Math.floor(r / 10)], RU_ORD_ONES[r % 10]);
  return out.join(" ");
}

function ruGenitive(n) {
  if (n === 1) return "";
  const h = Math.floor(n / 100);
  const r = n % 100;
  const s = h ? RU_GEN_HUNDREDS[h] : "";
  if (r >= 10 && r < 20) return s + RU_GEN_TEENS[r - 10];
  const t = Math.floor(r / 10);
  const u = r % 10;
  return s + (t ? RU_GEN_TENS[t] : "") + (u ? RU_GEN_ONES[u] : "");
}

function ruOrdinal(n) {
  ruLimit(n);
  if (n === 0n) return RU_ORD_ONES[0];
  const g = groups(n);
  const j = g.findIndex((c) => c);
  let out = [];
  for (let k = g.length - 1; k > j; k--) {
    const c = g[k];
    if (c) {
      if (c === 1) {
        out.push(RU_SCALES[k - 1][0]);
      } else {
        const ws = ruBelow1000(c, k === 1);
        ws[ws.length - 1] = RU_ORD_OF_WORD.get(ws[ws.length - 1]) ?? ws[ws.length - 1];
        out = out.concat(ws);
        out.push(RU_SCALES[k - 1][ruForm(c)]);
      }
    }
  }
  if (j === 0) {
    out.push(ruOrdBelow1000(g[0]));
  } else {
    let stem = RU_SCALES[j - 1][0];
    stem = stem.endsWith("а") ? `${stem.slice(0, -1)}н` : `${stem}н`;
    out.push(`${ruGenitive(g[j])}${stem}ый`);
  }
  return out.join(" ");
}

const ruFem = (ws) => ws.split(" ").map((w) => (w === "один" ? "одна" : w === "два" ? "две" : w)).join(" ");

const RU_FRAC_LOW = { 1: "десят", 2: "сот" };
const RU_FRAC_PREFIX = ["", "десяти", "сто"];

/** Python repr(float): exponent notation below 1e-4 and from 1e16 (which the reading rejects). */
function pyRepr(value) {
  if (value !== 0 && (value < 1e-4 || value >= 1e16)) throw new RangeError(`float repr uses an exponent: ${value}`);
  const s = String(value);
  return s.includes(".") ? s : `${s}.0`;
}

function ruFloat(value) {
  const s = pyRepr(value);
  const cut = s.indexOf(".");
  const [ip, fp] = [s.slice(0, cut), s.slice(cut + 1)];
  const i = BigInt(ip);
  const f = BigInt(fp);
  ruLimit(i);
  ruLimit(f);
  const whole = `${ruFem(ruCardinal(i))} ${ruFormBig(i) === 0 ? "целая" : "целых"}`;
  const d = fp.length;
  let stem;
  if (RU_FRAC_LOW[d]) {
    stem = RU_FRAC_LOW[d];
  } else {
    const q = Math.floor(d / 3);
    const r = d % 3;
    const scale = RU_SCALES[q - 1][0];
    stem = RU_FRAC_PREFIX[r] + (scale.endsWith("а") ? `${scale.slice(0, -1)}н` : `${scale}н`);
  }
  const frac = `${ruFem(ruCardinal(f))} ${stem}${ruFormBig(f) === 0 ? "ая" : "ых"}`;
  return `${whole} ${frac}`;
}

/** ru_form of a BigInt (only n % 100 and n % 10 matter). */
function ruFormBig(n) {
  return ruForm(Number(n % 100n));
}

// =========================================================================== entry point

const FUNCS = {
  "de/cardinal": deCardinal, "de/ordinal": deOrdinal,
  "fr/cardinal": frCardinal, "fr/ordinal": frOrdinal,
  "es/cardinal": esCardinal, "es/ordinal": esOrdinal,
  "pt_BR/cardinal": ptCardinal, "pt_BR/ordinal": ptOrdinal,
  "it/cardinal": itCardinal, "it/ordinal": itOrdinal,
  "ru/cardinal": ruCardinal, "ru/ordinal": ruOrdinal,
};

/** `value` (BigInt; a Number >= 0 for a Russian decimal) spelled out in `lang` as a cardinal, ordinal or (en) year. */
export function num2words(value, lang, to = "cardinal") {
  if (lang === "en") return english(value, to);
  const f = FUNCS[`${lang}/${to}`];
  if (f === undefined) throw new Error(`no ${to} numbers for language ${lang}`);
  if (lang === "ru" && to === "cardinal" && typeof value === "number") {
    if (!Number.isFinite(value) || value < 0) throw new RangeError(`unsupported value: ${value}`);
    return ruFloat(value);
  }
  return f(BigInt(value));
}
