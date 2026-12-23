// "Bộ câu": the learner picks a phrase list and a number of phrases, then says each one until it passes
// (phrases.js#phrasePassed) or skips it. The mic, the map and the scores are the practice panel's (view.js#panel).
// Routes: lesson "@" is the home, "@new" the editor, "@<list id>" a list, with an item the place in the running session.

import { SCORER_LANGUAGE } from "./scorer.js";
import { PHRASES_KEY, countsOf, failRate, phraseKey, phrasePassed, pickItems, readPhrases, recordPhrase, summary } from "./phrases.js";
import { boxText, deleteList, newListId, parseList, readLists, saveList } from "./lists.js";
import { backupOf, mergeBackup } from "./backup.js";
import { canTranslate, translateTexts } from "../translate.js";
import { speaker } from "../ui/speaker.js";
import { openShipped, shippedLists } from "./shipped.js";
import { filterItems, hasChosen, readChosen, saveChosen, tagCounts } from "./tags.js";

const COUNTS = [5, 10, 20];
const LONG_WORDS = 20; // more than a take can hold (recorder.js#takeSeconds)
const PREVIEW = 5;
const MEANING_KEY = "vietify.meaning"; // "1": shown
const COUNT_KEY = "vietify.phraseCount"; // the round length last chosen: a number or "all"
const MAX_DOTS = 20;

export const isGameRoute = (lesson) => Boolean(lesson?.startsWith("@"));

/**
 * `deps`: host (view.js#createPractice), el (makes a node), fold(name, summary, ...children) → <details>, go(route), panel(lesson, index, language, run),
 * targetFor(language, text) → a target already built or null, ownLists(language) → whether typed phrases can be scored.
 */
