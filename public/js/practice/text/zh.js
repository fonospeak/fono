// Mandarin: characters -> words -> pinyin -> tones -> sounds. A port of pronunciada 1.4.1
// pronunciada/text/zh.py, reading/zh.py and the assembly of _cjk_common.py (checked by tools/port_check.py).
// Words come from jieba and Simplified characters from OpenCC, as there. One difference: the pinyin comes from
// pinyin-pro; pypinyin reads a word it does not know character by character (音乐会 yīn lè huì).
// Text with no characters is read as pinyin.

import { NEUTRAL_LAST, NEUTRAL_PATTERNS, PAIR_FREQUENCIES, TAIWAN_TONES } from "./zh-data.js";
import { loadWords, pinyinReader, segment, simplified } from "../../script/hanzi.js";
import { TextError } from "./target.js";
import { isValid } from "./zipa.js";

// ------------------------------------------------------------------ characters

const nfkc = (ch) => ch.normalize("NFKC");
const isDigit = (ch) => ch !== undefined && /^[0-9]$/u.test(nfkc(ch));
const isLatin = (ch) => ch !== undefined && /^\p{Script=Latin}$/u.test(nfkc(ch));
const isSpace = (ch) => /\s/u.test(ch);

function isHan(ch) {
  if (ch === undefined) return false;
  const o = ch.codePointAt(0);
  return (o >= 0x4e00 && o <= 0x9fff) || (o >= 0x3400 && o <= 0x4dbf) || (o >= 0x20000 && o <= 0x2fa1f) || (o >= 0xf900 && o <= 0xfaff) || ch === "〇";
}

// ------------------------------------------------------------------ numbers

const MAX_DIGITS = 4300; // Python reads no longer integer
const DIGITS = [..."零一二三四五六七八九"];
const MEASURES = new Set("个只件位名本条张次天岁种家口人辆台把双对项场倍份座艘架头匹间所棵枝支颗粒块片层趟遍回声句首部群批组周");
const TRADITIONAL = { 万: "萬", 亿: "億", 点: "點", 两: "兩" }; // of the characters a number is read with

function integerReading(n) {
  if (n === 0n) return "零";
  for (const [unit, name] of [[10n ** 12n, "万亿"], [10n ** 8n, "亿"], [10n ** 4n, "万"]]) {
    if (n < unit) continue;
    const low = n % unit;
    return integerReading(n / unit) + name + (low ? (low < unit / 10n ? "零" : "") + integerReading(low) : "");
  }
  let out = "";
  let zero = false;
  for (const [unit, name] of [[1000n, "千"], [100n, "百"], [10n, "十"], [1n, ""]]) {
    const digit = n / unit;
    n %= unit;
    if (digit) {
      out += (zero && out ? "零" : "") + DIGITS[digit] + name;
      zero = false;
    } else if (out) zero = true;
  }
  return out;
}

const digitByDigit = (text) => [...text].filter((c) => c >= "0" && c <= "9").map((c) => DIGITS[c]).join("");

/** The reading (Simplified) of a number like 2019, 3.5, 7,000 or 45%, by the characters around it. */
function numberReading(token, next, before) {
  const percent = token.endsWith("%");
  const number = token.replace(/%+$/u, "").replaceAll(",", "");
  let out;
  if (number.includes(".")) {
    const at = number.indexOf(".");
    if (at > MAX_DIGITS) throw new TextError("number is too long");
    out = `${integerReading(BigInt(number.slice(0, at) || "0"))}点${digitByDigit(number.slice(at + 1))}`;
  } else if ((number.length === 4 && next === "年") || number.length > 12 || (number.length > 1 && number[0] === "0")) {
    out = digitByDigit(number); // years, codes, phone numbers
  } else {
    const n = Number(number);
    out = integerReading(BigInt(number));
    if (n >= 10 && n < 20) out = out.replace(/^一十/u, "十");
    if (n === 2 && before !== "第" && (MEASURES.has(next) || next === "年")) out = "两";
    out = out.replace(/^二(?=[千万亿])/u, "两");
  }
  return (percent ? "百分之" : "") + out;
}

