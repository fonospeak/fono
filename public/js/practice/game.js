// "Bộ câu": the learner picks a phrase list and a number of phrases, then says each one until it passes
// (phrases.js#phrasePassed) or skips it. The mic, the map and the scores are the practice panel's (view.js#panel).
// Routes: lesson "@new" is the editor, "@<list id>" a list, with an item the place in the running session.

import { SCORER_LANGUAGE } from "./scorer.js";
import { PHRASES_KEY, countsOf, failRate, phraseKey, phrasePassed, pickItems, readPhrases, recordPhrase, summary } from "./phrases.js";
import { boxText, deleteList, newListId, parseList, readLists, saveList } from "./lists.js";
import { backupOf, mergeBackup } from "./backup.js";
import { canTranslate, translateTexts } from "../translate.js";
import { openShipped, shippedLists } from "./shipped.js";
import { filterItems, readChosen, saveChosen, tagCounts } from "./tags.js";

const COUNTS = [5, 10, 20];
const LONG_WORDS = 20; // more than a take can hold (recorder.js#takeSeconds)
const PREVIEW = 5;
const MEANING_KEY = "vietify.meaning";

export const isGameRoute = (lesson) => Boolean(lesson?.startsWith("@"));

/**
 * `deps`: host (view.js#createPractice), el (makes a node), go(route), panel(lesson, index, language, run),
 * targetFor(language, text) → a target already built or null, ownLists(language) → whether typed phrases can be scored.
 */
