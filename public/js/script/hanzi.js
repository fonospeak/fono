// What the converter (chinese.js) and the scorer (practice/text/zh.js) share to read Chinese characters:
// OpenCC (Traditional -> Simplified), jieba (the words) and pinyin-pro (the readings), loaded when first needed.

const VENDOR = new URL("../../vendor/", import.meta.url);
export const JIEBA_URL = new URL("jieba-wasm@2.4.0/jieba_rs_wasm.js", VENDOR).href;
export const OPENCC_URL = new URL("opencc-js@1.4.2/t2cn.js", VENDOR).href;

let loading = null;
let loaded = false;
export const wordsLoaded = () => loaded;

/**
 * { cut(simplified text) -> words, simplify(text) }: jieba and OpenCC, 2.9 MB compressed, once.
 * `wasm`: the bytes of jieba where they cannot be fetched (Node).
 */
export function loadWords({ wasm } = {}) {
  loading ??= (async () => {
    const [jieba, opencc] = await Promise.all([import(JIEBA_URL), import(OPENCC_URL)]);
    await jieba.default(wasm && { module_or_path: wasm });
    jieba.add_word("听一听", 50); // as Pronunciada does: a word of its tone rules that jieba lacks
    loaded = true;
    return { cut: (text) => jieba.cut(text, true), simplify: opencc.Converter({ from: "t", to: "cn" }) };
  })();
  loading.catch(() => { loading = null; }); // try again next time
  return loading;
}

const ZHU_WORDS = new Set(("著名 著作 显著 著称 著述 卓著 土著 编著 名著 原著 巨著 专著 论著 著者 昭著 著录 拙著 遗著 新著 译著 合著 所著 大著 "
  + "彰著 撰著 杰著 近著 著译").split(" "));

/** Simplified characters, one for each character given. */
export function simplified(chars, simplify) {
  let out = [...simplify(chars.join(""))];
  if (out.length !== chars.length) out = chars.map((ch) => [...simplify(ch)][0] ?? ch);
  // Taiwan writes the particle 着 as 著, which OpenCC keeps; 著 stays in its own words
  return out.map((ch, i) => (ch === "著" && !ZHU_WORDS.has((out[i - 1] ?? "") + ch) && !ZHU_WORDS.has(ch + (out[i + 1] ?? "")) ? "着" : ch));
}

/** The words of a Simplified text; jieba sometimes glues the 地 of 慢慢地走 to the word after it. */
export function segment(text, cut) {
  const out = [];
  for (let word of cut(text)) {
    const before = [...(out.at(-1) ?? "")];
    if ([...word].length > 1 && "地的".includes(word[0]) && before.length >= 2 && before.at(-1) === before.at(-2)) {
      out.push(word[0]);
      word = word.slice(1);
    }
    out.push(word);
  }
  return out;
}

// Words pinyin-pro reads wrong. They are matched as whole words, so they do not touch 管理发展 or 品种植物;
// the list of custom-words.js is matched anywhere in a text.
const CORRECTED = new Map([
  ["教书", "jiao1 shu1"], ["理发", "li3 fa4"], ["种植", "zhong4 zhi2"], ["京都", "jing1 du1"], ["有空", "you3 kong4"], ["妳", "ni3"],
]);
const COUNTED = "一二两三四五六七八九十百千万几这那哪每半多大小";

/**
 * Readings from pinyin-pro: read(words of a phrase, Simplified) -> "hao3" per character ("" for none, 5 = neutral,
 * v = ü), alone(character). A longer word is read by itself, as pinyin-pro may cut the phrase elsewhere (若干 in
 * 有若干); a character that is a word needs the phrase around it.
 */
export function pinyinReader(lib) {
  const options = { type: "array", toneType: "num", toneSandhi: false, v: true };
  const clean = (syllable) => (/^[a-zêü]+\d$/u.test(syllable ?? "") ? syllable.replace(/0$/u, "5") : "");
  const single = (ch) => clean(lib.pinyin(ch, options)[0]);
  const readRun = (run) => {
    const all = lib.pinyin(run, options);
    const chars = [...run];
    return all.length === chars.length ? all.map(clean) : chars.map(single);
  };
  return {
    // the suffix 子 has no full tone to accept (孩子 is not háizǐ)
    alone: (ch) => (ch === "子" ? "zi5" : single(ch)),
    read(words) {
      const inPhrase = readRun(words.join(""));
      let at = 0;
      return words.flatMap((word, w) => {
        const length = [...word].length;
        const reading = inPhrase.slice(at, at += length);
        if (CORRECTED.has(word)) return CORRECTED.get(word).split(" ");
        if (word === "只") return [COUNTED.includes([...(words[w - 1] ?? "?")].at(-1)) ? "zhi1" : "zhi3"]; // one of them, or "only"
        return length > 1 ? readRun(word) : reading;
      });
    },
  };
}
