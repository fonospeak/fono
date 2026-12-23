// What each input language changes in the shared tables of sounds.js, by family. A layer has:
//   consonants, vowels   entries that replace the shared ones (same shape)
//   withR                the same for a vowel and the r after it
//   finals               consonants written otherwise at the end of a syllable
//   onsets               the groups of consonants that can begin a syllable inside a word (ANG-002)
//   shortVowels          true: a short vowel pulls the next consonant to itself (LET-ər)
//   singles              true: native writes a doubled consonant once (AIT-101)
//   markLong             true: close writes a long vowel with a colon (AJA-102)

const pairs = (first, second) => [...first].flatMap((a) => [...second].map((b) => `${a} ${b}`));
const withGlides = (onsets, glides) => [...onsets, ...onsets.flatMap((o) => glides.map((g) => `${o} ${g}`))];
const single = "pbtdkɡfvszʃʒθðxβɣmnɲlɾrʁ";

const EN_ONSETS = [
  ...pairs("pbkɡfs", "l"), ...pairs("pbtdkɡfθʃ", "ɹ"), ...pairs("s", "ptkmnwf"), ...pairs("tkɡθhv", "w"),
  ...pairs("pbtdkɡfvmnlhszθ", "j"),
  "s p l", "s p ɹ", "s t ɹ", "s k ɹ", "s k w", "s k j", "s p j", "s t j",
];
const LIQUID = [...pairs("pbkɡfv", "lr"), ...pairs("td", "r")];
const S_GROUPS = [...pairs("s", "ptkmnlf"), ...pairs("ptk", "r").map((o) => `s ${o}`), "s p l", "s k l"];
const AFFRICATES = ["ts", "dz", "tʃ", "dʒ"];

const book = { ʊ: [["uu", "oo"], ["uu", "oo"]] };

export const LAYERS = {
  en: { consonants: { x: ["kh", "k"] }, onsets: EN_ONSETS, shortVowels: true }, // loch
  es: {
    consonants: { ð: ["dh", "d"] }, // AES-102
    onsets: withGlides([...single, "tʃ", ...pairs("pbβkɡɣf", "l"), ...pairs("pbβtdðkɡɣf", "ɾ")], ["j", "w"]),
  },
  fr: {
    vowels: { e: ["ay", "ay"] }, // AFR-106
    onsets: withGlides([...single, "tʃ", "dʒ", ...pairs("pbkɡfv", "l"), ...pairs("pbtdkɡfv", "ʁ")], ["j", "w", "ɥ"]),
  },
  de: {
    consonants: { x: ["kh", "k"], r: ["rh", "r"] }, // ADE-101, ADE-103
    vowels: { ...book, e: ["ay", "ay"], ø: [["ö", "uh"], ["ö", "uh"]] }, // ADE-105, ADE-104
    onsets: [...LIQUID, ...S_GROUPS, ...pairs("ʃ", "ptmnlrv"), "ʃ p r", "ʃ t r", "ʃ p l", "ts v", "k v", "k n"],
    shortVowels: true,
  },
  it: {
    consonants: { r: "r" }, // the double one is written twice: AIT-101
    vowels: { ɔ: [["aw", "oh"], ["aw", "oh"]] }, // AIT-103
    onsets: withGlides([...single, ...AFFRICATES, "ʎ", ...LIQUID, ...S_GROUPS], ["j", "w"]),
    finals: { ŋ: "n" },
    singles: true,
  },
  pt: {
    consonants: { r: "r" },
    vowels: { e: ["ay", "ay"] }, // APT-104
    onsets: withGlides([...single, ...AFFRICATES, "ʎ", ...LIQUID], ["j", "w"]),
  },
  ru: {
    consonants: { r: "r" },
    onsets: withGlides([...single, ...AFFRICATES, "ɕ", ...LIQUID, ...S_GROUPS, ...pairs("ʃʒ", "lr"), "s v", "z n", "z d", "z v"], ["j"]),
  },
  hi: {
    consonants: { r: "r" },
    withR: { ə: ["ər", "ur"] }, // ghar: gur
    vowels: { ...book, e: ["ay", "ay"], "ɛ\u0303": ["eh", "e"] }, // AHI-104
    onsets: withGlides([...single, ...AFFRICATES, "ʈ", "ɖ", "ɽ", ...pairs("pbtdkɡ", "r")], ["j"]),
    singles: true,
  },
  zh: {
    consonants: {
      p: "b", t: "d", k: "g", pʰ: "p", tʰ: "t", kʰ: "k", // AZH-101
      tɕ: "j", tɕʰ: "ch", ɕ: "sh", ʈʂ: ["j\u0323", "j"], ʈʂʰ: ["cḥ", "ch"], ʂ: ["sḥ", "sh"], ʐ: "r", // AZH-102
      ts: "dz", tsʰ: "ts", // AZH-103
    },
    vowels: { ʊ: ["oo", "oo"] },
  },
  ja: { consonants: { ç: ["ç", "h"] }, vowels: { ɯ: ["oo", "oo"] }, finals: { ŋ: "n" }, singles: true, markLong: true }, // AJA-107, AJA-103
  ko: {
    consonants: {
      p: "b", t: "d", k: "g", tɕ: "j", // AKO-101
      pʰ: ["pʰ", "p"], tʰ: ["tʰ", "t"], kʰ: ["kʰ", "k"], tɕʰ: ["chʰ", "ch"],
      "p͈": ["pp", "p"], "t͈": ["tt", "t"], "k͈": ["kk", "k"], "t͈ɕ": ["tch", "ch"], "s͈": ["ss", "s"], "ɕ͈": ["ssh", "sh"], // AKO-102
    },
    finals: { p: "p", t: "t", k: "k" },
  },
  ipa: { onsets: [...EN_ONSETS, ...LIQUID, ...pairs("pbtdkɡfv", "ɾʁ")] },
};

const legalOnsets = new Map(Object.entries(LAYERS).map(([family, layer]) => [family, new Set(layer.onsets)]));

/** Can these consonants begin a syllable together in this language? */
export const isOnset = (sounds, family) => !sounds.length || (sounds.length === 1 ? sounds[0] !== "ŋ" : legalOnsets.get(family).has(sounds.join(" ")));