// ------------------------------------------------------------------ tone rules
// A syllable: { ch, w (its word), ci (its place there), wl (syllables of the word), word, base, lex (dictionary
// tone), tone (tone said, 5 = neutral), alts (other accepted tones), shown, neutral, fixed, erhua }.

const FULL_ZI = new Set("原电分质中离光粒量因孔老庄孟荀墨韩君男女天太王弟学游才赤甲臣公仙骄棋种瓜莲"); // X子 with a full third tone
const PARTICLES = new Set("的地得了着过吗呢吧啊呀嘛啦哦么们哇哪喽呗咯");
const REDUPLICATED = new Set(["想想", "走走", "等等", "写写", "洗洗", "讲讲", "找找", "比比", "哪里", "小姐", "打扫"]);
const TAIWAN = new Map(TAIWAN_TONES.split(" ").map((entry) => [entry.slice(0, -1), Number(entry.at(-1))]));
const FREQUENCY = new Map(PAIR_FREQUENCIES.split(" ").map((entry) => {
  const [first, second] = entry;
  return [first + second, Number(entry.slice((first + second).length))];
}));
/** Word -> the tone of each syllable, null when only the last one is known to be neutral. */
const NEUTRAL = new Map([
  ...NEUTRAL_LAST.split(" ").map((word) => [word, null]),
  ...NEUTRAL_PATTERNS.split(" ").map((entry) => [entry.replace(/\d+$/u, ""), [.../\d+$/u.exec(entry)[0]].map(Number)]),
]);

/** Which syllables are said neutral, and the tones of the words with a pattern of their own. */
function neutralTones(syllables) {
  const n = syllables.length;
  syllables.forEach((s, i) => {
    const { word, ci, wl, ch } = s;
    const chars = [...word];
    const before = syllables[i - 1];
    const after = syllables[i + 1];
    const between = wl === 1 && i > 0 && i < n - 1 && before.ch === after.ch; // 是不是, 看一看 as separate words
    let neutral = false;
    if (NEUTRAL.has(word)) {
      const pattern = NEUTRAL.get(word);
      if (!pattern) neutral = ci === wl - 1;
      else {
        const tone = pattern[ci] ?? s.lex;
        if (tone === 5) neutral = true;
        else {
          if (ch !== "一" && ch !== "不") s.tone = tone;
          s.fixed = true;
        }
      }
    } else if (s.tone === 5) {
      neutral = true;
      if (ch === "子" && wl >= 2 && ci === wl - 1 && FULL_ZI.has(chars[ci - 1])) {
        neutral = false;
        s.tone = s.lex = 3;
      }
    } else if (ch === "们" || (ch === "子" && ci === wl - 1 && wl >= 2 && !FULL_ZI.has(chars[ci - 1]) && s.base === "zi")) neutral = true;
    else if (ch === "得" && s.base === "de" && ci > 0 && ci < wl - 1) neutral = true; // 看得见
    else if (ch === "不" && wl === 3 && ci === 1) neutral = true; // 看不见, 好不好
    else if (ch === "一" && wl === 3 && ci === 1 && chars[0] === chars[2]) neutral = true; // 看一看
    else if (ch === "地" && wl === 1 && i > 0 && i < n - 1 && before.w === s.w - 1 && before.wl >= 2 && after.w === s.w + 1) {
      s.base = "de"; // 有效地寻找
      neutral = true;
    } else if (ch === "过" && ci === 0 && wl === 1 && before?.w === s.w - 1) s.alts.push(5); // the particle or the verb
    if (between && (ch === "不" || ch === "一")) neutral = true;
    if (neutral) {
      s.tone = 5;
      s.neutral = true;
    }
  });
}

