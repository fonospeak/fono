// anglify: the respelling for English speakers (public/js/anglify), its guide, lessons and interface texts.
// The rules behind the expected spellings are in userGuide/anglify/*.md, cited by ID.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { convertAll, textToVietifyTrace } from "../public/js/api.js";
import { LANGUAGE_CODES } from "../public/js/core/languages.js";
import { guideOf, recordsFor, unitKeys } from "../public/js/ui/explain.js";
import { STRINGS } from "../public/js/ui/i18n.js";
import { ENGLISH_SPEAKER_STRINGS } from "../public/js/ui/i18n-english-speaker.js";
import { getEngine } from "./helpers.js";

const engine = await getEngine();
const read = (path) => JSON.parse(readFileSync(new URL(`../public/${path}`, import.meta.url), "utf8"));
const target = { target: "en" };
const LANGUAGES = LANGUAGE_CODES.filter((code) => code !== "ipa");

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
  de: {
    "ADE-101 ach": { Bach: ["bahkh", "bahk"] },
    "ADE-102 ich": { ich: ["iç", "ish"] },
    "ADE-103 r": { rot: ["rhoht", "roht"], Bier: ["beer", "beer"] },
    "ADE-104 ü, ö": { Tür: ["tür", "tewr"], schön: ["shön", "shuhn"] },
    "ADE-105 long e": { gehen: ["GAY-ən", "GAY-un"] },
    "ADE-106 -er": { Mutter: ["MUUT-ər", "MOOT-er"] },
    "ADE-107 ts": { zehn: ["tsayn", "tsayn"] },
  },
  it: {
    "AIT-101 double consonants": { palla: ["PAHL-lah", "PAH-lah"], pala: ["PAH-lah", "PAH-lah"] },
    "AIT-103 open o": { notte: ["NAWT-teh", "NOH-teh"] },
    "AIT-104 gn, gli": { bagno: ["BAH-nyoh", "BAH-nyoh"], figlio: ["FEE-lyoh", "FEE-lyoh"] },
    "AIT-105 z": { pranzo: ["PRAHN-dzoh", "PRAHN-dzoh"] },
  },
  "pt-br": {
    "APT-101 nasal vowels": { não: ["nowⁿ", "nown"], bom: ["bohⁿ", "bohn"] },
    "APT-102 r": { carro: ["KAH-khoo", "KAH-hoo"], caro: ["KAH-roo", "KAH-roo"] },
    "APT-103 di, ti": { dia: ["JEE-ə", "JEE-uh"] },
    "APT-104 ê, é": { você: ["voh-SAY", "voh-SAY"], café: ["kah-FEH", "kah-FEH"] },
  },
  "pt-pt": { "APT-102 r": { rua: ["RHOO-ə", "ROO-uh"] }, "APT-103 di": { dia: ["DEE-ə", "DEE-uh"] } },
  ru: {
    "ARU-101 weak o": { молоко: ["mə-lah-KOH", "muh-lah-KOH"], вода: ["vah-DAH", "vah-DAH"], огурец: ["ə-goo-RYETS", "uh-goo-RYETS"] },
    "ARU-102 ы": { ты: ["tɨ", "tih"] },
    "ARU-103 soft consonants": { нет: ["nyet", "nyet"], царь: ["tsarʸ", "tsar"] },
    "ARU-104 х": { хлеб: ["khlyep", "hlyep"] },
  },
  hi: {
    "AHI-101 puff of air": { फल: ["pʰəl", "pul"], पानी: ["pah-nee", "pah-nee"] },
    "AHI-102 curled tongue": { डाल: ["ḍahl", "dahl"], दाल: ["dahl", "dahl"] },
    "AHI-105 nasal vowels": { हाँ: ["hahⁿ", "hahn"] },
  },
  ch: {
    "AZH-108 tones": { mā: ["mah1", "mah1"], má: ["mah2", "mah2"], mǎ: ["mah3", "mah3"], mà: ["mah4", "mah4"], ma: ["mah", "mah"] },
    "AZH-101 b, p": { bà: ["bah4", "bah4"], pà: ["pah4", "pah4"] },
    "AZH-102 j, zh": { jī: ["jee1", "jee1"], zhōng: ["j\u0323oong1", "joong1"] },
    "AZH-104 shi, si": { shì: ["sḥɨ4", "shur4"], chī: ["cḥɨ1", "chur1"], sì: ["sɨ4", "szz4"], sè: ["sə4", "suh4"], zì: ["dzɨ4", "dzz4"], cì: ["tsɨ4", "tszz4"], rì: ["rɨ4", "rur4"], shìr: ["sḥɨr4", "shur4"] },
    "AZH-105 r at the end": { wánr: ["wahnr2", "wahr2"] },
    "AZH-106 ü": { nǚ: ["nü3", "new3"], xué: ["shüeh2", "shweh2"] },
  },
  ja: {
    "AJA-101 double consonants": { kitte: ["keet-teh", "kee-teh"], kite: ["kee-teh", "kee-teh"] },
    "AJA-102 long vowels": { tōkyō: ["toh:-kyoh:", "toh-kyoh"], sensei: ["sen-seh:", "sen-say"] },
    "AJA-104 silent u": { desu: ["deh-soo", "dess"] },
    "AJA-107 hi": { hito: ["çee-toh", "hee-toh"] },
  },
  ko: {
    "AKO-101 plain": { 달: ["dahl", "dahl"] },
    "AKO-102 airy and tense": { 탈: ["tʰahl", "tahl"], 딸: ["ttahl", "tahl"] },
    "AKO-103 ㅡ": { 음식: ["eum-sheek", "oom-sheek"] },
    "AKO-104 ㅓ": { 여자: ["yuh-jah", "yuh-jah"] },
  },
  ipa: { "ANG-001 any language": { "ʃøːn": ["shön", "shun"], "ʂɨ": ["shɨ", "shih"] } },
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

// the phrase lists of the languages written as the converter reads them; else the texts of the golden test
const LISTS = { "en-us": "en", "en-gb": "en", fr: "fr", "es-es": "es", "es-419": "es", de: "de", it: "it", "pt-br": "pt-br", "pt-pt": "pt-br", ru: "ru", ko: "ko" };
const golden = JSON.parse(readFileSync(new URL("golden.json", import.meta.url), "utf8")).filter((c) => !c.error);
const phrasesOf = (language) => (LISTS[language]
  ? read(`practice/lists/${LISTS[language]}.json`).items.filter((_, i) => i % 5 === 0)
  : golden.filter((c) => c.lang === language));
const guide = read("guide/en/index.json");

for (const language of LANGUAGES) {
  test(`anglify ${language}: phrases have no unknown sound, every letter is traced and every sound explained`, () => {
    const phrases = phrasesOf(language);
    assert.ok(phrases.length > 20, `${phrases.length} phrases`);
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

for (const { id, language } of read("practice/lists/index.json")) {
  test(`English speakers' ${id}: lessons name a guide record, phrases have an English meaning`, () => {
    for (const lesson of read(`practice/from-en/${id === "pt-br" ? "pt" : id}.json`).lessons) {
      assert.ok(guide[guideOf(language)].records[lesson.record], lesson.record);
      for (const item of lesson.items) assert.deepEqual(item.target.warnings, [], item.text);
    }
    if (id === "en") return; // needs no meaning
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
