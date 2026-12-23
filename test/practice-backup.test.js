import assert from "node:assert/strict";
import { test } from "node:test";
import { backupOf, mergeBackup } from "../public/js/practice/backup.js";
import { LISTS_KEY, readLists } from "../public/js/practice/lists.js";
import { PHRASES_KEY, readPhrases } from "../public/js/practice/phrases.js";

const memory = (room = Infinity) => {
  const data = new Map();
  return { data, get: (key) => data.get(key) ?? null, set: (key, value) => { if (value.length <= room) data.set(key, value); } };
};
const list = (id, ...texts) => ({ id, language: "en-us", title: id, items: texts.map((text) => ({ text, vi: "" })) });
const filled = (lists, phrases) => {
  const store = memory();
  store.set(LISTS_KEY, JSON.stringify(lists));
  store.set(PHRASES_KEY, JSON.stringify(phrases));
  return store;
};
const file = (lists = [], phrases = {}) => JSON.stringify({ format: "fono-phrases", version: 1, lists, phrases });
const data = (store) => [readLists(store), readPhrases(store)];

const original = () => filled([list("my-a", "Hello."), { ...list("my-b", "你好"), language: "ch" }], { en: { "Hello.": { pass: 2, fail: 1, skip: 0, last: 5 } } });

test("backup into an empty store gives the same data, and restoring twice changes nothing", () => {
  const source = original();
  const json = JSON.stringify(backupOf(source));
  const target = memory();
  assert.equal(mergeBackup(target, json), "ok");
  assert.deepEqual(data(target), data(source));
  const once = [...target.data];
  assert.equal(mergeBackup(target, json), "ok");
  assert.deepEqual([...target.data], once);
});

test("merging: the file's list replaces by id, the higher counts and the later date win", () => {
  const store = filled([list("my-a", "Old."), list("my-c", "Mine.")], { en: { x: { pass: 5, fail: 0, skip: 1, last: 9 } } });
  mergeBackup(store, file([list("my-a", "New.")], { en: { x: { pass: 1, fail: 3, skip: 0, last: 2 } } }));
  assert.deepEqual(readLists(store), [list("my-a", "New."), list("my-c", "Mine.")]);
  assert.deepEqual(readPhrases(store).en.x, { pass: 5, fail: 3, skip: 1, last: 9 });
});

test("a broken or foreign file changes nothing", () => {
  const store = original();
  const before = [...store.data];
  for (const json of ["", "{", "null", "[]", '{"lists":[],"phrases":{}}', file().replace('"version":1', '"version":2'), file().replace('"lists":[]', '"lists":{}')]) {
    assert.equal(mergeBackup(store, json), "bad", json);
  }
  assert.deepEqual([...store.data], before);
});

test("malformed entries are ignored", () => {
  const store = memory();
  const lists = [null, { id: "my-x" }, list("shipped", "No."), list("my-ok", "Yes."), { ...list("my-y"), items: [{ text: 1 }] }];
  const phrases = { en: { good: { pass: 1, fail: 0, skip: 0 }, bad: { pass: "1", fail: 0, skip: 0 }, worse: null }, fr: 3 };
  assert.equal(mergeBackup(store, file(lists, phrases)), "ok");
  assert.deepEqual(data(store), [[list("my-ok", "Yes.")], { en: { good: { pass: 1, fail: 0, skip: 0 } } }]);
});

test("a full storage is reported", () => {
  assert.equal(mergeBackup(memory(10), JSON.stringify(backupOf(original()))), "full");
});
