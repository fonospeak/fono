import { test } from "node:test";
import assert from "node:assert/strict";
import { TAGS, filterItems, readChosen, saveChosen, tagCounts } from "../public/js/practice/tags.js";
import { STRINGS } from "../public/js/ui/i18n.js";

const items = [["a", "beginner"], ["b", "beginner useful"], ["c", "intermediate useful"], ["d", "advanced"]].map(([text, tags]) => ({ text, tags: tags.split(" ") }));
const texts = (list) => list.map((item) => item.text).join("");
const memory = (data = {}) => ({ get: (key) => data[key] ?? null, set: (key, value) => { data[key] = value; } });

test("tags: none chosen is every phrase, levels add up, useful narrows", () => {
  for (const [chosen, expected] of [[[], "abcd"], [["beginner"], "ab"], [["advanced", "intermediate"], "cd"], [["useful"], "bc"], [["useful", "beginner"], "b"]]) {
    assert.equal(texts(filterItems(items, chosen)), expected, chosen.join());
  }
});

test("tags: offered with their counts, in a fixed order; not for a list without tags or with one", () => {
  assert.deepEqual(tagCounts(items), [{ tag: "useful", count: 2 }, { tag: "beginner", count: 2 }, { tag: "intermediate", count: 1 }, { tag: "advanced", count: 1 }]);
  assert.deepEqual(tagCounts([{ text: "own list" }]), []);
  assert.deepEqual(tagCounts(items.slice(0, 1)), []);
});

test("tags: the choice is kept per list; broken storage or a tag that is gone is no choice", () => {
  const store = memory();
  saveChosen(store, { id: "en" }, ["advanced"]);
  saveChosen(store, { id: "ja" }, ["gone", "beginner"]);
  assert.deepEqual(readChosen(store, { id: "en", items }), ["advanced"]);
  assert.deepEqual(readChosen(store, { id: "ja", items }), ["beginner"]);
  for (const bad of ["{", "[]", '{"en":"advanced"}']) assert.deepEqual(readChosen(memory({ "vietify.phraseTags": bad }), { id: "en", items }), []);
});

test("tags: every tag has a name in both languages", () => {
  for (const tag of TAGS) for (const strings of Object.values(STRINGS)) assert.ok(strings[`tag_${tag}`], tag);
});
