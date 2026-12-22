// The daily review: up to ten lesson items picked for the sounds that are due (progress.js), kept for the
// day on this device. Stored as { "<language>": { day, items: [{ lesson, item, ipa }], passed: [true|false|null] } }.

import { dueSounds } from "./progress.js";
import { targetPhones } from "./result.js";

export const REVIEW_KEY = "vietify.review";
const SOUNDS = 5; // two items each: a word, then a sentence

export const dayOf = (now = Date.now()) => {
  const d = new Date(now);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

/** The items to say today: for each due sound one word and one sentence that hold it, others each day. */
export function buildReview(data, progress, language, now = Date.now()) {
  const all = data.lessons.flatMap((lesson) => lesson.items.map((item, i) => ({
    lesson: lesson.id, item: i, text: item.text, single: item.target.words.length === 1, phones: targetPhones(item.target).flat(),
  })));
  const turn = Math.floor(now / 86400000);
  const used = new Set();
  const items = [];
  for (const sound of dueSounds(progress, language, now).slice(0, SOUNDS)) {
    const same = all.filter((c) => c.phones.some((p) => p.ipa === sound.ipa && (!sound.slot || p.slot === sound.slot)));
    const holds = same.length ? same : all.filter((c) => c.phones.some((p) => p.ipa === sound.ipa));
    for (const single of [true, false]) {
      const free = holds.filter((c) => c.single === single && !used.has(c.text));
      if (!free.length) continue;
      const { lesson, item, text } = free[turn % free.length];
      used.add(text);
      items.push({ lesson, item, ipa: sound.ipa });
    }
  }
  return { day: dayOf(now), items, passed: items.map(() => null) };
}

function readAll(store) {
  try {
    const all = JSON.parse(store.get(REVIEW_KEY) ?? "{}");
    return all && typeof all === "object" ? all : {};
  } catch {
    return {};
  }
}

/** Today's review: the one already started, else a new one (saved once it is changed). */
export function todaysReview(store, data, progress, language, now = Date.now()) {
  const saved = readAll(store)[language];
  const known = ({ lesson, item }) => data.lessons.find((l) => l.id === lesson)?.items[item];
  if (saved?.day === dayOf(now) && saved.items?.length && saved.items.every(known)) return saved;
  return buildReview(data, progress, language, now);
}

export function saveReview(store, language, review) {
  const { [language]: _, ...rest } = readAll(store);
  store.set(REVIEW_KEY, JSON.stringify(review ? { ...rest, [language]: review } : rest));
}