export function createGame({ host, el, fold, go, panel, targetFor, ownLists }) {
  const { t, store } = host;
  let session = null; // { listId, language, title, entries: [{ item, fails, outcome }] }; a reload ends it
  let keys = null; // the AbortController of the shown phrase's key listener

  const judge = (language) => SCORER_LANGUAGE[language]; // en-us and en-gb are one judge: they share lists and counts
  const statsOf = (language) => readPhrases(store)[judge(language)] ?? {};
  const listsFor = (language) => readLists(store).filter((list) => judge(list.language) === judge(language));
  const record = (language, item, outcome) => store.set(PHRASES_KEY, JSON.stringify(recordPhrase(readPhrases(store), judge(language), item.text, outcome)));

  const button = (textContent, onClick, className = "btn") => {
    const node = el("button", { type: "button", className, textContent });
    node.addEventListener("click", onClick);
    return node;
  };
  const backTo = (language, label = t("game_title"), lesson = "@") => button(`‹ ${label}`, () => go({ language, lesson }), "linkish");

  /** What section and view show of the shipped lists, loaded before the page is drawn. */
  async function load(language, lesson) {
    const id = isGameRoute(lesson) ? lesson.slice(1).replace(/:edit$/u, "") : "";
    const asked = Boolean(id) && id !== "new" && !id.startsWith("my-"); // "my-...": the learner's own (lists.js#newListId)
    const [index, opened] = await Promise.all([shippedLists(language), asked ? openShipped(id) : null]);
    return { index, opened, failed: asked && !opened };
  }

  const wantedCount = () => (store.get(COUNT_KEY) === "all" ? Infinity : Number(store.get(COUNT_KEY)) || 10);
  const passedIn = (stats) => Object.values(stats).filter((entry) => entry.pass > 0).length;

  /** The home of the phrase lists: a card that starts a round of a shipped list at once, then the learner's own lists. */
  function home(language, shipped) {
    const box = el("section", { className: "pr-game" }, ...shipped.index.map((entry) => hero(entry, language)));
    const own = el("div", { className: "pr-own" });
    for (const list of listsFor(language)) {
      const open = button("", () => go({ language, lesson: `@${list.id}` }), "pr-lesson pr-own-list");
      open.append(el("b", { textContent: list.title }), el("small", { className: "muted", textContent: `${list.items.length} ›` }));
      open.dataset.list = list.id;
      own.append(open);
    }
    if (ownLists(language)) {
      const add = button(`+ ${t("game_add")}`, () => go({ language, lesson: "@new" }), "pr-lesson pr-own-list");
      add.dataset.list = "new";
      own.append(add);
    } else if (shipped.index.length) own.append(el("p", { className: "muted", textContent: t("game_no_own") }));
    else own.append(el("p", { className: "muted", textContent: t("practice_none") }));
    box.append(own, backupControls(language, box, shipped));
    return box;
  }

  /** The card of a shipped list. The list is large: it is downloaded by the first tap on start or on "Tùy chỉnh", never before. */
  function hero(entry, language) {
    const passed = passedIn(statsOf(language));
    const problem = el("p", { className: "pr-warn", role: "status", hidden: true });
    const label = () => { begin.textContent = wantedCount() === Infinity ? t("game_start") : t("game_quick", { n: wantedCount() }); };
    const opened = async () => {
      problem.hidden = true;
      const list = await openShipped(entry.id);
      if (!list) { problem.textContent = t("game_load_failed"); problem.hidden = false; return null; }
      // a beginner's first round is not a mix of all levels; the chip under "Tùy chỉnh" shows it and takes it off
      if (!hasChosen(store, list) && !Object.keys(statsOf(language)).length && tagCounts(list.items).some(({ tag }) => tag === "beginner")) saveChosen(store, list, ["beginner"]);
      return list;
    };
    const begin = button("", async () => {
      begin.disabled = true;
      begin.textContent = t("game_loading");
      const list = await opened();
      if (!begin.isConnected) return;
      begin.disabled = false;
      label();
      if (list) startChosen(list, language, readChosen(store, list));
    }, "btn primary pr-go");
    begin.dataset.game = "quick";
    label();
    const setup = el("div", { className: "pr-setup" });
    const customize = el("details", { className: "pr-fold" }, el("summary", { textContent: t("game_customize") }), setup);
    customize.dataset.fold = "customize";
    customize.addEventListener("toggle", async () => {
      if (!customize.open || setup.childElementCount) return;
      setup.replaceChildren(el("p", { className: "muted", role: "status", textContent: t("game_loading") }));
      const list = await opened();
      if (!list) { setup.replaceChildren(); customize.open = false; return; }
      const all = button(`${t("game_phrases")} (${list.items.length}) ›`, () => go({ language, lesson: `@${entry.id}` }), "linkish");
      all.dataset.list = entry.id;
      setup.replaceChildren(...chooser(list, label).nodes, all);
    });
    return el("article", { className: "pr-hero" }, el("h2", { textContent: entry.title }), el("p", { textContent: t("game_intro") }), begin, problem,
      el("div", { className: "pr-hero-foot" }, passed ? el("p", { className: "pr-seen", textContent: t("game_seen", { n: passed }) }) : null, customize));
  }

  const startChosen = (list, language, chosen) => {
    const pool = filterItems(list.items, chosen);
    start(list, language, pickItems(pool, statsOf(language), Math.min(wantedCount(), pool.length)));
  };

  /** One button downloads the own lists and the counts, the other merges such a file and redraws `page`. */
  function backupControls(language, page, shipped) {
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
      const next = home(language, shipped);
      next.append(el("p", { className: outcome === "ok" ? "muted" : "pr-warn", role: "status", textContent: t(`game_restore_${outcome}`) }));
      page.replaceWith(next);
    });
    const box = el("details", { className: "pr-fold pr-backup" }, el("summary", { textContent: `${t("game_backup")} · ${t("game_restore")}` }),
      el("div", { className: "pr-item-row" }, download, restore, file), el("p", { className: "muted", textContent: t("game_backup_hint") }));
    box.dataset.fold = "backup";
    return box;
  }

  /** The page of a game route. */
  function view(language, lesson, item, shipped) {
    const id = lesson.slice(1);
    if (id === "new") return ownLists(language) ? editor(language) : home(language, shipped);
    const editing = id.endsWith(":edit");
    if (!id) return home(language, shipped);
    const list = listsFor(language).find((l) => l.id === (editing ? id.slice(0, -":edit".length) : id))
      ?? (shipped.opened && judge(shipped.opened.language) === judge(language) ? shipped.opened : null);
    if (!list) return shipped.failed ? unloaded(language) : home(language, shipped);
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
    const table = el("ul", { className: "pr-phrases" });
    const known = list.items.filter((item) => countsOf(stats, item.text)?.pass).length;
    const draw = () => table.replaceChildren(...filterItems(list.items, choice.chosen()).map((item) => ({ item, entry: countsOf(stats, item.text) }))
      .sort((a, b) => (failRate(b.entry) ?? -1) - (failRate(a.entry) ?? -1))
      .map(({ item, entry }) => el("li", {}, el("b", { textContent: item.text }), item.vi ? el("span", { className: "muted", textContent: item.vi }) : null,
        el("small", { className: "muted", textContent: countsText(entry) }))));
    const choice = chooser(list, draw);
    const begin = button(t("game_start"), () => startChosen(list, language, choice.chosen()), "btn primary pr-go");
    begin.dataset.game = "start";
    draw();
    if (known) box.append(el("div", { className: "pr-known" }, el("progress", { max: list.items.length, value: known, ariaLabel: t("game_seen", { n: known }) }), el("small", { className: "muted", textContent: `${t("game_seen", { n: known })} / ${list.items.length}` })));
    box.append(...choice.nodes, begin, el("h4", { textContent: t("game_phrases") }), table);
    if (list.source) box.append(el("p", { className: "muted pr-credit", textContent: t("game_source", { source: list.source }) }));
    if (list.id.startsWith("my-")) box.append(ownControls(list, language));
    return box;
  }

  /** The level filter and the round length of a list, both remembered: { nodes, chosen() }. `changed` runs after each choice. */
  function chooser(list, changed) {
    let chosen = readChosen(store, list);
    const tags = el("div", { className: "pr-tags", role: "group", ariaLabel: t("game_tags") });
    const counts = el("div", { className: "pr-game-start" });
    const choose = (next) => {
      chosen = next;
      saveChosen(store, list, chosen);
      draw();
      changed();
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
    const drawCounts = () => {
      const total = filterItems(list.items, chosen).length;
      const offered = [...COUNTS.filter((n) => n < total), total];
      const group = el("div", { className: "seg", role: "group", ariaLabel: t("game_count") });
      const wanted = Math.min(wantedCount(), total);
      for (const n of offered) {
        const node = button(n === total ? t("game_all", { n }) : String(n), () => {
          store.set(COUNT_KEY, n === total ? "all" : String(n));
          for (const other of group.children) other.setAttribute("aria-pressed", String(other === node));
          changed();
        }, "");
        node.dataset.count = n;
        node.setAttribute("aria-pressed", String(n === wanted));
        group.append(node);
      }
      counts.replaceChildren(el("span", { textContent: t("game_count") }), group);
    };
    const draw = () => { drawTags(); drawCounts(); };
    draw();
    return { nodes: [tags, counts], chosen: () => chosen };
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
        go({ language, lesson: "@" });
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
    const leave = button("✕", () => go({ language, lesson: "@" }), "pr-leave");
    leave.title = leave.ariaLabel = t("game_leave");
    const run = {
      layout: "stage",
      head: el("div", { className: "pr-round" }, leave, dots(entries, at), el("p", { textContent: t("game_at", { n: at + 1, total: entries.length }) })),
      verdict,
      foot: skip,
      row: item.vi ? meaning(item.vi) : null,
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
    const shown = el("div", { className: "pr-play" }, panel(lesson, 0, language, run));
    if (matchMedia("(pointer: fine)").matches) shown.append(el("p", { className: "muted pr-keyhint", textContent: t("game_keys") }));
    listenKeys(shown);
    return shown;
  }

  /** Space starts and stops a take, Enter skips or goes on; a focused control keeps both keys for itself. */
  function listenKeys(shown) {
    keys?.abort();
    keys = new AbortController();
    const own = keys;
    // a clicked round button would keep the focus, and Space would press it again instead of recording
    shown.addEventListener("click", (event) => { if (event.detail > 0) event.target.closest(".pr-keys button")?.blur(); });
    document.addEventListener("keydown", (event) => {
      if (!shown.isConnected) { own.abort(); return; }
      if (event.key !== " " && event.key !== "Enter") return;
      if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || !shown.getClientRects().length) return; // another tab is open
      if (event.target.closest?.("button, a, summary, input, textarea, select")) return;
      event.preventDefault();
      const record = shown.querySelector(".pr-rec");
      if (event.repeat || record?.disabled || shown.querySelector(".dict-ask") || document.querySelector("dialog[open]")) return;
      (event.key === " " ? record : shown.querySelector('[data-game="skip"]'))?.click();
    }, { signal: own.signal });
  }

  /** One square per phrase, coloured by its outcome; a bar in a long round. */
  function dots(entries, at) {
    if (entries.length > MAX_DOTS) return el("progress", { className: "pr-round-bar", max: entries.length, value: at, ariaHidden: "true" });
    return el("span", { className: "pr-dots", ariaHidden: "true" }, ...entries.map((entry, i) => el("i", { className: `${entry.outcome ?? ""}${i === at ? " now" : ""}`.trim() })));
  }

  function meaning(vi) {
    const text = el("span", { lang: speaker.code, textContent: vi });
    const toggle = button("", () => { store.set(MEANING_KEY, text.hidden ? "1" : "0"); draw(); }, "linkish");
    const draw = () => {
      text.hidden = store.get(MEANING_KEY) !== "1";
      toggle.textContent = t(text.hidden ? "game_show_meaning" : "game_hide_meaning");
    };
    draw();
    return el("p", { className: "pr-meaning" }, text, toggle);
  }

  function end(list, language) {
    keys?.abort();
    const { entries } = session;
    const sum = summary(entries);
    const passed = sum.first + sum.later;
    const tally = el("p", { className: "pr-tally", textContent: `${passed}/${sum.total}` });
    tally.dataset.passed = passed;
    tally.dataset.total = sum.total;
    const stage = el("div", { className: "pr-stage" }, tally, el("h3", { textContent: t("game_end") }),
      sum.first ? el("p", { className: "muted", textContent: t("game_first_line", { n: sum.first }) }) : null);
    if (sum.hardest.length) {
      stage.append(fold("hardest", t("game_hardest"), el("ul", { className: "pr-phrases" }, ...sum.hardest.map((item) => el("li", {},
        el("b", { textContent: item.text }), item.vi ? el("span", { className: "muted", textContent: item.vi }) : null)))));
    }
    const named = (name, textContent, onClick, className) => {
      const node = button(textContent, onClick, className);
      node.dataset.game = name;
      return node;
    };
    const retry = (className) => named("retry", t("game_retry", { n: sum.unpassed.length }), () => start(list, language, sum.unpassed), className);
    const more = (className) => named("more", t("game_more"), () => startChosen(list, language, readChosen(store, list)), className);
    const main = "btn primary pr-go";
    return el("article", { className: "result pr-panel on-stage pr-game-end" }, stage, sum.unpassed.length ? retry(main) : more(main),
      el("div", { className: "pr-end-links" }, sum.unpassed.length ? more("linkish") : null, backTo(language)));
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
          const out = await translateTexts(bare.map((item) => item.text), { language: list?.language ?? language, target: speaker.code });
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

  return { load, view };
}