const within = (set, ch) => Boolean(ch) && set.includes(ch);

/** 一 and 不 by the tone after them. */
function yiBuSandhi(syllables) {
  syllables.forEach((s, i) => {
    if ((s.ch !== "一" && s.ch !== "不") || s.neutral || s.fixed) return;
    const next = syllables[i + 1];
    const tone = next && (next.tone === 5 ? next.lex : next.tone);
    if (s.ch === "不") {
      if (tone === 4) s.tone = 2;
      return;
    }
    const before = syllables[i - 1]?.ch;
    if (!next || (s.ci === s.wl - 1 && s.wl > 1)) return; // 统一, 之一, the end of a phrase
    if (within("百千万亿", next.ch)) {
      if (within("十零一二三四五六七八九〇", before)) return; // 二十一万
    } else if (within("第零一二三四五六七八九十百千万亿两〇", before)) return; // 第一, 十一
    else if (within("零一二三四五六七八九十〇", next.ch)) return; // 一九九五
    const said = tone === 4 ? 2 : 4;
    if (within("月号", next.ch)) s.alts.push(said);
    else s.tone = said;
  });
}

/** Third tones in a row: the words decide the grouping; splits(three syllables) is true for A + BC (小老虎). */
function thirdToneSandhi(syllables, splits) {
  const third = (s) => s?.tone === 3 && !s.fixed;
  for (let i = 0; i < syllables.length; i++) {
    if (!third(syllables[i])) continue;
    let end = i;
    while (third(syllables[end])) end++;
    if (end - i >= 2) sayChain(syllables.slice(i, end), splits);
    i = end;
  }
}

function sayChain(chain, splits) {
  const words = [];
  for (const s of chain) {
    if (words.at(-1)?.[0].w === s.w) words.at(-1).push(s);
    else words.push([s]);
  }
  words.forEach((word, k) => {
    const m = word.length;
    let tones = word.map((_, q) => (q < m - 1 ? 2 : 3));
    let alts = word.map((_, q) => (m > 3 && q % 2 === 1 && q < m - 1 ? [3] : []));
    if (m === 3 && splits(word)) {
      tones = [3, 2, 3];
      alts = [[2], [], []];
    }
    if (k < words.length - 1) {
      tones[m - 1] = 2;
      alts[m - 1].push(3);
    }
    word.forEach((s, q) => {
      s.tone = tones[q];
      s.alts.push(...alts[q]);
    });
  });
}

/** The tones also accepted: before a neutral third tone (姐姐), a neutral syllable in full, Taiwan's tones. */
function otherTones(syllables) {
  syllables.forEach((s, i) => {
    const next = syllables[i + 1];
    if (s.tone !== 3 || next?.tone !== 5 || next.lex !== 3 || next.w !== s.w) return;
    if (REDUPLICATED.has(s.word)) {
      s.tone = 2;
      s.alts.push(3);
    } else s.alts.push(2);
  });
  for (const s of syllables) {
    if (s.tone === 5 && !PARTICLES.has(s.ch) && s.lex !== 5) s.alts.push(s.lex);
    const taiwan = TAIWAN.get(`${s.ch}${s.base}${s.lex}`);
    if (taiwan !== undefined && s.tone === s.lex) s.alts.push(taiwan);
  }
}

// ------------------------------------------------------------------ pinyin -> sounds, as the speech model writes them