export function createGame({ host, el, go, panel, targetFor, ownLists }) {
  const { t, store } = host;
  let session = null; // { listId, language, title, entries: [{ item, fails, outcome }] }; a reload ends it

  const judge = (language) => SCORER_LANGUAGE[language]; // en-us and en-gb are one judge: they share lists and counts
  const statsOf = (language) => readPhrases(store)[judge(language)] ?? {};
  const listsFor = (language) => readLists(store).filter((list) => judge(list.language) === judge(language));
  const record = (language, item, outcome) => store.set(PHRASES_KEY, JSON.stringify(recordPhrase(readPhrases(store), judge(language), item.text, outcome)));

  const button = (textContent, onClick, className = "btn") => {
    const node = el("button", { type: "button", className, textContent });
    node.addEventListener("click", onClick);
    return node;
  };
  const backTo = (language, label = t("practice_all_lessons"), lesson = null) => button(`‹ ${label}`, () => go({ language, lesson }), "linkish");

  /** What section and view show of the shipped lists, loaded before the page is drawn. */
  async function load(language, lesson) {
    const id = isGameRoute(lesson) ? lesson.slice(1).replace(/:edit$/u, "") : "new";
    const asked = id !== "new" && !id.startsWith("my-"); // "my-...": the learner's own (lists.js#newListId)
    const [index, opened] = await Promise.all([shippedLists(language), asked ? openShipped(id) : null]);
    return { index, opened, failed: asked && !opened };
  }

  /** The lists of a language, on its page above the lessons. */
  function section(language, shipped) {
    const box = el("section", { className: "pr-game" }, el("h3", { textContent: t("game_title") }), el("p", { className: "muted", textContent: t("game_intro") }));
    const row = el("div", { className: "pr-item-row" });
    const own = listsFor(language).map((list) => ({ ...list, count: list.items.length }));
    for (const list of [...shipped.index, ...own]) {
      const open = button(`${list.title} (${list.count})`, () => go({ language, lesson: `@${list.id}` }));
      open.dataset.list = list.id;
      row.append(open);
    }
    if (ownLists(language)) {
      const add = button(`+ ${t("game_add")}`, () => go({ language, lesson: "@new" }));
      add.dataset.list = "new";
      row.append(add);
    }
    box.append(row);
    if (!ownLists(language)) box.append(el("p", { className: "muted", textContent: t("game_no_own") }));
    box.append(...backupControls(language, box, shipped));
    return box;
  }

  /** "Sao lưu" downloads the own lists and the counts; "Khôi phục" merges such a file and redraws `box`. */
  function backupControls(language, box, shipped) {
    const file = el("input", { type: "file", accept: ".json,application/json", hidden: true });
    const download = button(t("game_backup"), () => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(backupOf(store))], { type: "application/json" }));
      el("a", { href: url, download: "fono-phrases.json" }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000); // some browsers start the download late
    });
    download.dataset.game = "backup";
    const restore = button(t("game_restore"), () => file.click());
    file.addEventListener("change", async () => {
      if (!file.files[0]) return;
      const outcome = mergeBackup(store, await file.files[0].text());
      if (outcome !== "bad") session = null; // its phrases may have been replaced
      const next = section(language, shipped);
      next.append(el("p", { className: outcome === "ok" ? "muted" : "pr-warn", role: "status", textContent: t(`game_restore_${outcome}`) }));
      box.replaceWith(next);
    });
    return [el("div", { className: "pr-item-row" }, download, restore, file), el("p", { className: "muted", textContent: t("game_backup_hint") })];
  }

  /** The page of a game route. */
  function view(language, lesson, item, shipped) {
    const id = lesson.slice(1);
    if (id === "new") return ownLists(language) ? editor(language) : section(language, shipped);
    const editing = id.endsWith(":edit");
    const list = listsFor(language).find((l) => l.id === (editing ? id.slice(0, -":edit".length) : id))
      ?? (shipped.opened && judge(shipped.opened.language) === judge(language) ? shipped.opened : null);
    if (!list) return shipped.failed ? unloaded(language) : section(language, shipped);
    if (editing) return list.id.startsWith("my-") ? editor(language, list) : listPage(list, language);
    const running = session?.listId === id && judge(session.language) === judge(language);
    if (item == null || !running) return listPage(list, language);
    return item < session.entries.length ? play(list, language, item) : end(list, language);
  }

  function unloaded(language) {
    return el("article", { className: "result pr-panel" }, backTo(language), el("p", { className: "pr-warn", role: "status", textContent: t("game_load_failed") }));
  }

  function start(list, language, items) {
    session = { listId: list.id, language, entries: items.map((item) => ({ item, fails: 0, outcome: null })) };
    go({ language, lesson: `@${list.id}`, item: 0 });
  }

  function listPage(list, language) {
    const stats = statsOf(language);
    const box = el("article", { className: "result pr-panel pr-game-list" }, backTo(language), el("h3", { textContent: list.title }));
    if (list.source) box.append(el("p", { className: "muted", textContent: t("game_source", { source: list.source }) }));
    let chosen = readChosen(store, list);
    let wanted = 10;
    const tags = el("div", { className: "pr-tags", role: "group", ariaLabel: t("game_tags") });
    const setup = el("div", { className: "pr-game-start" });
    const table = el("ul", { className: "pr-phrases" });
    const choose = (next) => {
      chosen = next;
      saveChosen(store, list, chosen);
      draw();
    };
    const drawTags = () => {
      const focused = tags.contains(document.activeElement) ? document.activeElement.dataset.tag : null;
      const offered = tagCounts(list.items);
      tags.hidden = !offered.length;
      tags.replaceChildren(el("span", { textContent: t("game_tags") }), ...offered.map(({ tag, count }) => {
        const on = chosen.includes(tag);
        const chip = button(`${t(`tag_${tag}`)} (${count})`, () => choose(on ? chosen.filter((other) => other !== tag) : [...chosen, tag]), "pr-tag");
        chip.dataset.tag = tag;
        chip.setAttribute("aria-pressed", String(on));
        return chip;
      }));
      if (chosen.length) {
        const clear = button(t("game_tags_clear"), () => choose([]), "linkish");
        clear.dataset.game = "clear-tags";
        tags.append(clear);
      }
      if (focused) tags.querySelector(`[data-tag="${focused}"]`)?.focus();
    };
    const drawSetup = (pool) => {
      const total = pool.length;
      const counts = [...COUNTS.filter((n) => n < total), total];
      let count = counts.includes(wanted) ? wanted : total;
      const group = el("div", { className: "seg", role: "group", ariaLabel: t("game_count") });
      for (const n of counts) {
        const node = button(n === total ? t("game_all", { n }) : String(n), () => {
          count = wanted = n;
          for (const other of group.children) other.setAttribute("aria-pressed", String(other === node));
        }, "");
        node.dataset.count = n;
        node.setAttribute("aria-pressed", String(n === count));
        group.append(node);
      }
      const begin = button(t("game_start"), () => start(list, language, pickItems(pool, stats, count)), "btn primary");
      begin.dataset.game = "start";
      setup.replaceChildren(el("span", { textContent: t("game_count") }), group, begin);
    };
    const draw = () => {
      const pool = filterItems(list.items, chosen);
      drawTags();
      drawSetup(pool);
      const rows = pool.map((item) => ({ item, entry: countsOf(stats, item.text) }))
        .sort((a, b) => (failRate(b.entry) ?? -1) - (failRate(a.entry) ?? -1));
      table.replaceChildren(...rows.map(({ item, entry }) => el("li", {}, el("b", { textContent: item.text }), item.vi ? el("span", { className: "muted", textContent: item.vi }) : null,
        el("small", { className: "muted", textContent: countsText(entry) }))));
    };
    draw();
    box.append(tags, setup, el("h4", { textContent: t("game_phrases") }), table);
    if (list.id.startsWith("my-")) box.append(ownControls(list, language));
    return box;
  }

  /** "Sửa" and "Xoá" of an own list; deleting is asked once, in the page. */
  function ownControls(list, language) {
    const row = el("div", { className: "pr-item-row" });
    const named = (name, textContent, onClick, className) => {
      const node = button(textContent, onClick, className);
      node.dataset.game = name;
      return node;
    };
    const offer = () => row.replaceChildren(
      named("edit", t("game_edit_button"), () => go({ language, lesson: `@${list.id}:edit` })),
      named("delete", t("game_delete"), ask, "btn pr-danger"),
    );
    const ask = () => row.replaceChildren(
      el("p", { textContent: t("game_delete_ask") }),
      named("delete-yes", t("game_delete_yes"), () => {
        if (!deleteList(store, list.id)) { row.append(el("p", { className: "pr-warn", role: "status", textContent: t("game_delete_failed") })); return; }
        if (session?.listId === list.id) session = null;
        go({ language });
      }, "btn pr-danger"),
      named("delete-no", t("game_delete_no"), offer),
    );
    offer();
    return row;
  }

  function countsText(entry) {
    const takes = (entry?.pass ?? 0) + (entry?.fail ?? 0);
    return [
      takes ? t("game_failed", { fail: entry.fail, takes }) : null,
      entry?.skip ? t("game_skipped", { n: entry.skip }) : null,
    ].filter(Boolean).join(" · ") || t("game_unsaid");
  }

  /** One phrase: the practice panel, with the way on closed until the phrase passes. */
  function play(list, language, at) {
    const { entries } = session;
    const entry = entries[at];
    const { item } = entry;
    item.target ??= targetFor(language, item.text);
    let passed = false;
    const verdict = el("p", { className: "pr-verdict", role: "status" });
    const onward = () => go({ language, lesson: `@${list.id}`, item: at + 1 });
    const skip = button(`${t("review_skip")} ›`, () => {
      if (passed) { run.next(); return; }
      entry.outcome = "skip";
      record(language, item, "skip");
      onward();
    }, "linkish");
    skip.dataset.game = "skip";
    const run = {
      row: item.vi ? meaning(item.vi) : null,
      backTo: () => go({ language, lesson: `@${list.id}` }),
      save(result, marks) {
        if (entry.outcome === "pass") return; // said again after it passed: practice, not a new try
        if (phrasePassed(marks)) entry.outcome = "pass";
        else entry.fails += 1;
        record(language, item, entry.outcome ?? "fail");
      },
      canNext(marks) {
        passed = entry.outcome === "pass" || phrasePassed(marks);
        verdict.textContent = t(passed ? "game_passed" : "game_not_yet");
        verdict.className = `pr-verdict ${passed ? "ok" : "bad"}`;
        skip.textContent = `${t(passed ? "review_next" : "review_skip")} ›`; // stays: a later take that is not heard has no Next of its own
        return passed;
      },
      next() {
        entry.outcome ??= "pass"; // the failed take passed at an easier Mức chấm (P5-A); its count stays a fail
        onward();
      },
    };
    const lesson = { id: `@${list.id}/${item.text}`, record: null, title: { vi: list.title, en: list.title }, items: [item] };
    const head = el("div", { className: "pr-review" }, el("p", { textContent: t("game_at", { n: at + 1, total: entries.length }) }), verdict, skip);
    return el("div", { className: "pr-play" }, head, panel(lesson, 0, language, run));
  }

  function meaning(vi) {
    const text = el("span", { lang: "vi", textContent: vi });
    const toggle = button("", () => { store.set(MEANING_KEY, store.get(MEANING_KEY) === "0" ? "1" : "0"); draw(); }, "linkish");
    const draw = () => {
      text.hidden = store.get(MEANING_KEY) === "0";
      toggle.textContent = t(text.hidden ? "game_show_meaning" : "game_hide_meaning");
    };
    draw();
    return el("p", { className: "pr-meaning" }, text, toggle);
  }

  function end(list, language) {
    const { entries } = session;
    const sum = summary(entries);
    const box = el("article", { className: "result pr-panel pr-game-end" }, el("h3", { textContent: t("game_end") }));
    const marks = el("ul", { className: "pr-marks" });
    for (const [key, state] of [["first", "ok"], ["later", "ok"], ["skipped", "bad"], ["left", "unsure"]]) {
      if (!sum[key]) continue;
      const node = el("li", { className: `pr-score ${state}` }, el("b", { textContent: String(sum[key]) }), el("small", { textContent: t(key === "skipped" ? "review_skip" : `game_${key}`) }));
      node.dataset.sum = key;
      marks.append(node);
    }
    box.append(marks);
    if (sum.hardest.length) {
      box.append(el("h4", { textContent: t("game_hardest") }), el("ul", { className: "pr-phrases" }, ...sum.hardest.map((item) => el("li", {},
        el("b", { textContent: item.text }), item.vi ? el("span", { className: "muted", textContent: item.vi }) : null))));
    }
    const row = el("div", { className: "pr-replay" });
    if (sum.unpassed.length) row.append(button(t("game_retry", { n: sum.unpassed.length }), () => start(list, language, sum.unpassed), "btn primary"));
    row.append(button(t("game_more"), () => go({ language, lesson: `@${list.id}` }), sum.unpassed.length ? "btn" : "btn primary"), button(t("practice_all_lessons"), () => go({ language })));
    box.append(row);
    return box;
  }

  /** Paste or open a list; `list` is the one to change, null for a new one. */
  function editor(language, list = null) {
    const back = list ? backTo(language, list.title, `@${list.id}`) : backTo(language);
    const box = el("article", { className: "result pr-panel pr-editor" }, back, el("h3", { textContent: t(list ? "game_edit" : "game_add") }));
    const title = el("input", { type: "text", maxLength: 60, value: list?.title ?? "" });
    const text = el("textarea", { rows: 8, spellcheck: false, placeholder: t("game_paste_example"), value: list ? boxText(list.items) : "" });
    const file = el("input", { type: "file", accept: ".txt,.tsv,.csv,text/plain", hidden: true });
    const swap = el("input", { type: "checkbox" });
    const preview = el("div", { className: "pr-preview", role: "status" });
    const problem = el("p", { className: "pr-warn", hidden: true });
    let parsed = null;
    const save = button(t("game_save"), () => {
      const next = { id: list?.id ?? newListId(), language: list?.language ?? language, title: title.value.trim() || parsed.title || t("game_untitled"), items: parsed.items };
      if (saveList(store, next)) {
        if (session?.listId === next.id) session = null; // the round held the old phrases
        go({ language, lesson: `@${next.id}` });
      } else { problem.textContent = t("game_no_room"); problem.hidden = false; }
    }, "btn primary");
    save.dataset.game = "save";
    const draw = () => {
      parsed = parseList(text.value, { swap: swap.checked });
      const { items, dropped } = parsed;
      save.disabled = !items.length;
      preview.replaceChildren();
      if (!items.length) return;
      const long = items.filter((item) => item.text.split(/\s+/u).length > LONG_WORDS).length;
      const notes = [t("game_found", { n: items.length }), ...["repeated", "long", "over"].filter((k) => dropped[k]).map((k) => t(`game_dropped_${k}`, { n: dropped[k] })), long ? t("game_long", { n: long }) : null];
      preview.append(el("p", { textContent: notes.filter(Boolean).join(" ") }), el("ul", { className: "pr-phrases" }, ...items.slice(0, PREVIEW).map((item) => el("li", {},
        el("b", { textContent: item.text }), el("span", { className: "muted", textContent: item.vi || t("game_no_meaning") })))));
      const bare = items.filter((item) => !item.vi && canTranslate(list?.language ?? language, item.text));
      if (bare.length) preview.append(fill(bare));
    };
    /** The button that fills the missing meanings into the box, so saving keeps them. */
    const fill = (bare) => {
      const failed = el("p", { className: "pr-warn", textContent: t("translate_failed"), hidden: true });
      const node = button(t("game_translate", { n: bare.length }), async () => {
        const source = text.value;
        const swapped = swap.checked;
        const { items, title: found } = parsed;
        const changed = () => text.value !== source || swap.checked !== swapped;
        node.disabled = true;
        failed.hidden = true;
        try {
          const out = await translateTexts(bare.map((item) => item.text), { language: list?.language ?? language, target: "vi" });
          if (changed()) return; // the answer is for a text that is gone
          const meanings = new Map(bare.map((item, i) => [item.text, phraseKey(out[i])]));
          title.value ||= found.slice(0, 60); // the rewritten box has no title line
          text.value = boxText(items.map((item) => ({ text: item.text, vi: item.vi || (meanings.get(item.text) ?? "") })));
          swap.checked = false; // the box now has the phrase first
          draw();
        } catch {
          node.disabled = false;
          failed.hidden = false;
        }
      });
      node.dataset.game = "translate";
      return el("div", { className: "pr-translate" }, node, el("p", { className: "muted", textContent: t("translate_note") }), failed);
    };
    text.addEventListener("input", draw);
    swap.addEventListener("change", draw);
    file.addEventListener("change", async () => {
      if (!file.files[0]) return;
      text.value = await file.files[0].text();
      title.value ||= parseList(text.value).title || file.files[0].name.replace(/\.[^.]*$/u, "").slice(0, 60);
      draw();
    });
    box.append(
      el("label", { className: "field" }, el("span", { textContent: t("game_name") }), title),
      el("label", { className: "field" }, el("span", { textContent: t("game_paste") }), text),
      el("p", { className: "muted", textContent: t("game_paste_hint") }),
      el("div", { className: "pr-item-row" }, button(t("game_file"), () => file.click()), file, el("label", {}, swap, ` ${t("game_swap")}`)),
      preview, problem, el("div", { className: "pr-item-row" }, save),
    );
    draw();
    return box;
  }

  return { load, section, view };
}
