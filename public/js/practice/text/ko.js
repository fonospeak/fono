// Korean: Hangul -> jamo -> the standard pronunciation rules -> sounds. A port of pronunciada 1.4.1
// pronunciada/text/ko.py, hangul.py and the assembly of _cjk_common.py (checked by tools/port_check.py);
// the ㄴ-insertion inside a word (PRONUNCIADA_R20_KO_NINS, off by default there) is left out.
// No lexicon. Inside a word the rules are the expected sound; across words of a phrase they are alternatives.

import { TextError } from "./target.js";
import { isValid } from "./zipa.js";

const LEADS = [..."ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"];
const VOWELS = [..."ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ"];
const TAILS = ["", ..."ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ"];

/** [lead, vowel, tail] of a Hangul syllable, null for anything else. */
function decompose(ch) {
  const o = ch.codePointAt(0) - 0xac00;
  if (o < 0 || o >= 11172) return null;
  return [LEADS[Math.floor(o / 588)], VOWELS[Math.floor((o % 588) / 28)], TAILS[o % 28]];
}

// clusters: [stays in the coda, moves to the next onset before a vowel]
const CLUSTER = {
  ㄳ: ["ㄱ", "ㅅ"], ㄵ: ["ㄴ", "ㅈ"], ㄶ: ["ㄴ", "ㅎ"], ㄺ: ["ㄹ", "ㄱ"], ㄻ: ["ㄹ", "ㅁ"], ㄼ: ["ㄹ", "ㅂ"],
  ㄽ: ["ㄹ", "ㅅ"], ㄾ: ["ㄹ", "ㅌ"], ㄿ: ["ㄹ", "ㅍ"], ㅀ: ["ㄹ", "ㅎ"], ㅄ: ["ㅂ", "ㅅ"],
};
const NEUTRAL = {
  ㄱ: "ㄱ", ㄲ: "ㄱ", ㅋ: "ㄱ", ㄳ: "ㄱ", ㄺ: "ㄱ", ㄴ: "ㄴ", ㄵ: "ㄴ", ㄶ: "ㄴ", ㄷ: "ㄷ", ㅅ: "ㄷ", ㅆ: "ㄷ", ㅈ: "ㄷ",
  ㅊ: "ㄷ", ㅌ: "ㄷ", ㅎ: "ㄷ", ㄹ: "ㄹ", ㄼ: "ㄹ", ㄽ: "ㄹ", ㄾ: "ㄹ", ㅀ: "ㄹ", ㅁ: "ㅁ", ㄻ: "ㅁ", ㅂ: "ㅂ", ㅍ: "ㅂ",
  ㅄ: "ㅂ", ㄿ: "ㅂ", ㅇ: "ㅇ",
};
const FINAL = { ...NEUTRAL, ㄺ: "ㄱ", ㄼ: "ㄹ" };
const TENSE = { ㄱ: "ㄲ", ㄷ: "ㄸ", ㅂ: "ㅃ", ㅅ: "ㅆ", ㅈ: "ㅉ" };
const TENSED = new Set(Object.values(TENSE));
const ASPIRATE = { ㄱ: "ㅋ", ㄷ: "ㅌ", ㅂ: "ㅍ", ㅈ: "ㅊ" };
const NASAL = { ㄱ: "ㅇ", ㄷ: "ㄴ", ㅂ: "ㅁ" };

// ZIPA (the speech model) writes tense consonants as plain stops and ㄹ as r
const ONSET_IPA = {
  ㄱ: "k", ㄲ: "k", ㄴ: "n", ㄷ: "t", ㄸ: "t", ㄹ: "r", ㅁ: "m", ㅂ: "p", ㅃ: "p", ㅅ: "s", ㅆ: "s", ㅈ: "tʃ", ㅉ: "tʃ",
  ㅊ: "tʃʰ", ㅋ: "kʰ", ㅌ: "tʰ", ㅍ: "pʰ", ㅎ: "h",
};
const VOICED_ONSET = { ㄱ: "g", ㄷ: "d", ㅂ: "b", ㅈ: "dʒ" };
const MEDIAL_LAX = { ㄱ: "k", ㄷ: "t", ㅂ: "b", ㅈ: "tʃ" };
const CODA_IPA = { ㄱ: "k", ㄴ: "n", ㄷ: "t", ㄹ: "l", ㅁ: "m", ㅂ: "p", ㅇ: "ŋ" };
const VOWEL_IPA = {
  ㅏ: ["", "a"], ㅐ: ["", "e"], ㅑ: ["j", "a"], ㅒ: ["j", "e"], ㅓ: ["", "ɔ"], ㅔ: ["", "e"], ㅕ: ["j", "ɔ"], ㅖ: ["j", "e"],
  ㅗ: ["", "o"], ㅘ: ["w", "a"], ㅙ: ["w", "e"], ㅚ: ["w", "e"], ㅛ: ["j", "o"], ㅜ: ["", "u"], ㅝ: ["w", "ɔ"], ㅞ: ["w", "e"],
  ㅟ: ["w", "i"], ㅠ: ["j", "u"], ㅡ: ["", "ɯ"], ㅢ: ["", "ɯi"], ㅣ: ["", "i"],
};