const INITIALS = {
  b: "p", p: "pʰ", m: "m", f: "f", d: "t", t: "tʰ", n: "n", l: "l", g: "k", k: "kʰ", h: "x", j: "tɕ", q: "tɕʰ", x: "ɕ",
  zh: "ʈʂ", ch: "ʈʂʰ", sh: "ʂ", r: "ʐ", z: "ts", c: "tsʰ", s: "s",
};
// final -> [glide, nucleus, coda]; -i is the vowel of zi ci si, -ir the one of zhi chi shi ri
const FINALS = {
  a: ["", "a", ""], o: ["", "ɔ", ""], e: ["", "ɤ", ""], ê: ["", "ɛ", ""],
  ai: ["", "aɪ", ""], ei: ["", "eɪ", ""], ao: ["", "ɑʊ", ""], ou: ["", "oʊ", ""],
  an: ["", "a", "n"], en: ["", "ə", "n"], ang: ["", "ɑ", "ŋ"], eng: ["", "ɤ", "ŋ"], ong: ["", "ʊ", "ŋ"], er: ["", "ɑɻ", ""],
  i: ["", "i", ""], ia: ["j", "a", ""], ie: ["j", "ɛ", ""], iao: ["j", "ɑʊ", ""], iou: ["j", "oʊ", ""], ian: ["j", "ɛ", "n"],
  in: ["", "i", "n"], iang: ["j", "ɑ", "ŋ"], ing: ["", "i", "ŋ"], iong: ["j", "ʊ", "ŋ"], io: ["j", "ɔ", ""],
  u: ["", "u", ""], ua: ["w", "a", ""], uo: ["w", "ɔ", ""], uai: ["w", "aɪ", ""], uei: ["w", "eɪ", ""], uan: ["w", "a", "n"],
  uen: ["w", "ə", "n"], uang: ["w", "ɑ", "ŋ"], ueng: ["w", "ə", "ŋ"],
  ü: ["", "y", ""], üe: ["ɥ", "œ", ""], üan: ["ɥ", "œ", "n"], ün: ["", "y", "n"],
  "-i": ["", "ɯ", ""], "-ir": ["", "ɨ", ""],
  m: ["", "m", ""], n: ["", "n", ""], ng: ["", "ŋ", ""], hm: ["", "m", ""], hng: ["", "ŋ", ""],
};
const NO_INITIAL = {
  yi: "i", ya: "ia", ye: "ie", yao: "iao", you: "iou", yan: "ian", yin: "in", yang: "iang", ying: "ing", yong: "iong", yo: "io",
  yu: "ü", yue: "üe", yuan: "üan", yun: "ün",
  wu: "u", wa: "ua", wo: "uo", wai: "uai", wei: "uei", wan: "uan", wen: "uen", wang: "uang", weng: "ueng",
  m: "m", n: "n", ng: "ng", hm: "hm", hng: "hng", e: "e", ê: "ê", eh: "ê",
};

/** "zhong" -> ["zh", "ong"], "yu" -> ["", "ü"]; null when it is no syllable. */
function initialAndFinal(syllable) {
  const base = syllable.replaceAll("v", "ü").replaceAll("u:", "ü");
  if (Object.hasOwn(NO_INITIAL, base)) return ["", NO_INITIAL[base]];
  let [, initial, final] = /^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw]?)(.*)$/su.exec(base);
  if (initial === "y" || initial === "w") return null;
  const palatal = "jqx".includes(initial) && initial !== "";
  if (palatal && final.startsWith("u")) final = `ü${final.slice(1)}`;
  if (initial) final = { iu: "iou", ui: "uei", un: "uen" }[final] ?? final;
  if (final === "i" && ["z", "c", "s"].includes(initial)) final = "-i";
  else if (final === "i" && ["zh", "ch", "sh", "r"].includes(initial)) final = "-ir";
  if (["b", "p", "m", "f"].includes(initial) && final === "o") final = "uo";
  return Object.hasOwn(FINALS, final) ? [initial, final] : null;
}

class Phone {
  constructor(ipa, nucleus = false) {
    this.ipa = ipa;
    this.nucleus = nucleus;
    this.alts = [];
  }

  /** Another accepted sound with its log-prior; the better prior when it is there already. */
  alt(ipa, prior) {
    if (ipa === this.ipa) return;
    const known = this.alts.find(([a]) => a === ipa);
    if (!known) this.alts.push([ipa, prior]);
    else if (prior > known[1]) known[1] = prior;
  }
}

