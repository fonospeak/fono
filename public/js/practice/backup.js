// The own lists and the phrase counts as one JSON file, and merging such a file back into this device.

import { PHRASES_KEY, readPhrases } from "./phrases.js";
import { isList, readLists, writeLists } from "./lists.js";

const FORMAT = "fono-phrases";
const VERSION = 1;
const COUNTS = ["pass", "fail", "skip"];

const isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const isEntry = (entry) => isObject(entry) && COUNTS.every((key) => Number.isInteger(entry[key]) && entry[key] >= 0);

export const backupOf = (store) => ({ format: FORMAT, version: VERSION, lists: readLists(store), phrases: readPhrases(store) });

function mergeLists(mine, theirs) {
  const byId = new Map(mine.map((list) => [list.id, list]));
  for (const list of theirs) {
    if (!isList(list) || !list.id.startsWith("my-")) continue;
    const { id, language, title, items } = list;
    byId.set(id, { id, language, title, items: items.map(({ text, vi }) => ({ text, vi })) });
  }
  return [...byId.values()];
}

/** The higher of each count and the later `last`, so the same file merged twice adds nothing. */
function mergeEntry(mine, theirs) {
  const entry = Object.fromEntries(COUNTS.map((key) => [key, Math.max(mine?.[key] ?? 0, theirs[key])]));
  const last = Math.max(...[mine?.last, theirs.last].filter(Number.isFinite));
  return Number.isFinite(last) ? { ...entry, last } : entry;
}

function mergePhrases(mine, theirs) {
  const merged = new Map(Object.entries(mine));
  for (const [language, phrases] of Object.entries(theirs)) {
    if (!isObject(phrases)) continue;
    const stats = new Map(Object.entries(merged.get(language) ?? {}));
    for (const [key, entry] of Object.entries(phrases)) {
      if (isEntry(entry)) stats.set(key, mergeEntry(stats.get(key), entry));
    }
    if (stats.size) merged.set(language, Object.fromEntries(stats));
  }
  return Object.fromEntries(merged);
}

/** "ok"; "bad" (not a backup file, nothing changed); "full" (the device did not keep all of it). */
export function mergeBackup(store, json) {
  let data;
  try { data = JSON.parse(json); } catch { return "bad"; }
  if (data?.format !== FORMAT || data.version !== VERSION || !Array.isArray(data.lists) || !isObject(data.phrases)) return "bad";
  const phrases = JSON.stringify(mergePhrases(readPhrases(store), data.phrases));
  const listsKept = writeLists(store, mergeLists(readLists(store), data.lists));
  store.set(PHRASES_KEY, phrases);
  return listsKept && store.get(PHRASES_KEY) === phrases ? "ok" : "full";
}