// ------------------------------------------------------------------ numbers

const MAX_DIGITS = 4300; // Python reads no longer integer

const SINO = [..."영일이삼사오육칠팔구"];

function sinoInt(n) {
  if (n === 0n) return "영";
  let out = "";
  for (const [unit, name] of [[10n ** 12n, "조"], [10n ** 8n, "억"], [10n ** 4n, "만"]]) {
    if (n < unit) continue;
    const high = n / unit;
    n %= unit;
    out += (high === 1n && name === "만" ? "" : sinoInt(high)) + name;
  }
  for (const [unit, name] of [[1000n, "천"], [100n, "백"], [10n, "십"], [1n, ""]]) {
    const digit = n / unit;
    n %= unit;
    if (digit) out += (digit === 1n && name ? "" : SINO[digit]) + name;
  }
  return out;
}

// native numerals, said before native counters: 2병 = 두 병, 29살 = 스물아홉 살
const NATIVE_ONES = ["", "한", "두", "세", "네", "다섯", "여섯", "일곱", "여덟", "아홉"];
const NATIVE_TENS = ["", "열", "스물", "서른", "마흔", "쉰", "예순", "일흔", "여든", "아흔"];
const NATIVE_COUNTERS = ["살", "시간", "명", "마리", "병", "잔", "권", "곳", "통", "벌", "켤레", "그릇", "접시",
  "조각", "송이", "자루", "채", "척", "군데", "가지", "달", "사람", "개"];

const nativeInt = (n) => (n === 20 ? "스무" : NATIVE_TENS[Math.floor(n / 10)] + NATIVE_ONES[n % 10]);

/** The reading of `n` the counter after it calls for, null for the Sino-Korean default. */
function counterReading(n, after) {
  const a = after.trimStart();
  if (a.startsWith("월") && (n === 6 || n === 10)) return n === 6 ? "유" : "시";
  if (n < 1 || n > 99 || a.startsWith("개월") || a.startsWith("개국")) return null;
  if (a.startsWith("시") && !a.startsWith("시간")) return n <= 12 ? nativeInt(n) : null;
  if (a.startsWith("살")) return nativeInt(n);
  return n <= 19 && NATIVE_COUNTERS.some((c) => a.startsWith(c)) ? nativeInt(n) : null;
}

const digitByDigit = (digits, zero = SINO[0]) => [...digits].map((c) => (c === "0" ? zero : SINO[c])).join("");

/** The Hangul reading of a number token; `after` is the text that follows it. */
function numberReading(token, after) {
  const percent = token.endsWith("%");
  const number = token.replace(/%$/u, "").replaceAll(",", "");
  if (number.length > MAX_DIGITS) throw new TextError("number is too long");
  const padded = number.length > 1 && number[0] === "0";
  if (!percent && !padded && /^\d+$/u.test(number)) {
    const native = counterReading(Number(number), after);
    if (native !== null) return native;
  }
  let out;
  if (number.includes(".")) {
    const at = number.indexOf(".");
    out = `${sinoInt(BigInt(number.slice(0, at) || "0"))}점${digitByDigit(number.slice(at + 1).replaceAll(".", ""))}`;
  } else if (padded) out = digitByDigit(number, "공");
  else out = number.length <= 16 ? sinoInt(BigInt(number)) : digitByDigit(number);
  return out + (percent ? "퍼센트" : "");
}

// ------------------------------------------------------------------ scanning

const nfkc = (ch) => ch.normalize("NFKC");
const isDigit = (ch) => ch !== undefined && /^[0-9]$/u.test(nfkc(ch));
const isLatin = (ch) => ch !== undefined && /^\p{Script=Latin}$/u.test(nfkc(ch));

