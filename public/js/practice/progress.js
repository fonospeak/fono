// The sounds a learner keeps getting wrong, kept on this device only (S16): no audio, only counts.
// Stored as { "<language>": { "<ipa>": { ipa, slot, stress, miss, hit, last } } } under PROGRESS_KEY.

import { PASS } from "./result.js";

export const PROGRESS_KEY = "vietify.progress";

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
    if (sounds[ipa] && prob >= PASS && ipa !== weak?.ipa) sounds[ipa] = { ...sounds[ipa], hit: sounds[ipa].hit + 1, last: now };
  }
  if (weak) {
    const before = sounds[weak.ipa] ?? { ipa: weak.ipa, slot: weak.slot ?? null, stress: weak.stress ?? null, miss: 0, hit: 0 };
    sounds[weak.ipa] = { ...before, slot: before.slot ?? weak.slot ?? null, stress: before.stress ?? weak.stress ?? null, miss: before.miss + 1, last: now };
  }
  return { ...progress, [language]: sounds };
}

/** The sounds of a language most often wrong: more misses than hits, most misses first. */
export function troubleSounds(progress, language, limit = 5) {
  return Object.values(progress[language] ?? {})
    .filter((sound) => sound.miss > sound.hit)
    .sort((a, b) => b.miss - b.hit - (a.miss - a.hit) || b.last - a.last)
    .slice(0, limit);
}
