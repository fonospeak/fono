import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fullTarget, openShipped, shippedLists } from "../public/js/practice/shipped.js";
import { scorerTarget } from "../public/js/practice/hangul.js";
import { frontEndFor, phonesFor } from "../public/js/practice/text/target.js";
import { LEVELS, TAGS } from "../public/js/practice/tags.js";
import { SCORER_LANGUAGE } from "../public/js/practice/scorer.js";

const dir = new URL("../public/practice/lists/", import.meta.url);
const read = (name) => JSON.parse(readFileSync(new URL(name, dir), "utf8"));
const asked = [];
let files = {};
globalThis.fetch = async (url) => {
  asked.push(url);
  const data = files[url.replace("practice/lists/", "")];
  return data ? { ok: true, json: async () => data } : { ok: false, status: 404 };
};

test("shipped lists: a failed load is [] and asked again; then fetched once and filtered by judge", async (t) => {
  t.mock.method(console, "warn", () => {});
  assert.deepEqual(await shippedLists("en-us"), []);
  files = { "index.json": [{ id: "a", language: "en-us" }, { id: "b", language: "ja" }] };
  assert.deepEqual((await shippedLists("en-gb")).map((l) => l.id), ["a"]);
  assert.deepEqual((await shippedLists("ja")).map((l) => l.id), ["b"]);
  assert.equal(asked.filter((url) => url.endsWith("index.json")).length, 2);
});

test("shipped lists: opening one; Korean gets its letters; a missing or odd id is null", async (t) => {
  t.mock.method(console, "warn", () => {});
  const target = phonesFor(await frontEndFor("ko", {}), "국물");
  files = { "k.json": { id: "k", language: "ko", scorer: "ko", items: [{ text: "국물", vi: "", target }] } };
  const list = await openShipped("k");
  const [phone] = list.items[0].target.words[0].syllables[0].phones;
  assert.equal(phone.ipa, "ㄱ");
  assert.equal(scorerTarget(list.items[0].target).words[0].syllables[0].phones[0].ipa, phone.raw);
  assert.equal(await openShipped("gone"), null);
  const before = asked.length;
  assert.equal(await openShipped("../en"), null);
  assert.equal(asked.length, before);
});

test("shipped lists: the short form of a target becomes the one the scorer reads", () => {
  const lesson = JSON.parse(readFileSync(new URL("../public/practice/en.json", import.meta.url), "utf8"));
  const { text, target } = lesson.lessons[0].items[0];
  const usual = (key, value) => value === null || value === false || value === "" || (Array.isArray(value) && !value.length) ? undefined : value;
  const short = JSON.parse(JSON.stringify(target.words, usual));
  assert.ok(JSON.stringify(short).length < JSON.stringify(target.words).length / 2);
  assert.deepEqual(fullTarget(short, "en", text), target);
});

test("shipped lists: the built files match their index, every phrase has a target with words", () => {
  const index = read("index.json");
  assert.deepEqual(readdirSync(dir).filter((f) => f !== "index.json").sort(), index.map((l) => `${l.id}.json`).sort());
  assert.ok(index.length >= 2);
  assert.equal(new Set(index.map((l) => SCORER_LANGUAGE[l.language])).size, index.length, "one list per language");
  for (const entry of index) {
    const list = read(`${entry.id}.json`);
    assert.deepEqual([list.format, list.pronunciada, list.id, list.language, list.title, list.source, list.items.length],
      [2, "1.4.1", entry.id, entry.language, entry.title, entry.source, entry.count]);
    assert.equal(list.scorer, SCORER_LANGUAGE[list.language]);
    for (const item of list.items) {
      assert.ok(item.text && item.vi, item.text);
      assert.ok(item.tags.every((tag) => TAGS.includes(tag)) && item.tags.filter((tag) => LEVELS.includes(tag)).length === 1, item.text);
      assert.ok(item.target.words.length > 0, item.text);
    }
  }
});