function soundsOf([initial, final], tone) {
  let [glide, nucleus, coda] = FINALS[final];
  const out = [];
  if (initial) {
    const p = new Phone(INITIALS[initial]);
    if (initial === "r") p.alt("ɻ", -0.7);
    if (initial === "h") p.alt("h", -1);
    out.push(p);
  }
  if (!initial && (final === "iou" || final === "iong")) glide = "y";
  if (glide) {
    const g = new Phone(glide);
    if (glide === "y") g.alt("j", -0.5);
    else if (glide === "j" && ["j", "q", "x"].includes(initial)) g.alt("", -1);
    out.push(g);
  }
  if (final === "eng" && ["sh", "r", "h"].includes(initial)) nucleus = "ə";
  const n = new Phone(nucleus, true);
  if (final === "eng") n.alt(nucleus === "ə" ? "ɤ" : "ə", -0.3);
  if (final === "-i" || final === "-ir") {
    n.alt("", -1.5); // swallowed in fast speech
    n.alt(final === "-i" ? "ɨ" : "ɯ", -0.5);
  }
  if (tone === 5 && ["ɤ", "a", "ɔ", "oʊ", "ə", "ɛ"].includes(nucleus)) n.alt("ə", -0.7);
  out.push(n);
  if (final === "er") {
    n.alt("ɑ", -1);
    n.alt("ə˞", -1);
  }
  if (coda) {
    const c = new Phone(coda);
    c.alt("", -2); // only a nasal vowel
    if (final === "in") c.alt("ŋ", -1);
    out.push(c);
  }
  return out;
}

/** A final n before the next syllable: 面包 with m, 很高 with ŋ. */
function assimilate(phones, next) {
  const last = phones.at(-1);
  if (last.nucleus || last.ipa !== "n") return;
  if ("pm".includes(next[0].ipa[0])) last.alt("m", -1);
  else if ("kx".includes(next[0].ipa[0])) last.alt("ŋ", -1);
}

const ER_SYLLABLE = new Set(["女儿", "婴儿", "儿女", "幼儿", "孤儿", "健儿", "宠儿", "胎儿", "少儿", "男儿", "患儿", "育儿", "孙儿",
  "混血儿", "新生儿", "儿", "托儿", "产儿", "病儿", "犬儿", "侄儿"]);

/** The words of a phrase: { text, span, syllables: [{ text, tone, tone_lexical, tone_alts, phones }] }. */
function wordsOf(syllables, spans) {
  const words = new Map();
  let previous = null;
  for (const s of syllables) {
    if (!words.has(s.w)) words.set(s.w, { ...spans[s.w], syllables: [] });
    const suffix = s.erhua || (s.ch === "儿" && s.ci === s.wl - 1 && s.wl >= 2 && !ER_SYLLABLE.has(s.word));
    if (suffix && s.base === "er" && previous?.w === s.w) {
      previous.said.text += s.shown;
      const last = previous.said.phones.at(-1);
      if (!last.nucleus && last.ipa === "n") last.alt("", -0.3);
      const r = new Phone("ɻ");
      r.alt("ɑɻ", -0.7);
      r.alt("ə˞", -1);
      previous.said.phones.push(r);
      continue;
    }
    const parts = initialAndFinal(s.base);
    if (!parts) continue;
    const phones = soundsOf(parts, s.tone);
    const said = {
      text: s.shown, stress: null, tone: s.tone, tone_lexical: s.lex,
      tone_alts: [...new Set(s.alts)].filter((t) => t !== s.tone).sort(), phones,
    };
    words.get(s.w).syllables.push(said);
    if (previous) assimilate(previous.said.phones, phones);
    previous = { w: s.w, said };
  }
  return [...words.values()].filter((word) => word.syllables.length);
}

