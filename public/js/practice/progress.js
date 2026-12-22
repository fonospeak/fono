// The sounds a learner keeps getting wrong, kept on this device only (S16): no audio, only counts.
// Stored as { "<language>": { "<ipa>": { ipa, slot, stress, miss, hit, last, box, due } } } under PROGRESS_KEY.
// `box` and `due` space the daily review (review.js): records from before it have neither and are due at once.

import { PASS } from "./result.js";

export const PROGRESS_KEY = "vietify.progress";
const DAY = 86400000;
const REST_DAYS = [1, 2, 4, 8, 16]; // after the 1st, 2nd... pass on a due day; a miss starts over

export function readProgress(store) {
  try {
    const data = JSON.parse(store.get(PROGRESS_KEY) ?? "{}");
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
}

/**
 * The progress after one take: the weakest sound (what the learner was told to fix) counts a miss;
 * a sound already listed that passes everywhere in this take counts a hit. Returns a new object.
 */
export function recordTake(progress, language, result, weak, now = Date.now()) {
  const sounds = { ...(progress[language] ?? {}) };
  const probs = new Map();
  for (const word of result?.words ?? []) {
    for (const phone of word.phones ?? []) probs.set(phone.ipa, Math.min(probs.get(phone.ipa) ?? 1, phone.prob));
  }
  for (const [ipa, prob] of probs) {
    if (sounds[ipa] && prob >= PASS && ipa !== weak?.ipa) sounds[ipa] = { ...sounds[ipa], hit: sounds[ipa].hit + 1, last: now, ...rest(sounds[ipa], now) };
  }
  if (weak) {
    const before = sounds[weak.ipa] ?? { ipa: weak.ipa, slot: weak.slot ?? null, stress: weak.stress ?? null, miss: 0, hit: 0 };
    sounds[weak.ipa] = { ...before, slot: before.slot ?? weak.slot ?? null, stress: before.stress ?? weak.stress ?? null, miss: before.miss + 1, last: now, box: 0, due: 0 };
  }
  return { ...progress, [language]: sounds };
}

/** The box and due time after a pass; passing again before it is due changes nothing. */
function rest({ box = 0, due = 0 }, now) {
  if (now < due) return { box, due };
  return { box: Math.min(box + 1, REST_DAYS.length), due: now + REST_DAYS[Math.min(box, REST_DAYS.length - 1)] * DAY };
}

/** The sounds to review now, the least settled first. */
export function dueSounds(progress, language, now = Date.now()) {
  return Object.values(progress[language] ?? {})
    .filter((sound) => (sound.due ?? 0) <= now)
    .sort((a, b) => (a.box ?? 0) - (b.box ?? 0) || b.miss - b.hit - (a.miss - a.hit) || a.last - b.last);
}

/** The sounds of a language most often wrong: more misses than hits, most misses first. */
export function troubleSounds(progress, language, limit = 5) {
  return Object.values(progress[language] ?? {})
    .filter((sound) => sound.miss > sound.hit)
    .sort((a, b) => b.miss - b.hit - (a.miss - a.hit) || b.last - a.last)
    .slice(0, limit);
}
