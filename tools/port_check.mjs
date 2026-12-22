// Compares the JS targets of the texts in a JSON-lines file (gzip) with the Python ones it holds.
// Usage: node tools/port_check.mjs <targets.jsonl.gz> <lang>   (made by tools/port_check.py)
import { createReadStream, readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { gunzipSync } from "node:zlib";
import { createGunzip } from "node:zlib";
import { isDeepStrictEqual } from "node:util";
import { LEX_FILES, frontEndFor, phonesFor, readFiles } from "../public/js/practice/text/target.js";

const LEX = new URL("../public/practice/lex/", import.meta.url);
const JIEBA = new URL("../public/vendor/jieba-wasm@2.4.0/jieba_rs_wasm_bg.wasm", import.meta.url);
const gunzipText = (file) => gunzipSync(readFileSync(file)).toString("utf8");

export const readRows = (file) => gunzipText(file).split("\n").filter(Boolean).map((line) => JSON.parse(line));

/** The front-end of a Pronunciada language from the lexicon files copied into public/practice/lex/. */
export async function loadLang(lang) {
  if (lang === "zh") return frontEndFor(lang, { wasm: readFileSync(JIEBA) });
  const data = await readFiles(LEX_FILES[lang], async (name) => {
    const file = new URL(name, LEX);
    return name.endsWith(".gz") ? gunzipText(file) : readFileSync(file, "utf8");
  });
  return frontEndFor(lang, data);
}
export const loadEnglish = () => loadLang("en");

/** The rows of a (possibly huge) JSON-lines gzip file, one at a time. */
export async function* streamRows(file) {
  const lines = createInterface({ input: createReadStream(file).pipe(createGunzip()), crlfDelay: Infinity });
  for await (const line of lines) if (line) yield JSON.parse(line);
}

/** Python's own readings of a Chinese text, in place of pinyin-pro's (tools/port_check.py). */
function replay({ readings = [], alone = [] }) {
  const phrases = [...readings];
  const single = new Map(alone);
  return { read: () => phrases.shift(), alone: (ch) => single.get(ch) };
}

/** The rows whose JS result differs: [{ text, python, js }]. One front-end, in file order (it caches words). */
export async function compare(rows, g2p) {
  const diffs = [];
  let count = 0;
  for await (const row of rows) {
    count += 1;
    let js;
    if (g2p.lang === "zh") g2p.reader = replay(row);
    try {
      js = { target: phonesFor(g2p, row.text) };
      if (row.pinyin) js = { pinyin: js.target.words.map((word) => word.syllables) };
    } catch (error) {
      js = { error: error.name === "TextError" ? "ValueError" : `${error.name}: ${error.message}` };
    }
    const python = row.error ? { error: row.error } : row.pinyin ? { pinyin: row.pinyin } : { target: row.target };
    if (!isDeepStrictEqual(js, python)) diffs.push({ text: row.text, python, js });
  }
  diffs.count = count;
  return diffs;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const diffs = await compare(streamRows(process.argv[2]), await loadLang(process.argv[3] ?? "en"));
  for (const d of diffs.slice(0, 20)) console.log(JSON.stringify(d, null, 0).slice(0, Number(process.env.WIDTH) || 2000), "\n");
  console.log(`${diffs.count} texts, ${diffs.length} differ`);
  process.exit(diffs.length ? 1 : 0);
}
