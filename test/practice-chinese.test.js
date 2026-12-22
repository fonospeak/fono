// Typed Chinese: the readings of pinyin-pro in Pronunciada's front-end, typed pinyin, and the text on the page.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { frontEndFor, phonesFor } from "../public/js/practice/text/target.js";
import { promptParts, wordMarks } from "../public/js/practice/result.js";
import { practiceFor, sentencesOf } from "../public/js/practice/view.js";

const chinese = await frontEndFor("zh", { wasm: readFileSync(new URL("../public/vendor/jieba-wasm@2.4.0/jieba_rs_wasm_bg.wasm", import.meta.url)) });
const target = (text) => phonesFor(chinese, text);
const syllables = (text) => target(text).words.flatMap((word) => word.syllables);
const tones = (text) => syllables(text).map((s) => s.tone).join("");
const sounds = (text) => syllables(text).map((s) => s.phones.map((p) => p.ipa).join("")).join(" ");
const accepted = (syllable) => [syllable.tone, ...syllable.tone_alts];

test("a lesson item accepts the tones and sounds of the shipped lessons file", () => {
  const { lessons } = JSON.parse(readFileSync(new URL("../public/practice/zh.json", import.meta.url), "utf8"));
  for (const item of lessons.flatMap((l) => l.items)) assert.deepEqual(target(item.text), item.target, item.text);
});

test("readings by the word and by the phrase", () => {
  assert.equal(sounds("音乐会"), "in ɥœ xweɪ");
  assert.equal(sounds("银行").split(" ")[1], "xɑŋ");
  assert.equal(sounds("行走").split(" ")[0], "ɕiŋ");
  assert.equal(syllables("有若干事项")[2].tone_lexical, 1);
  assert.equal(tones("教书"), "11");
  assert.equal(tones("理发"), "34");
  assert.equal(syllables("我只有一只猫")[1].tone_lexical, 3);
  assert.equal(syllables("他有两只猫")[3].tone_lexical, 1);
});

test("Traditional characters are said like the Simplified ones and shown as typed", () => {
  const traditional = target("頭髮很乾淨");
  assert.equal(traditional.words.map((w) => w.text).join(""), "頭髮很乾淨");
  assert.equal(sounds("頭髮很乾淨"), sounds("头发很干净"));
  assert.equal(tones("頭髮很乾淨"), tones("头发很干净"));
  assert.equal(syllables("3億")[1].text, "億");
});

test("tone sandhi: 不, 一, third tones by the words", () => {
  assert.equal(tones("不对"), "24");
  assert.equal(tones("一天"), "41");
  assert.equal(tones("第一"), "41");
  assert.equal(tones("小老虎"), "323");
  assert.equal(tones("展览馆"), "223");
});

test("numbers, other scripts and characters beyond the first plane", () => {
  assert.deepEqual(syllables("2019年").map((s) => s.text), [..."二零一九年"]);
  assert.deepEqual(target("我爱Beijing").warnings, ["skipped non-Chinese text: Beijing"]);
  const word = target("𠮷，你好").words.at(-1);
  assert.deepEqual(word.char_span, [3, 5]);
  assert.throws(() => target(" "), { name: "TextError" });
});

test("typed pinyin is scored, 不 and 一 with either tone", () => {
  assert.equal(sounds("nǐ hǎo"), sounds("你好"));
  assert.equal(tones("ni3 hao3"), "23");
  assert.deepEqual(target("nǐhǎo, wǒ").words.map((w) => [w.text, w.char_span]), [["nǐhǎo", [0, 5]], ["wǒ", [7, 9]]]);
  assert.ok(accepted(syllables("bu4 dui4")[0]).includes(2));
  assert.ok(accepted(syllables("bu4 dui4")[0]).includes(4));
  assert.deepEqual(target("Hello world").words, []);
});

test("a typed text is cut after 。！？ and marked by the character", async () => {
  assert.deepEqual(sentencesOf("你好。“你好吗？”他说！！好"), ["你好。", "“你好吗？”", "他说！！", "好"]);
  assert.deepEqual(promptParts("我爱 BTS。"), ["我", "爱", " ", "BTS。"]);
  const text = "我们去";
  const result = { words: target(text).words.map((w, i) => ({ text: w.text, prob: i ? 0.1 : 0.9, score: 5 })) };
  assert.deepEqual(wordMarks(result, target(text), text).map((m) => [m.pass, m.words]), [[true, [0, 1]], [false, [2]]]);
  assert.deepEqual(await practiceFor("ch", "我们去公园吧。"), { language: "ch", text: "我们去公园吧。", item: 0 });
});
