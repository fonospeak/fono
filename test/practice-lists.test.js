import { test } from "node:test";
import assert from "node:assert/strict";

import { boxText, LISTS_KEY, MAX_ITEMS, MAX_PHRASE, deleteList, listText, newListId, parseList, readLists, saveList } from "../public/js/practice/lists.js";

const pairs = (items) => items.map(({ text, vi }) => [text, vi]);
const memory = (limit = Infinity) => {
  const data = new Map();
  return { get: (key) => data.get(key) ?? null, set: (key, value) => { if (value.length <= limit) data.set(key, value); } };
};

test("an Anki plain-text export: special columns, quotes, HTML, entities, sounds, cloze", () => {
  const anki = [
    "\uFEFF#separator:tab", "#html:true", "#guid column:1", "#notetype column:2", "#deck column:3", "#tags column:6",
    'x1\tBasic\tFrench\t"<div>Bonjour</div><div>Marie&nbsp;!</div>"\tchào [sound:a.mp3]\tgreet',
    'x2\tBasic\tFrench\t"Il dit ""oui""\nencore"\tanh ấy nói <b>vâng</b>\t',
    "x3\tCloze\tFrench\t{{c1::Je::pronoun}} suis {{c2::là}}<br>a &lt; b &amp; c\tx &#233;\t",
  ].join("\r\n");
  assert.deepEqual(pairs(parseList(anki).items), [
    ["Bonjour Marie !", "chào"],
    ['Il dit "oui" encore', "anh ấy nói vâng"],
    ["Je suis là a < b & c", "x é"],
  ]);
});

test("#columns names the columns to skip and #separator may be a name or the character", () => {
  for (const separator of ["semicolon", "Semicolon", ";"]) {
    const text = `#separator:${separator}\n#columns:Deck;Front;Back\nFrench;oui;vâng`;
    assert.deepEqual(pairs(parseList(text).items), [["oui", "vâng"]], separator);
  }
});

test("the separator is found: tab, ; or | on every line, else none", () => {
  const cases = [
    ["Hello\nHow are you; friend?\n", [["Hello", ""], ["How are you; friend?", ""]]],
    ["a; b\r\nc; d\r\n", [["a", "b"], ["c", "d"]]],
    ["a | b\nc | d", [["a", "b"], ["c", "d"]]],
    ["a; 1\tb\nc", [["a; 1", "b"], ["c", ""]]],
  ];
  for (const [text, expected] of cases) assert.deepEqual(pairs(parseList(text).items), expected, JSON.stringify(text));
});

test("a quote that does not end a field is part of the phrase", () => {
  const text = '"Hello\tchào\n"Yes" she said\tvâng\nsay "no"\tkhông';
  assert.deepEqual(pairs(parseList(text).items), [['"Hello', "chào"], ['"Yes" she said', "vâng"], ['say "no"', "không"]]);
});

test("title and source are read, other header lines are ignored", () => {
  const { title, source, items } = parseList("#title: Food \n#source:https://x.test\n#tags:a b\n\nrice\n#not: a header");
  assert.deepEqual([title, source, items.map((i) => i.text)], ["Food", "https://x.test", ["rice", "#not: a header"]]);
});

test("swap exchanges the columns, then repeats and empty phrases are dropped", () => {
  const { items, dropped } = parseList("một\tone\nmột nữa\tone\nhai\t\n\n", { swap: true });
  assert.deepEqual(pairs(items), [["one", "một"]]);
  assert.deepEqual(dropped, { repeated: 1, long: 0, over: 0, empty: 1 });
});

test("long phrases and phrases over the limit are counted", () => {
  const lines = ["y".repeat(MAX_PHRASE + 1), "y".repeat(MAX_PHRASE), ...Array.from({ length: MAX_ITEMS + 2 }, (_, i) => `p${i}`)];
  const { items, dropped } = parseList(lines.join("\n"));
  assert.equal(items.length, MAX_ITEMS);
  assert.deepEqual(dropped, { repeated: 0, long: 1, over: 3, empty: 0 });
});

test("listText reads back to the same title and items", () => {
  const list = {
    title: "Mine",
    items: [["#1: go", ""], ['"quoted" start', 'say "x"'], ["a <b> &amp; [sound:z] {{c1::w}}", "a < b & c"], ["x; y | z", "vâng"]].map(([text, vi]) => ({ text, vi })),
  };
  const { title, items } = parseList(listText(list));
  assert.deepEqual({ title, items }, list);
});

test("newListId makes a fresh my- id", () => {
  assert.match(newListId(), /^my-[a-z0-9]+$/);
  assert.notEqual(newListId(), newListId());
});

test("readLists leaves out what is missing, broken or misshapen", () => {
  const good = { id: "my-a", language: "fr", title: "A", items: [{ text: "oui", vi: "" }] };
  const read = (stored) => readLists({ get: () => stored });
  for (const stored of [null, "{", "{}"]) assert.deepEqual(read(stored), [], String(stored));
  assert.deepEqual(read(JSON.stringify([good, null, { ...good, items: "x" }, { ...good, items: [{}] }])), [good]);
});

test("saveList adds or replaces by id and deleteList removes", () => {
  const store = memory();
  const a = { id: "my-a", language: "fr", title: "A", items: [] };
  const b = { ...a, id: "my-b" };
  assert.equal(saveList(store, a), true);
  assert.equal(saveList(store, b), true);
  assert.equal(saveList(store, { ...a, title: "A2" }), true);
  assert.deepEqual(readLists(store).map((list) => list.title), ["A2", "A"]);
  assert.equal(deleteList(store, "my-a"), true);
  assert.deepEqual(readLists(store), [b]);
});

test("a full storage is reported, not silent", () => {
  const store = memory(100);
  const list = { id: "my-a", language: "fr", title: "A", items: [{ text: "x".repeat(100), vi: "" }] };
  assert.equal(saveList(store, list), false);
  assert.equal(store.get(LISTS_KEY), null);
});

test("the box text names the separator only when the rows alone would read differently", () => {
  const plain = [{ text: "Good morning.", vi: "Chào" }, { text: "Bye.", vi: "" }];
  assert.equal(boxText(plain), "Good morning.\tChào\nBye.");
  for (const items of [[{ text: "Yes; no.", vi: "" }], [{ text: "this | that", vi: "" }]]) {
    assert.match(boxText(items), /^#separator:tab\n/);
    assert.deepEqual(parseList(boxText(items)).items, items);
  }
});
