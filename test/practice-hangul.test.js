// Korean sounds named by their Hangul letter.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { letterResult, letterTarget, scorerTarget } from "../public/js/practice/hangul.js";
import { recordsForPhone, targetPhones, weakestPhone } from "../public/js/practice/result.js";
import { frontEndFor, phonesFor } from "../public/js/practice/text/target.js";

const korean = await frontEndFor("ko", {});
const index = JSON.parse(readFileSync(new URL("../public/guide/index.json", import.meta.url), "utf8"));
const letters = (text) => targetPhones(letterTarget(phonesFor(korean, text))).map((word) => word.map((p) => p.ipa).join(""));

test("letters are the sounds said, not the letters written; ㅑ is two sounds", () => {
  assert.deepEqual(letters("국물 학교 저는"), ["ㄱㅜㅇㅁㅜㄹ", "ㅎㅏㄱㄲㅛㅛ", "ㅈㅓㄴㅡㄴ"]);
});

test("the scorer gets Pronunciada's target back, another language's is untouched", () => {
  for (const { target } of JSON.parse(readFileSync(new URL("../public/practice/ko.json", import.meta.url), "utf8")).lessons.flatMap((l) => l.items)) {
    assert.deepEqual(scorerTarget(letterTarget(target)), target);
  }
  const other = { words: [{ syllables: [{ phones: [{ ipa: "θ" }] }] }] };
  assert.equal(scorerTarget(other), other);
  const result = { words: [{ phones: [{ ipa: "θ", prob: 1 }] }] };
  assert.deepEqual(letterResult(result, other), result);
});

test("the weakest sound is a letter, explained by the guide record of that letter and place", () => {
  const card = (text, at) => {
    const target = letterTarget(phonesFor(korean, text));
    const words = scorerTarget(target).words.map((w) => ({ prob: 0.3, phones: w.syllables.flatMap((s) => s.phones).map((p, k) => ({ ipa: p.ipa, prob: k === at ? 0.1 : 0.9 })) }));
    const weak = weakestPhone(letterResult({ words }, target), target);
    return [weak.ipa, recordsForPhone(index, "ko", "ko", weak)[0]?.id];
  };
  assert.deepEqual(card("저", 1), ["ㅓ", "KO-104"]);
  assert.deepEqual(card("는", 1), ["ㅡ", "KO-004"]);
  assert.deepEqual(card("까다", 0), ["ㄲ", "KO-111"]);
  assert.deepEqual(card("가다", 0), ["ㄱ", "KO-101"]);
  assert.deepEqual(card("국", 2), ["ㄱ", "KO-003"]);
  assert.deepEqual(card("시간", 0), ["ㅅ", "KO-107"]);
  assert.deepEqual(card("여기", 0), ["ㅕ", "KO-105"]);
});

test("every letter has a guide record", () => {
  for (const text of ["가까나다따라마바빠사싸아자짜차카타파하", "아애야얘어에여예오와왜외요우워웨위유으의이", "각간갇갈감갑강"]) {
    for (const phone of targetPhones(letterTarget(phonesFor(korean, text))).flat()) {
      assert.ok(recordsForPhone(index, "ko", "ko", phone).length, `${phone.slot} ${phone.ipa}`);
    }
  }
});
