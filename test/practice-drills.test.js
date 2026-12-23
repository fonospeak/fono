// Minimal-pair drills: every drill is backed by a pair tag of its guide record; hints from two results.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DRILLS, drillHint, drillsFor } from "../public/js/practice/drills.js";

const index = JSON.parse(readFileSync(new URL("../public/guide/index.json", import.meta.url), "utf8"));

test("every drill sound pair is named by a pitfall pair tag of its record", () => {
  const english = JSON.parse(readFileSync(new URL("../public/guide/en/index.json", import.meta.url), "utf8")); // records A..-xxx, for English speakers
  const LANGUAGE = { AEN: "en-us", AFR: "fr", AES: "es-es", ADE: "de", AIT: "it", APT: "pt-br", ARU: "ru", AZH: "ch", AJA: "ja", AKO: "ko", EN: "en-us" };
  for (const drill of DRILLS) {
    const prefix = drill.record.split("-")[0];
    assert.ok(drillsFor(prefix.length === 3 ? english : index, LANGUAGE[prefix], drill.record).includes(drill), drill.words.join("/"));
  }
});

test("drills of a record; none for an untagged record, a language without a guide, or no guide", () => {
  assert.deepEqual(drillsFor(index, "en-us", "EN-101").map((d) => d.words.join("/")), ["thin/tin", "think/sink"]);
  assert.equal(drillsFor(index, "en-gb", "EN-116").length, 2);
  assert.deepEqual(drillsFor(index, "en-us", "EN-104"), []);
  assert.deepEqual(drillsFor(index, "xx", "EN-101"), []);
  assert.deepEqual(drillsFor(null, "en-us", "EN-101"), []);
  assert.deepEqual(drillsFor({ en: { records: { "EN-101": { pairs: [["θ", ["z"]]] } } } }, "en-us", "EN-101"), [], "a tag that does not name the other sound backs no drill");
});

test("the drills the task needs exist: θ/t, s/ʃ, l/n", () => {
  const has = (sound, other) => DRILLS.some((d) => d.sound === sound && d.other.startsWith(other));
  assert.ok(has("θ", "t") && has("ʃ", "s") && has("l", "n"));
});

test("hint: nothing until both words are said, then by which one passed", () => {
  const drill = DRILLS[0];
  assert.equal(drillHint(drill, [{ pass: true }]), null);
  assert.equal(drillHint(drill, [{ pass: true }, undefined]), null);
  assert.deepEqual(drillHint(drill, [{ pass: true }, { pass: true }]), { key: "ok" });
  assert.deepEqual(drillHint(drill, [{ pass: false }, { pass: true }]), { key: "fix", word: "thin", sound: "θ" });
  assert.deepEqual(drillHint(drill, [{ pass: true }, { pass: false }]), { key: "swap", word: "tin", sound: "tʰ" });
  assert.deepEqual(drillHint(drill, [{ pass: false }, { pass: false }]), { key: "both", word: "thin", sound: "θ" });
});