function assemble(text, words, warnings) {
  const ref = { lang: "zh", text, warnings: [...new Set(warnings)], words: [], syllables: [], phones: [] };
  for (const word of words) {
    const s0 = ref.syllables.length;
    const p0 = ref.phones.length;
    for (const { phones, ...syllable } of word.syllables) {
      const from = ref.phones.length;
      ref.phones.push(...phones.map((p) => ({ ...p, alts: p.alts.filter(([a]) => !a || isValid(a)) })));
      ref.syllables.push({ ...syllable, phones: [from, ref.phones.length] });
    }
    ref.words.push({ text: word.text, span: word.span, syllables: [s0, ref.syllables.length], phones: [p0, ref.phones.length] });
  }
  return ref;
}

// ------------------------------------------------------------------ typed pinyin

const MARKS = { "\u0304": 1, "\u0301": 2, "\u030c": 3, "\u0300": 4 };
const isSyllable = (letters) => initialAndFinal(letters) !== null;
const hasErhua = (letters) => letters !== "er" && letters.endsWith("r") && isSyllable(letters.slice(0, -1));

/** Letters without tones cut in syllables, the longest first; null when they cannot be. */
function cutLetters(letters) {
  const known = new Map([[letters.length, []]]);
  const from = (i) => {
    if (!known.has(i)) {
      let found = null;
      for (let j = Math.min(letters.length, i + 7); j > i && !found; j--) {
        const first = letters.slice(i, j);
        const rest = isSyllable(first) || hasErhua(first) ? from(j) : null;
        if (rest) found = [first, ...rest];
      }
      known.set(i, found);
    }
    return known.get(i);
  };
  return from(0);
}

