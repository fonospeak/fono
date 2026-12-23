// The sound tables of anglify: IPA -> American English letters. Base: Wikipedia's respelling key
// (devDoc/anglify); foreign sounds: the records of userGuide/anglify/*.md, cited here by ID.
// What one language writes otherwise is in layers.js.
// An entry is one spelling, or a pair [close, native]: close keeps foreign distinctions,
// native has only letters and sounds of plain English.

export const CONSONANTS = {
  p: "p", b: "b", t: "t", d: "d", k: "k", ɡ: "g", f: "f", v: "v", s: "s", z: "z", h: "h",
  m: "m", n: "n", ŋ: "ng", l: "l", ɹ: "r", w: "w", j: "y",
  tʃ: "ch", dʒ: "j", ʃ: "sh", ʒ: "zh", θ: "th",
  ð: ["dh", "th"], // AEN-101
  x: ["kh", "h"], // AES-101
  ɲ: "ny", // ANG-105
  ɾ: "r", r: ["rr", "r"], // AES-103
  β: ["bh", "b"], ɣ: ["gh", "g"], // AES-102
  ʁ: ["rh", "r"], // AFR-103
  ɥ: ["ü", "w"], // AFR-104
  ts: "ts", dz: "dz",
  ç: ["ç", "sh"], // ADE-102
  tɕ: "ch", dʑ: "j", ɕ: "sh", ʑ: "zh", ʈʂ: "ch", ʂ: "sh", ʐ: "zh",
  ʎ: "ly", ʝ: "y", ɫ: "l", ɭ: "l", ʋ: "v", ɸ: "f", q: "k", ɻ: "r", ʔ: "",
  ʈ: ["ṭ", "t"], ɖ: ["ḍ", "d"], ɽ: ["ṛ", "r"], ɳ: "n", // AHI-102
};

/** Signs after a consonant that only close writes: a soft consonant (ARU-103), a puff of air (AHI-101). */
export const MODIFIERS = { ʲ: "ʸ", ʰ: "ʰ", ʱ: "ʰ" };

// vowel -> [syllable ends in it, a consonant follows]; each may be a [close, native] pair
export const VOWELS = {
  æ: ["a", "a"], ɛ: ["eh", "e"], ɪ: ["ih", "i"], ɒ: ["o", "o"],
  ʌ: ["uh", "u"], ʊ: [["uu", "oo"], ["uu", "oo"]], // AEN-103
  ə: [["ə", "uh"], ["ə", "u"]], ɚ: [["ər", "er"], ["ər", "er"]], ɝ: ["ur", "ur"], // AEN-102
  i: ["ee", "ee"], u: ["oo", "oo"], ɑ: ["ah", "ah"], ɔ: ["aw", "aw"],
  eɪ: ["ay", "ay"], oʊ: ["oh", "oh"], ɔɪ: ["oy", "oy"], aʊ: ["ow", "ow"],
  a: ["ah", "ah"], e: ["eh", "e"], o: ["oh", "oh"],
  y: [["ü", "ew"], ["ü", "ew"]], // AFR-104
  ø: [["ö", "uh"], ["ö", "u"]], œ: [["ö", "uh"], ["ö", "u"]], // AFR-105
  ɨ: [["ɨ", "ih"], ["ɨ", "i"]], ɯ: [["eu", "oo"], ["eu", "oo"]], // ARU-102, AKO-103
  "ɑ\u0303": ["ah", "ah"], "ɔ\u0303": ["oh", "oh"], "ɛ\u0303": ["a", "a"], "œ\u0303": ["a", "a"], // AFR-101
  "a\u0303": ["ah", "ah"], "e\u0303": ["ay", "ay"], "i\u0303": ["ee", "ee"], "o\u0303": ["oh", "oh"], "u\u0303": ["oo", "oo"], "ə\u0303": ["ah", "ah"],
  "aʊ\u0303": ["ow", "ow"], "aɪ\u0303": ["y", "y"], "eɪ\u0303": ["ay", "ay"], "ɔɪ\u0303": ["oy", "oy"], // APT-101
};

// a vowel and the r after it are one spelling (ANG-104)
export const WITH_R = {
  ɑ: "ar", a: "ar", æ: "arr", ɛ: "air", e: "air", ɪ: "eer", i: "eer", ɒ: "orr", ɔ: "or", o: "or", oʊ: "or",
  ʊ: "oor", u: "oor", ʌ: "urr", ə: ["ər", "er"], y: ["ür", "ewr"], ø: ["ör", "ur"], œ: ["ör", "ur"], ɨ: ["ɨr", "eer"], aɪ: "ire", aʊ: "our",
};

/** Vowels that do not end an English word: they pull the next consonant into their syllable (ANG-002). */
export const CHECKED = new Set(["æ", "ɛ", "ɪ", "ɒ", "ʌ", "ʊ", "œ"]);

export const RHOTICS = new Set(["ɹ", "r", "ɾ", "ʁ"]);

const nasal = (v) => v.endsWith("\u0303");
export const isNasal = nasal;

export const VOWEL_SYMBOLS = new Set([...Object.keys(VOWELS), "aɪ", "aɪɚ", "aʊɚ"]);

/** The symbols of the parser, longest first. */
export const SYMBOLS = [...VOWEL_SYMBOLS, ...Object.keys(CONSONANTS)].sort((a, b) => b.length - a.length);

// ---- syllables that read as another word (ANG-103) ------------------------------------------
// ow as in "cow" would be read as in "low"
export const OW_WORDS = new Set("low blow blown bowl flow flown glow grow grown growth mow mown own row show slow snow sow sown stow strow throw thrown tow trow crow krow know".split(" "));
/** Easy: the book vowel in the words where its usual letter is u, not oo (AEN-103). */
export const BOOK_AS_U = new Set(["l", "ʃ", "tʃ"]);

/** Whole syllable -> what to write instead. */
export const MISREAD = {
  blood: "bloohd", flood: "floohd", good: "goohd", hood: "hoohd", stood: "stoohd", wood: "woohd", foot: "fooht", soot: "sooht",
  book: "boohk", cook: "koohk", hook: "hoohk", look: "loohk", took: "toohk", rook: "roohk", brook: "broohk", crook: "kroohk", nook: "noohk",
  word: "wawrd", work: "wawrk", worm: "wawrm", worth: "wawrth",
  war: "wahr", warm: "wahrm", warn: "wahrn", ward: "wahrd", wart: "wahrt", warp: "wahrp",
  door: "doohr", floor: "floohr",
  put: "putt", sew: "soo", sewn: "soon",
};
/** The same for the book vowel, which good and look do stand for. */
export const MISREAD_BOOK = { door: "doohr", floor: "floohr", poot: "put", wull: "wool" };
