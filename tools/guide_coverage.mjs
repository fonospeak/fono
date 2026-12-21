// Which sounds of the examples (decision records + the golden corpus) have no guide section, and which
// adapted records have no "Người Việt hay đọc sai" line?
//   node tools/guide_coverage.mjs [language ...]      (needs ../vietify for the decision examples)
import { readFileSync, readdirSync } from "node:fs";
import { textToVietifyTrace } from "../public/js/api.js";
import { guideOf, unitKeys } from "../public/js/ui/explain.js";
import { getEngine } from "../test/helpers.js";

const decisions = new URL("../../vietify/decision/", import.meta.url);
const index = JSON.parse(readFileSync(new URL("../public/guide/index.json", import.meta.url), "utf8"));
const golden = JSON.parse(readFileSync(new URL("../test/golden.json", import.meta.url), "utf8"));
const engine = await getEngine();

const PREFIX = { EN: "en-us", FR: "fr", DE: "de", ES: "es-es", KO: "ko", RU: "ru", ZH: "ch", JA: "ja", IT: "it", PT: "pt-pt", HI: "hi" };
const only = new Set(process.argv.slice(2));

// examples of the decision records: [language, input]
const cases = new Map();
const add = (lang, text, options) => {
  if (only.size && !only.has(lang)) return;
  cases.set(`${lang}\u0000${text}\u0000${JSON.stringify(options ?? {})}`, { lang, text, options });
};
for (const file of readdirSync(decisions)) {
  if (!file.endsWith(".md")) continue;
  const text = readFileSync(new URL(file, decisions), "utf8");
  for (const record of text.split(/^#{2,4} (?=[A-Z]{2,3}-\d{3})/m).slice(1)) {
    const id = record.slice(0, record.indexOf(" "));
    let inExamples = false;
    for (const line of record.split("\n")) {
      if (/^- /.test(line)) inExamples = /^- Examples/.test(line);
      if (!inExamples) continue;
      const m = line.match(/^\s+- (?:\[([\w-]+)\] )?(.+?) → /);
      if (!m) continue;
      const lang = m[1] ?? PREFIX[id.split("-")[0]];
      if (lang) add(lang, m[2], {});
    }
  }
}
for (const c of golden) if (!c.error) add(c.lang, c.text, c.options);

const missing = new Map(); // guide -> key -> example
let total = 0;
let covered = 0;
for (const { lang, text, options } of cases.values()) {
  let r;
  try { r = textToVietifyTrace(text, lang, engine, options); } catch { continue; }
  for (const unit of r.ipa.units) {
    const code = guideOf(unit.lang);
    if (!code) continue;
    total++;
    const keys = unitKeys(unit);
    if (keys.some((k) => index[code]?.covers[k] || index.chung?.covers[k])) { covered++; continue; }
    const map = missing.get(code) ?? new Map();
    const key = keys.at(-1) === keys[0] ? keys[0] : keys.join(" | ");
    if (!map.has(key)) map.set(key, `${text} (${unit.kind} ${r.ipa.text.slice(unit.a, unit.b)})`);
    missing.set(code, map);
  }
}
console.log(`${covered}/${total} units explained`);
for (const [code, map] of missing) {
  console.log(`\n${code}: ${map.size} symbols without a record`);
  for (const [key, example] of map) console.log(`  ${key}   e.g. ${example}`);
}

// "Thích nghi" records (a sound Vietnamese lacks) with no "Người Việt hay đọc sai" line: the hover card shows no mistake
for (const [code, guide] of Object.entries(index)) {
  const bare = Object.entries(guide.records).filter(([, record]) => record.cls === "adapted" && !record.pitfall).map(([id]) => id);
  if (bare.length) console.log(`\n${code}: ${bare.length} adapted records without a pitfall: ${bare.join(" ")}`);
}

// records with a pitfall line but no `{pair: ...}` tag: drills cannot be generated from them
for (const [code, guide] of Object.entries(index)) {
  const bare = Object.entries(guide.records).filter(([, record]) => record.pitfall && !record.pairs).map(([id]) => id);
  if (bare.length) console.log(`\n${code}: ${bare.length} pitfalls without a pair tag: ${bare.join(" ")}`);
}

// pitfalls with no practice lesson (practice/lessons/<guide>.json; `no_lesson` gives the reason a record is left out)
const lessonDir = new URL("../practice/lessons/", import.meta.url);
for (const file of readdirSync(lessonDir).filter((name) => name.endsWith(".json"))) {
  const code = file.replace(/\.json$/, "");
  const source = JSON.parse(readFileSync(new URL(file, lessonDir), "utf8"));
  const taught = new Set([...source.lessons.map((lesson) => lesson.record), ...Object.keys(source.no_lesson ?? {})]);
  const missing = Object.entries(index[code]?.records ?? {}).filter(([id, record]) => record.pitfall && !taught.has(id)).map(([id]) => id);
  console.log(missing.length ? `\n${code}: ${missing.length} pitfalls without a practice lesson: ${missing.join(" ")}` : `\n${code}: every pitfall has a practice lesson`);
}
