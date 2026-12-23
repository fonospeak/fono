// The tags of each shipped phrase, one level and maybe "useful" (third column of practice/lists/*.tsv) and the filter on a list's page.

export const LEVELS = Object.freeze(["beginner", "intermediate", "advanced"]);
export const TAGS = Object.freeze(["useful", ...LEVELS]);
export const TAGS_KEY = "vietify.phraseTags"; // { "<list id>": [tags chosen] }

/** The phrases of any chosen level (every level when none is) and, with "useful" chosen, only the useful ones. */
export function filterItems(items, chosen) {
  const levels = chosen.filter((tag) => LEVELS.includes(tag));
  return items.filter(({ tags = [] }) => (!levels.length || levels.some((level) => tags.includes(level))) && (!chosen.includes("useful") || tags.includes("useful")));
}

/** [{ tag, count }] of the tags the list has; [] when there is nothing to choose between. */
export function tagCounts(items) {
  const counts = TAGS.map((tag) => ({ tag, count: filterItems(items, [tag]).length })).filter(({ count }) => count);
  return counts.length > 1 ? counts : [];
}

function readAll(store) {
  try {
    const data = JSON.parse(store.get(TAGS_KEY) ?? "{}");
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

/** The tags last chosen for a list, without those it no longer offers. */
export function readChosen(store, list) {
  const saved = Object.entries(readAll(store)).find(([id]) => id === list.id)?.[1];
  const offered = tagCounts(list.items).map(({ tag }) => tag);
  return Array.isArray(saved) ? offered.filter((tag) => saved.includes(tag)) : [];
}

/** Whether tags were ever chosen for the list; choosing none counts. */
export const hasChosen = (store, list) => Object.hasOwn(readAll(store), list.id);

export const saveChosen = (store, list, chosen) => store.set(TAGS_KEY, JSON.stringify({ ...readAll(store), [list.id]: chosen }));
