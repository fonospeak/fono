// The daily review: which items it picks, and that it stays the same for the day.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildReview, saveReview, todaysReview } from "../public/js/practice/review.js";
import { targetPhones } from "../public/js/practice/result.js";

const data = JSON.parse(readFileSync(new URL("../public/practice/en.json", import.meta.url), "utf8"));
const sound = (ipa, more = {}) => ({ ipa, slot: "onset", stress: 1, miss: 1, hit: 0, last: 0, ...more });
const day = 86400000;
const now = 20000 * day + day / 2;

test("each due sound gives a word and a sentence that hold it, resting sounds none", () => {
  const { items, passed } = buildReview(data, { "en-us": { θ: sound("θ"), ʃ: sound("ʃ"), v: sound("v", { due: now + day }) } }, "en-us", now);
  assert.deepEqual(items.map((i) => i.ipa), ["θ", "θ", "ʃ", "ʃ"]);
  assert.deepEqual(passed, [null, null, null, null]);
  for (const { lesson, item, ipa } of items) {
    const { target } = data.lessons.find((l) => l.id === lesson).items[item];
    assert.ok(targetPhones(target).flat().some((p) => p.ipa === ipa && p.slot === "onset"));
  }
});

test("at most ten items, none twice", () => {
  const progress = { "en-us": Object.fromEntries(["θ", "ʃ", "t", "k", "l", "s", "n"].map((ipa) => [ipa, sound(ipa)])) };
  const { items } = buildReview(data, progress, "en-us", now);
  assert.equal(items.length, 10);
  assert.equal(new Set(items.map((i) => `${i.lesson}/${i.item}`)).size, 10);
});

test("a started review is kept for the day, per language, and a broken store starts over", () => {
  const box = {};
  const store = { get: (k) => box[k] ?? null, set: (k, v) => { box[k] = v; } };
  const progress = { "en-us": { θ: sound("θ") } };
  const review = todaysReview(store, data, progress, "en-us", now);
  review.passed[0] = true;
  saveReview(store, "en-us", review);
  assert.deepEqual(todaysReview(store, data, {}, "en-us", now), review);
  assert.deepEqual(todaysReview(store, data, {}, "en-us", now + day).items, []);
  assert.deepEqual(todaysReview(store, data, {}, "en-gb", now).items, []);
  saveReview(store, "en-us", null);
  assert.deepEqual(todaysReview(store, data, {}, "en-us", now).items, []);
  assert.deepEqual(todaysReview({ get: () => "nope" }, data, {}, "en-us", now).items, []);
});
