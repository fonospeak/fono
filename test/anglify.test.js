// anglify: the respelling for English speakers (public/js/anglify), its guide, lessons and interface texts.
// The rules behind the expected spellings are in userGuide/anglify/*.md, cited by ID.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { convertAll, textToVietifyTrace } from "../public/js/api.js";
import { ANGLIFY_LANGUAGES } from "../public/js/anglify/index.js";
import { guideOf, recordsFor, unitKeys } from "../public/js/ui/explain.js";
import { STRINGS } from "../public/js/ui/i18n.js";
import { ENGLISH_SPEAKER_STRINGS } from "../public/js/ui/i18n-english-speaker.js";
import { getEngine } from "./helpers.js";

const engine = await getEngine();
const read = (path) => JSON.parse(readFileSync(new URL(`../public/${path}`, import.meta.url), "utf8"));
const target = { target: "en" };

// language -> rule -> { word: [close, native] }
const EXAMPLES = {
  "en-us": {
    "ANG-002 syllables": { letter: ["LET-ər", "LET-er"], mistake: ["mih-STAYK", "mih-STAYK"], extra: ["EK-strə", "EK-struh"], sandwich: ["SAND-witch", "SAND-witch"] },
    "ANG-003 one syllable has no capitals": { cow: ["kow", "kow"] },
    "ANG-101 eye, y": { ice: ["eyess", "eyess"], my: ["my", "my"], tight: ["tyte", "tyte"] },
    "ANG-102 ss, zz, gh, tch": { buzz: ["buzz", "buzz"], guess: ["ghess", "ghess"], much: ["mutch", "mutch"] },
    "ANG-103 not another word": { allow: ["ə-LAOW", "uh-LAOW"], loud: ["laowd", "laowd"], round: ["rownd", "rownd"] },
    "ANG-104 vowel + r": { fire: ["fire", "fire"], power: ["POW-ər", "POW-er"], dryer: ["DRY-ər", "DRY-er"], arrive: ["ə-RYVE", "uh-RYVE"] },
    "AEN-101 th": { this: ["dhiss", "thiss"], thin: ["thin", "thin"] },
    "AEN-103 book": { book: ["buuk", "book"], boot: ["boot", "boot"], full: ["fuul", "full"] },
    "AEN-104 few": { few: ["few", "fyoo"] },
    Hormuz: { Hormuz: ["HOR-muzz", "HOR-muzz"] },
  },
  "en-gb": { "AEN-105 hot": { hot: ["hot", "hot"] } },
  fr: {
    "AFR-101 nose vowels": { bon: ["bohⁿ", "bohn"], pain: ["paⁿ", "pan"] },
    "AFR-103 r": { rue: ["rhü", "rew"] },
    "AFR-104 huit": { huit: ["üeet", "weet"] },
    "AFR-105 eu": { deux: ["dö", "duh"] },
    "AFR-108 final cluster": { table: ["tahbl", "tah-bluh"] },
    "open o closes before z": { rose: ["rhohz", "rohz"] },
  },
  "es-es": {
    "AES-002 z": { cerveza: ["thair-BHEH-thah", "thair-BEH-thah"] },
    "AES-101 j": { jamón: ["khah-MOHN", "hah-MOHN"], reloj: ["rreh-LOHKH", "reh-LOHK"] },
    "AES-102 soft d": { nada: ["NAH-dhah", "NAH-dah"] },
    "AES-103 rr": { perro: ["PEH-rroh", "PEH-roh"], pero: ["PEH-roh", "PEH-roh"] },
  },
  "es-419": { "AES-002 z": { gracias: ["GRAH-syahss", "GRAH-syahss"] } },
};

for (const [language, rules] of Object.entries(EXAMPLES)) {
  for (const [rule, words] of Object.entries(rules)) {
    test(`anglify ${language}: ${rule}`, () => {
      for (const [word, [close, native]] of Object.entries(words)) {
        const result = convertAll(word, language, engine, target);
        assert.equal(result.close.vie, close, `${word}, close`);
        assert.equal(result.native.vie, native, `${word}, native`);
      }
    });
  }
}

test("anglify: without the target the spelling is the Vietnamese one", () => {
  const plain = convertAll("Bonjour", "fr", engine, {});
  assert.deepEqual(convertAll("Bonjour", "fr", engine, { target: "vi" }), plain);
  assert.notEqual(convertAll("Bonjour", "fr", engine, target).native.vie, plain.native.vie);
});

const LISTS = { "en-us": "en", "en-gb": "en", fr: "fr", "es-es": "es", "es-419": "es" };
const guide = read("guide/en/index.json");

for (const language of ANGLIFY_LANGUAGES) {
  test(`anglify ${language}: the phrase list has no unknown sound, every letter is traced and every sound explained`, () => {
    const phrases = read(`practice/lists/${LISTS[language]}.json`).items.filter((_, i) => i % 5 === 0);
    const unexplained = new Set();
    for (const { text } of phrases) {
      const all = convertAll(text, language, engine, target);
      assert.deepEqual(all.warnings.filter((w) => w.code === "unknown-symbol"), [], text);
      const trace = textToVietifyTrace(text, language, engine, target);
      for (const mode of ["close", "native"]) {
        assert.equal(trace[mode].parts.map((part) => part.t).join(""), all[mode].vie, text);
      }
      for (const unit of trace.ipa.units) if (!recordsFor(guide, unit).length) unexplained.add(unitKeys(unit).join());
    }
    assert.deepEqual([...unexplained], []);
  });
}

test("anglify guide: the built pages match userGuide/anglify", () => {
  execFileSync("node", [fileURLToPath(new URL("../tools/build_guide_en.mjs", import.meta.url)), "--check"]);
});

for (const [id, language] of [["fr", "fr"], ["es", "es-419"]]) {
  test(`English speakers' ${id}: lessons name a guide record, phrases have an English meaning`, () => {
    for (const lesson of read(`practice/from-en/${id}.json`).lessons) {
      assert.ok(guide[guideOf(language)].records[lesson.record], lesson.record);
      for (const item of lesson.items) assert.deepEqual(item.warnings ?? [], [], item.text);
    }
    const meanings = read(`practice/meanings/en/${id}.json`);
    assert.deepEqual(read(`practice/lists/${id}.json`).items.filter(({ text }) => !meanings[text]).map(({ text }) => text), []);
  });
}

test("English speakers' interface texts replace a text that exists, with another one", () => {
  for (const [key, value] of Object.entries(ENGLISH_SPEAKER_STRINGS)) {
    assert.ok(key in STRINGS.en, key);
    assert.notEqual(value, STRINGS.en[key], `${key} repeats the shared text`);
  }
});