/** The phrases of a text (cut at punctuation and foreign words): words of { span, blocks: [{ text, jamo }] }. */
function scan(text, warnings) {
  const chars = [...text];
  const offsets = [0]; // UTF-16, as the page slices the text by them
  for (const ch of chars) offsets.push(offsets.at(-1) + ch.length);
  const phrases = [];
  let phrase = [];
  let blocks = [];
  let start = 0;
  const add = (at, ch) => {
    if (!blocks.length) start = at;
    blocks.push({ text: ch, jamo: decompose(ch) });
  };
  const endWord = (at) => {
    if (blocks.length) phrase.push({ span: [offsets[start], offsets[at]], blocks });
    blocks = [];
  };
  const endPhrase = (at) => {
    endWord(at);
    if (phrase.length) phrases.push(phrase);
    phrase = [];
  };
  let i = 0;
  while (i < chars.length) {
    const ch = chars[i];
    if (decompose(ch)) {
      add(i, ch);
      i++;
    } else if (isDigit(ch)) {
      let j = i;
      while (isDigit(chars[j]) || (j < chars.length && [".", ","].includes(nfkc(chars[j])) && isDigit(chars[j + 1]))) j++;
      if (j < chars.length && nfkc(chars[j]) === "%") j++;
      const token = nfkc(chars.slice(i, j).join(""));
      for (const c of numberReading(token, chars.slice(j, j + 8).join(""))) add(i, c);
      i = j;
    } else if (isLatin(ch)) {
      let j = i;
      while (isLatin(chars[j]) || chars[j] === "'" || chars[j] === "-") j++;
      warnings.push(`skipped non-Korean text: ${chars.slice(i, j).join("")}`);
      endPhrase(i);
      i = j;
    } else {
      if (/\s/u.test(ch)) endWord(i);
      else if (/[\p{P}\p{S}]/u.test(ch)) endPhrase(i);
      else if (/[\u3131-\u318e\u1100-\u11ff]/u.test(ch)) warnings.push(`skipped isolated jamo: ${ch}`);
      else if (!/[\p{Z}\p{C}]/u.test(ch)) {
        warnings.push(`skipped unsupported character: ${ch}`);
        endPhrase(i);
      }
      i++;
    }
  }
  endPhrase(chars.length);
  return phrases;
}

// ------------------------------------------------------------------ rules

/**
 * The boundary rules on a coda, the next onset (ㅇ: none) and the vowel after it: [coda, onset, kind of change].
 * `within`: inside a word (a coda moves over as it is), else across words (it is neutralised first).
 */
function pair(coda, onset, vowel, within) {
  let c = coda;
  if (c === "ㅎ" || c === "ㄶ" || c === "ㅀ") {
    const rest = { ㅎ: "", ㄶ: "ㄴ", ㅀ: "ㄹ" }[c];
    if (ASPIRATE[onset]) return [rest, ASPIRATE[onset], "asp"];
    if (onset === "ㅅ") return [rest, "ㅆ", "asp"];
    if (onset === "ㅇ") return rest ? ["", rest, "liaison"] : ["", "ㅇ", "hdrop"];
    if (onset === "ㄴ") return [c === "ㅎ" ? "ㄴ" : rest, rest === "ㄹ" ? "ㄹ" : "ㄴ", "nasal"];
    c = rest || "ㄷ";
  }
  if (onset === "ㅎ" && c) {
    if (CLUSTER[c] && ASPIRATE[CLUSTER[c][1]]) return [CLUSTER[c][0], ASPIRATE[CLUSTER[c][1]], "asp"];
    const neutral = NEUTRAL[c];
    if (ASPIRATE[neutral]) {
      if (vowel === "ㅣ" && (c === "ㄷ" || c === "ㅌ")) return ["", "ㅊ", "pal"];
      if ("ㅅㅆㅈㅊㅌㄷ".includes(c)) return ["", c === "ㅈ" ? "ㅊ" : "ㅌ", "asp"];
      return ["", ASPIRATE[neutral], "asp"];
    }
  }
  if (onset === "ㅇ" && c && c !== "ㅇ") {
    if (vowel === "ㅣ" && "ㄷㅌㄾ".includes(c)) return [c === "ㄾ" ? "ㄹ" : "", c === "ㄷ" ? "ㅈ" : "ㅊ", "pal"];
    if (CLUSTER[c]) {
      const [stays, moves] = CLUSTER[c];
      return [stays, moves === "ㅅ" ? "ㅆ" : moves, "liaison"]; // 값이 -> 갑씨
    }
    return ["", within ? c : NEUTRAL[c], "liaison"]; // across words: 옷 안 -> 오단
  }
  if (!c) return [c, onset, ""];
  const neutral = c === "ㄺ" && onset === "ㄱ" ? "ㄹ" : NEUTRAL[c];
  if (onset === "ㄹ") {
    if (neutral === "ㄴ") return ["ㄹ", "ㄹ", "lat"]; // 신라 -> 실라
    if (neutral === "ㄹ") return ["ㄹ", "ㄹ", ""];
    return [NASAL[neutral] ?? neutral, "ㄴ", "nasal"]; // 침략 -> 침냑, 국립 -> 궁닙
  }
  if (neutral === "ㄹ" && onset === "ㄴ") return ["ㄹ", "ㄹ", "lat"]; // 설날 -> 설랄
  if (NASAL[neutral] && (onset === "ㄴ" || onset === "ㅁ")) return [NASAL[neutral], onset, "nasal"];
  if ((NASAL[neutral] || "ㄵㄻㄼㄾ".includes(c)) && TENSE[onset]) return [neutral, TENSE[onset], "tense"];
  return [neutral, onset, ""];
}

