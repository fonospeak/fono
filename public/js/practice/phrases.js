// The phrase game without the page: when a phrase passes, which phrases come up, and the counts kept on this
// device. Stored as { "<language>": { "<phraseKey>": { pass, fail, skip, last } } } under PHRASES_KEY.

export const PHRASES_KEY = "vietify.phrases";
const OUTCOMES = ["pass", "fail", "skip"];

export const phraseKey = (text) => text.normalize("NFC").trim().replace(/\s+/gu, " ");

export function readPhrases(store) {
  try {
    const data = JSON.parse(store.get(PHRASES_KEY) ?? "{}");
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

/** The counts of a phrase, or undefined; a phrase may be "constructor". */
export const countsOf = (statsOfLanguage, text) => {
  const key = phraseKey(text);
  return statsOfLanguage && Object.hasOwn(statsOfLanguage, key) ? statsOfLanguage[key] : undefined;
};

/** Every word heard, and at most one word in five failed (so up to four words all must pass). */
export function phrasePassed(marks) {
  if (!marks.length || marks.some((mark) => mark.omitted)) return false;
  return marks.filter((mark) => !mark.pass).length <= Math.floor(marks.length / 5);
}

/** The stats after one outcome, as a new object; any other outcome (nothing heard) counts nothing. */
export function recordPhrase(stats, language, text, outcome, now = Date.now()) {
  if (!OUTCOMES.includes(outcome)) return stats;
  const key = phraseKey(text);
  const before = countsOf(stats[language], text) ?? { pass: 0, fail: 0, skip: 0 };
  return { ...stats, [language]: { ...stats[language], [key]: { ...before, [outcome]: before[outcome] + 1, last: now } } };
}

export function failRate(entry) {
  const takes = (entry?.pass ?? 0) + (entry?.fail ?? 0);
  return takes ? entry.fail / takes : null;
}

/** Up to n items, no phrase twice; the ones failed or skipped more often are more likely. */
export function pickItems(items, statsOfLanguage, n, rand = Math.random) {
  const unique = new Map(items.map((item) => [phraseKey(item.text), item]));
  const pool = [...unique.values()].map((item) => {
    const { pass = 0, fail = 0, skip = 0 } = countsOf(statsOfLanguage, item.text) ?? {};
    return { item, weight: (fail + skip + 1) / (pass + fail + skip + 2) };
  });
  const picked = [];
  while (picked.length < n && pool.length) {
    let at = rand() * pool.reduce((sum, entry) => sum + entry.weight, 0);
    let i = 0;
    while (i < pool.length - 1 && at >= pool[i].weight) at -= pool[i++].weight;
    picked.push(pool.splice(i, 1)[0].item);
  }
  return picked;
}

export function summary(entries) {
  const count = (test) => entries.filter(test).length;
  return {
    total: entries.length,
    first: count((e) => e.outcome === "pass" && !e.fails),
    later: count((e) => e.outcome === "pass" && e.fails > 0),
    skipped: count((e) => e.outcome === "skip"),
    left: count((e) => e.outcome === null),
    unpassed: entries.filter((e) => e.outcome !== "pass").map((e) => e.item),
    hardest: entries.filter((e) => e.fails > 0 || e.outcome === "skip").sort((a, b) => b.fails - a.fails).slice(0, 3).map((e) => e.item),
  };
}
