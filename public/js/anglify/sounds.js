// The sound tables of anglify: IPA -> American English letters. Base: Wikipedia's respelling key
// (devDoc/anglify); foreign sounds: the records of userGuide/anglify/*.md, cited here by ID.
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
};

/** What a language writes otherwise than CONSONANTS. */
export const CONSONANT_OVERRIDES = {
  en: { x: ["kh", "k"] }, // loch
  es: { ð: ["dh", "d"] }, // AES-102
  fr: {},
};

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
  "ɑ\u0303": ["ah", "ah"], "ɔ\u0303": ["oh", "oh"], "ɛ\u0303": ["a", "a"], "œ\u0303": ["a", "a"], // AFR-101
};

export const VOWEL_OVERRIDES = {
  en: {},
  es: {},
  fr: { e: ["ay", "ay"], ə: [["ə", "uh"], ["ə", "u"]] }, // AFR-106
};

// a vowel and the r after it are one spelling (ANG-104)
export const WITH_R = {
  ɑ: "ar", a: "ar", æ: "arr", ɛ: "air", e: "air", ɪ: "eer", i: "eer", ɒ: "orr", ɔ: "or", o: "or", oʊ: "or",
  ʊ: "oor", u: "oor", ʌ: "urr", ə: ["ər", "er"], y: ["ür", "ewr"], ø: ["ör", "ur"], œ: ["ör", "ur"], aɪ: "ire", aʊ: "our",
};

/** Vowels that do not end an English word: they pull the next consonant into their syllable (ANG-002). */
export const CHECKED = new Set(["æ", "ɛ", "ɪ", "ɒ", "ʌ", "ʊ"]);

export const RHOTICS = new Set(["ɹ", "r", "ɾ", "ʁ"]);

const nasal = (v) => v.endsWith("\u0303");
export const isNasal = nasal;

export const VOWEL_SYMBOLS = new Set([...Object.keys(VOWELS), "aɪ", "aɪɚ", "aʊɚ"]);

/** The symbols of the parser, longest first. */
export const SYMBOLS = [...VOWEL_SYMBOLS, ...Object.keys(CONSONANTS)].sort((a, b) => b.length - a.length);

// ---- onsets: the consonants that can begin a syllable together ------------------------------
const pairs = (first, second) => [...first].flatMap((a) => [...second].map((b) => `${a} ${b}`));

const EN_ONSETS = [
  ...pairs("pbkɡfs", "l"), ...pairs("pbtdkɡfθʃ", "ɹ"), ...pairs("s", "ptkmnwf"), ...pairs("tkɡθhv", "w"),
  ...pairs("pbtdkɡfvmnlhszθ", "j"),
  "s p l", "s p ɹ", "s t ɹ", "s k ɹ", "s k w", "s k j", "s p j", "s t j",
];
const withGlides = (onsets, glides) => [...onsets, ...onsets.flatMap((o) => glides.map((g) => `${o} ${g}`))];
const single = "pbtdkɡfvszʃʒθðxβɣmnɲlɾrʁ";
const ES_ONSETS = withGlides([...single, "tʃ", ...pairs("pbβkɡɣf", "l"), ...pairs("pbβtdðkɡɣf", "ɾ")], ["j", "w"]);
const FR_ONSETS = withGlides([...single, "tʃ", "dʒ", ...pairs("pbkɡfv", "l"), ...pairs("pbtdkɡfv", "ʁ")], ["j", "w", "ɥ"]);

export const ONSETS = { en: new Set(EN_ONSETS), es: new Set(ES_ONSETS), fr: new Set(FR_ONSETS) };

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