/** The [lead, vowel, tail] of each syllable of a word as it is said on its own. */
function spoken(blocks) {
  const syllables = blocks.map((block) => [...block.jamo]);
  blocks.forEach((block, k) => {
    if (block.text === "밟" && syllables[k + 1]?.[0] !== "ㅇ") syllables[k][2] = "ㅂ"; // 밟다 -> 밥따, an exception
  });
  for (let k = 0; k + 1 < syllables.length; k++) {
    const next = syllables[k + 1];
    [syllables[k][2], next[0]] = pair(syllables[k][2], next[0], next[1], true);
  }
  const last = syllables.at(-1);
  if (last[2]) last[2] = FINAL[last[2]];
  return syllables;
}

// ------------------------------------------------------------------ sounds

class Phone {
  constructor(ipa, letter, nucleus = false) {
    this.ipa = ipa;
    this.letter = letter; // not in Pronunciada: the jamo it is said as, for the page (hangul.js)
    this.nucleus = nucleus;
    this.alts = [];
    this.tense = null; // lax (false) or tense (true) obstruent: the same symbol for the speech model
  }

  /** Another accepted sound with its log-prior; the better prior when it is there already. */
  alt(ipa, prior) {
    if (ipa === this.ipa) return;
    const known = this.alts.find(([a]) => a === ipa);
    if (!known) this.alts.push([ipa, prior]);
    else if (prior > known[1]) known[1] = prior;
  }
}

/** ㅡ as the speech model hears it, by the onset. */
const euAfter = (lead) => ("ㅂㅍㅃ".includes(lead) ? "u" : "ㄱㅋㄲㅅㅆ".includes(lead) ? "ə" : "e");

/** The sounds of a syllable; `before` is the coda of the syllable before it (null: none). */
function soundsOf([lead, vowel, tail], before, { first, last }) {
  const out = [];
  const voiced = before !== null && ["", "ㄴ", "ㄹ", "ㅁ", "ㅇ"].includes(before);
  if (lead !== "ㅇ") {
    const hiss = lead === "ㅅ" || lead === "ㅆ";
    let ipa = ONSET_IPA[lead];
    if (lead === "ㄹ" && before === "ㄹ") ipa = "l";
    else if (MEDIAL_LAX[lead] && voiced && !first) ipa = MEDIAL_LAX[lead];
    else if (hiss && (vowel === "ㅣ" || vowel === "ㅟ" || VOWEL_IPA[vowel][0] === "j")) ipa = "ʃ";
    const p = new Phone(ipa, lead);
    if (TENSE[lead] || TENSED.has(lead)) p.tense = TENSED.has(lead);
    if (VOICED_ONSET[lead]) {
      p.alt(ipa === VOICED_ONSET[lead] ? ONSET_IPA[lead] : VOICED_ONSET[lead], -0.3);
      if (lead === "ㅈ") p.alt("ts", -0.7);
    }
    if (ipa === "r") {
      p.alt("ɾ", -0.3);
      p.alt("l", -0.7);
    }
    if (ipa === "ʃ") p.alt("s", -0.3);
    if (lead === "ㅎ") p.alt("", voiced ? -0.5 : -1); // 전화 -> 저놔
    if (lead === "ㄴ" && before === "ㅁ") p.alt("", -0.5); // 습니다 -> 스미다
    if (first && lead === "ㅁ") p.alt("b", -0.5);
    if (first && lead === "ㄴ") p.alt("d", -0.5);
    if ("ㅊㅋㅌㅍ".includes(lead)) p.alt(ONSET_IPA[lead].replace("ʰ", ""), -1);
    out.push(p);
  }
  let [glide, nucleus] = VOWEL_IPA[vowel];
  if (vowel === "ㅢ" && (lead !== "ㅇ" || !first)) nucleus = "i"; // 희 -> 히, 주의 -> 주이
  if (glide) out.push(new Phone(glide, vowel));
  if (vowel === "ㅡ") nucleus = euAfter(lead);
  const n = new Phone(nucleus, vowel, true);
  if (nucleus === "e") n.alt("ɛ", -0.3);
  if ("ㅓㅕㅝ".includes(vowel)) {
    n.alt("ʌ", -0.3);
    n.alt("o", -0.7);
  }
  if ("ㅗㅛ".includes(vowel)) {
    if (tail === "ㅇ") {
      n.ipa = "u";
      n.alt("o", -0.3);
    } else n.alt("u", -0.3);
  }
  if (vowel === "ㅡ") {
    for (const a of ["ɯ", "ə", "u", "ɨ", "e"]) n.alt(a, a === "ɯ" || a === "ə" ? -0.3 : -0.7);
    if ("ㅅㅆㅎㅋㅌㅍㅊ".includes(lead)) n.alt("", -1);
  }
  if (vowel === "ㅢ") {
    n.alt(nucleus === "i" ? "ɯi" : "i", -0.5);
    if (lead === "ㅇ" && last && !first) n.alt("e", -0.5); // 의 "of" -> 에
  }
  out.push(n);
  if (tail) out.push(new Phone(CODA_IPA[tail], tail));
  return out;
}

