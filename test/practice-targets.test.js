import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

const dir = new URL("../public/practice/", import.meta.url);
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const npmVersion = pkg.dependencies?.pronunciada ?? "1.4.0";
const guide = JSON.parse(readFileSync(new URL("../public/guide/index.json", import.meta.url), "utf8"));
const { guideOf } = await import("../public/js/ui/explain.js");

for (const name of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
  test(`practice targets: ${name}`, () => {
    const d = JSON.parse(readFileSync(new URL(name, dir), "utf8"));
    assert.equal(d.format, 1);
    assert.equal(d.pronunciada, "1.4.1");
    assert.equal(d.npm, npmVersion);
    assert.ok(d.lessons.length > 0);
    const records = guide[guideOf(d.lang)].records;
    for (const les of d.lessons) {
      assert.ok(les.id && les.record && les.title);
      assert.ok(records[les.record], `${les.record}: no such record in the guide`);
      assert.ok(les.items.length > 0);
      for (const it of les.items) {
        assert.ok(it.text);
        assert.equal(typeof it.target, "object");
        assert.ok(it.target && !Array.isArray(it.target));
        assert.deepEqual(it.target.warnings, [], it.text);
        assert.ok(it.target.words.length > 0, it.text);
      }
    }
  });
}