/** "zhi1·dao4" -> [{ base, tone, mark, erhua }]; mark "·": said neutral, "=": the tone is not changed. */
function pinyinSyllables(word) {
  const out = [];
  const push = (letters, tone, mark) => {
    if (!isSyllable(letters) && !hasErhua(letters)) throw new TextError(`not a pinyin syllable: ${letters}`);
    const erhua = !isSyllable(letters);
    out.push({ base: erhua ? letters.slice(0, -1) : letters, tone, mark, erhua });
  };
  const plain = word.toLowerCase().normalize("NFD").replaceAll("u\u0308", "ü").replaceAll("u:", "ü").replaceAll("v", "ü");
  for (const [, dot, chunk, digit] of plain.matchAll(/([·•=]?)([^·•='’\-\d]*)(\d?)/gu)) {
    if (!chunk && !digit) continue;
    const mark = dot === "•" ? "·" : dot;
    let letters = "";
    const tones = new Map();
    for (const c of chunk) {
      if (MARKS[c]) tones.set(letters.length - 1, MARKS[c]);
      else if (!/\p{M}/u.test(c)) letters += c;
    }
    if (letters === "r" && !digit && out.length) { // na3r
      out.at(-1).erhua = true;
      continue;
    }
    const whole = digit && (isSyllable(letters) || hasErhua(letters));
    const cut = whole ? [letters] : cutLetters(letters);
    if (!cut?.length) throw new TextError(`cannot read pinyin ${word}`);
    let at = 0;
    cut.forEach((syllable, k) => {
      const end = at + syllable.length;
      const marked = [...tones].find(([place]) => place >= at && place < end)?.[1] ?? 5;
      const last = k === cut.length - 1;
      push(syllable, digit ? (last ? Number(digit) || 5 : 5) : marked, (digit ? last : k === 0) ? mark : "");
      at = end;
    });
  }
  return out;
}

const PAUSE = /[,.;:!?，。；：！？、…—()（）「」“”"《》]/u;

/** Pinyin has no characters: a written bu4 or yi1 may be 不 or 一, so the tone they would take is accepted too. */
function perhapsYiBu(syllables) {
  const guess = syllables.map((s) => ({ ...s, ch: s.base === "bu" && s.lex === 4 ? "不" : s.base === "yi" && s.lex === 1 ? "一" : "", alts: [] }));
  yiBuSandhi(guess);
  guess.forEach((s, i) => { if (s.ch) syllables[i].alts.push(s.tone, ...s.alts); });
}

function pinyinReference(text) {
  const spans = [];
  const phrases = [];
  let pause = true;
  for (const { 0: token, index } of text.matchAll(/[^\s,.;:!?，。；：！？、…—()（）「」“”"《》]+|[,.;:!?，。；：！？、…—()（）「」“”"《》]/gu)) {
    if (PAUSE.test(token)) {
      pause = true;
      continue;
    }
    const read = pinyinSyllables(token);
    if (!read.length) continue;
    if (pause) phrases.push([]);
    pause = false;
    const w = spans.push({ text: token, span: [index, index + token.length] }) - 1;
    const wl = read.length + read.filter((s) => s.erhua).length;
    let ci = 0;
    for (const { base, tone, mark, erhua } of read) {
      const said = mark === "·" ? 5 : tone;
      const syllable = { ch: "", w, wl, word: "", alts: [] };
      phrases.at(-1).push({ ...syllable, ci: ci++, base, lex: tone, tone: said, shown: `${base}${tone}`, neutral: said === 5, fixed: mark === "=" });
      if (erhua) phrases.at(-1).push({ ...syllable, ci: ci++, base: "er", lex: 5, tone: 5, shown: "r", neutral: true, erhua: true });
    }
  }
  const words = phrases.flatMap((phrase) => {
    perhapsYiBu(phrase);
    thirdToneSandhi(phrase, () => false);
    otherTones(phrase);
    return wordsOf(phrase, spans);
  });
  return assemble(text, words, []);
}

// ------------------------------------------------------------------ characters

class Chinese {
  lang = "zh";

  constructor({ cut, simplify, reader }) {
    this.cut = cut;
    this.simplify = simplify;
    this.reader = reader;
  }

  reference(text) {
    if (/\p{Script=Latin}/u.test(text) && ![...text].some(isHan)) {
      try {
        return pinyinReference(text);
      } catch (error) {
        if (!(error instanceof TextError)) throw error; // not pinyin: every word is skipped below
      }
    }
    const warnings = [];
    const chars = [...text];
    const traditional = this.simplified(chars).join("") !== text;
    const words = this.scan(chars, warnings).flatMap((phrase) => this.phrase(phrase, text, traditional, warnings));
    return assemble(text, words, warnings);
  }

  simplified(chars) {
    return simplified(chars, this.simplify);
  }

  /** The phrases of a text (cut at punctuation and foreign words): pieces of { simple, chars: [{ span, shown }], number }. */
  scan(chars, warnings) {
    const offsets = [0]; // UTF-16, as the page slices the text by them
    for (const ch of chars) offsets.push(offsets.at(-1) + ch.length);
    const phrases = [[]];
    const pause = () => { if (phrases.at(-1).length) phrases.push([]); };
    const one = (ch) => (ch === undefined ? "" : this.simplified([ch])[0]);
    const addNumber = (token, next, before, from, to) => {
      phrases.at(-1).push({ number: true, simple: [...numberReading(token, next, before)], span: [offsets[from], offsets[to]] });
    };
    let i = 0;
    while (i < chars.length) {
      const ch = chars[i];
      let j = i + 1;
      if (isHan(ch)) {
        while (isHan(chars[j])) j++;
        const run = chars.slice(i, j);
        phrases.at(-1).push({ simple: this.simplified(run), chars: run.map((shown, k) => ({ shown, span: [offsets[i + k], offsets[i + k + 1]] })) });
      } else if (isDigit(ch)) {
        while (isDigit(chars[j]) || (j < chars.length && [".", ","].includes(nfkc(chars[j])) && isDigit(chars[j + 1]))) j++;
        if (j < chars.length && nfkc(chars[j]) === "%") j++;
        const token = nfkc(chars.slice(i, j).join(""));
        let after = j;
        while (after < chars.length && isSpace(chars[after])) after++;
        const next = one(chars[after]);
        const before = one(chars[i - 1]);
        if (token.includes(",") && !/^\d{1,3}(,\d{3})+(\.\d+)?%?$/u.test(token)) { // a list, not thousands
          let at = i;
          token.split(",").forEach((part, k) => {
            if (k) pause();
            addNumber(part, next, before, at, at + part.length);
            at += part.length + 1;
          });
        } else addNumber(token, next, before, i, j);
      } else if (isLatin(ch)) {
        while (isLatin(chars[j]) || chars[j] === "'" || chars[j] === "-") j++;
        warnings.push(`skipped non-Chinese text: ${chars.slice(i, j).join("")}`);
        pause();
      } else if (!isSpace(ch)) {
        if (/[\p{P}\p{S}]/u.test(ch)) pause();
        else if (!/[\p{Z}\p{C}]/u.test(ch)) warnings.push(`skipped unsupported character: ${ch}`);
      }
      i = j;
    }
    return phrases.filter((phrase) => phrase.length);
  }

  phrase(pieces, text, traditional, warnings) {
    const words = [];
    for (const { simple, chars, number, span } of pieces) {
      if (number) {
        words.push({ simple, chars: simple.map((ch) => ({ span, shown: traditional ? TRADITIONAL[ch] ?? ch : ch })) });
        continue;
      }
      let at = 0;
      for (const word of segment(simple.join(""), this.cut)) {
        const own = [...word];
        words.push({ simple: own, chars: chars.slice(at, at + own.length) });
        at += own.length;
      }
    }
    const readings = this.reader.read(words.map((word) => word.simple.join("")));
    const syllables = [];
    let k = 0;
    words.forEach(({ simple, chars }, w) => simple.forEach((ch, ci) => {
      const reading = readings[k++];
      if (!/\d$/u.test(reading ?? "")) {
        if (reading !== undefined && isHan(ch)) warnings.push(`no reading for character: ${chars[ci].shown}`);
        return;
      }
      const [base, lex] = ch === "一" ? ["yi", 1] : ch === "不" ? ["bu", 4] : [reading.slice(0, -1), Number(reading.at(-1))];
      syllables.push({ ch, w, ci, wl: simple.length, word: simple.join(""), base, lex, tone: lex, alts: [], shown: chars[ci].shown });
    }));
    for (const s of syllables) {
      if (s.lex !== 5) continue; // a neutral reading: the full tone is the one the character has alone
      const alone = this.reader.alone(s.ch);
      if (alone.slice(0, -1) === s.base && alone.at(-1) !== "5") s.lex = Number(alone.at(-1));
    }
    neutralTones(syllables);
    yiBuSandhi(syllables);
    const frequency = (a, b) => FREQUENCY.get(a.ch + b.ch) ?? 0;
    thirdToneSandhi(syllables, ([a, b, c]) => frequency(b, c) > frequency(a, b));
    otherTones(syllables);
    const spans = words.map(({ chars }) => {
      const span = [chars[0].span[0], chars.at(-1).span[1]];
      return { span, text: text.slice(...span) };
    });
    return wordsOf(syllables, spans);
  }
}

/** pinyin-pro with the site's own corrections, as the converter uses it. */
async function siteReader() {
  const [{ loadPinyin }, { applyChineseWords }] = await Promise.all([import("../../script/index.js"), import("../../script/custom-words.js")]);
  const lib = await loadPinyin();
  applyChineseWords(lib);
  return pinyinReader(lib);
}

/** The front-end. `wasm`: for loadWords in Node; `reader`: other readings (tools/port_check.mjs). */
export async function create({ wasm, reader } = {}) {
  const [{ cut, simplify }, readings] = await Promise.all([loadWords({ wasm }), reader ?? siteReader()]);
  return new Chinese({ cut, simplify, reader: readings });
}