/** What fluent speech may do between two words of a phrase, as alternatives of the sounds on both sides. */
function link(raw, said, nextRaw, nextSaid, sounds, nextSounds) {
  const coda = sounds.at(-1);
  if (!raw[2] || coda.nucleus) return;
  const [c, o, kind] = pair(raw[2], nextRaw[0], nextRaw[1], false);
  if (nextRaw[0] === "ㅇ" && "ㅣㅑㅕㅛㅠ".includes(nextRaw[1])) { // 할 일 -> 할릴
    coda.alt({ ㄹ: "ll", ㄱ: "ŋn", ㄷ: "nn", ㅂ: "mn" }[said[2]] ?? `${CODA_IPA[said[2]]}n`, -1);
  }
  if (kind === "liaison" && (CODA_IPA[o] || ONSET_IPA[o])) {
    coda.alt({ ㄱ: "g", ㄷ: "d", ㅂ: "b", ㄹ: "ɾ" }[o] ?? ONSET_IPA[o] ?? coda.ipa, -0.5);
  } else if (["nasal", "lat", "asp", "tense", "pal"].includes(kind)) {
    coda.alt(c ? CODA_IPA[NEUTRAL[c]] : "", -0.7);
    if (nextSaid[0] !== "ㅇ" && o !== "ㅇ") nextSounds[0].alt(o === "ㄹ" && c === "ㄹ" ? "l" : ONSET_IPA[o], -0.7);
  }
}

/** The words of a phrase: { text, span, syllables: [{ text, phones }] }. */
function wordsOf(phrase, text) {
  const said = phrase.map((word) => spoken(word.blocks));
  const words = [];
  phrase.forEach(({ span, blocks }, w) => {
    const syllables = said[w].map((jamo, s) => ({
      text: blocks[s].text,
      phones: soundsOf(jamo, s ? said[w][s - 1][2] : w ? said[w - 1].at(-1)[2] : null, { first: s === 0, last: s === blocks.length - 1 }),
    }));
    if (w) link(phrase[w - 1].blocks.at(-1).jamo, said[w - 1].at(-1), blocks[0].jamo, said[w][0], words[w - 1].syllables.at(-1).phones, syllables[0].phones);
    words.push({ text: text.slice(...span), span, syllables });
  });
  return words;
}

class Korean {
  lang = "ko";

  reference(text) {
    const warnings = [];
    const words = scan(text, warnings).flatMap((phrase) => wordsOf(phrase, text));
    const ref = { lang: "ko", text, warnings: [...new Set(warnings)], words: [], syllables: [], phones: [] };
    for (const word of words) {
      const s0 = ref.syllables.length;
      const p0 = ref.phones.length;
      for (const { text: block, phones } of word.syllables) {
        const from = ref.phones.length;
        ref.phones.push(...phones.map((p) => ({ ...p, alts: p.alts.filter(([a]) => !a || isValid(a)) })));
        ref.syllables.push({ text: block, stress: null, phones: [from, ref.phones.length] });
      }
      ref.words.push({ text: word.text, span: word.span, syllables: [s0, ref.syllables.length], phones: [p0, ref.phones.length] });
    }
    return ref;
  }
}

export const create = () => new Korean();
