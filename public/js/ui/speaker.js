// Who the page is for: the visitor's native language, chosen once ("vietify.native") and fixed while the
// page lives (a change reloads it). Everything that differs between Vietnamese and English speakers is one
// of these records; the default, Vietnamese, changes nothing.

import { LANGUAGE_CODES } from "../core/languages.js";
import { ENGLISH_SPEAKER_STRINGS } from "./i18n-english-speaker.js";

// the languages Americans learn most first
const LANGUAGES_FOR_ENGLISH = ["es-419", "es-es", "fr", "de", "it", "pt-br", "pt-pt", "ja", "ko", "ch", "ru", "hi", "en-us", "en-gb", "ipa"];

const KEY = "vietify.native";
const ASK = "ask"; // a first visit that has not answered yet: the page is Vietnamese and asks

const SPEAKERS = {
  vi: {
    code: "vi",
    ui: null, // the interface language is the visitor's choice
    title: null, // index.html has it
    strings: {},
    languages: LANGUAGE_CODES,
    defaultLanguage: "en-us",
    options: {}, // of api.js: which letters the spelling uses
    hiddenOptions: [],
    guide: "guide/index.json",
    guideHome: "chung.html",
    addedVowel: "ơ",
    lessons: null, // practice/view.js has the files
    lists: null,
  },
  en: {
    code: "en",
    ui: "en",
    title: "Fono · Pronunciation practice for English speakers",
    strings: ENGLISH_SPEAKER_STRINGS,
    languages: LANGUAGES_FOR_ENGLISH,
    defaultLanguage: LANGUAGES_FOR_ENGLISH[0],
    // kana give doubled vowels (おばあさん obaasan), which are the long vowels of AJA-102
    options: { target: "en", "ja.long": "wapuro" },
    hiddenOptions: ["fr.r", "ja.long"], // fr.r is about the Vietnamese letters kh and g
    guide: "guide/en/index.json",
    guideHome: "en/general.html",
    addedVowel: "uh",
    lessons: { fr: "practice/from-en/fr.json", "es-es": "practice/from-en/es.json", "es-419": "practice/from-en/es.json",
      de: "practice/from-en/de.json", it: "practice/from-en/it.json", "pt-br": "practice/from-en/pt.json", ru: "practice/from-en/ru.json",
      ch: "practice/from-en/zh.json", ja: "practice/from-en/ja.json", ko: "practice/from-en/ko.json",
      "en-us": "practice/from-en/en.json", "en-gb": "practice/from-en/en.json" },
    // the shipped phrase lists carry Vietnamese titles and meanings: id -> title, and the file of the meanings
    lists: {
      fr: { title: "French phrases", meanings: "practice/meanings/en/fr.json" },
      es: { title: "Spanish phrases", meanings: "practice/meanings/en/es.json" },
      de: { title: "German phrases", meanings: "practice/meanings/en/de.json" },
      it: { title: "Italian phrases", meanings: "practice/meanings/en/it.json" },
      "pt-br": { title: "Portuguese phrases (Brazil)", meanings: "practice/meanings/en/pt-br.json" },
      ru: { title: "Russian phrases", meanings: "practice/meanings/en/ru.json" },
      zh: { title: "Mandarin phrases", meanings: "practice/meanings/en/zh.json" },
      ja: { title: "Japanese phrases", meanings: "practice/meanings/en/ja.json" },
      ko: { title: "Korean phrases", meanings: "practice/meanings/en/ko.json" },
      en: { title: "English phrases", meanings: null },
    },
  },
};

function read() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return saved;
    // someone who used the page before there was a choice speaks Vietnamese
    const known = Object.keys(localStorage).some((key) => key.startsWith("vietify."));
    localStorage.setItem(KEY, known ? "vi" : ASK);
    return known ? "vi" : ASK;
  } catch {
    return "vi"; // no storage, or not in a browser (the tests)
  }
}

const saved = read();

export const speaker = SPEAKERS[saved] ?? SPEAKERS.vi;
export const askNative = saved === ASK;

/** Remembers the native language; the page is loaded again when it changes. */
export function chooseNative(code) {
  localStorage.setItem(KEY, code);
  if (askNative) { // the language so far is the page's choice, not the visitor's; a shared link stays
    localStorage.removeItem("vietify.lang");
    if (/^#luyen=[^/]+\/@$/u.test(location.hash)) history.replaceState(null, "", location.pathname + location.search);
  }
  if (code !== speaker.code) location.reload();
}
