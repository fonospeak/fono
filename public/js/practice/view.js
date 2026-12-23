// The "Luyện câu" and "Luyện âm" tabs: phrase lists or lessons, then one item at a time through the loop
// Nghe → Xem âm tương ứng → Nói → Soi lỗi → Nói lại (decision D3-B). Scoring runs on the device (Pronunciada WASM).

import { SCORER_LANGUAGE, downloadMB, isDownloaded, loadScorer, score } from "./scorer.js";
import { askForDownload, scorerAgreed } from "./consent.js";
import { cutClip, inAppBrowser, micSupported, startRecording, takeSeconds, to16k } from "./recorder.js";
import { letterResult, letterTarget, scorerTarget } from "./hangul.js";
import { promptParts, recordsForPhone, soundPassed, weakestPhone, wordMarks } from "./result.js";
import { rhythmCard, sentenceCard, wordCards } from "./cards.js";
import { SENTENCE_WORDS, issuesOf, rhythmOfEvents, rhythmOfResult, sentenceMarks } from "./delivery.js";
import { saveReview, todaysReview } from "./review.js";
import { PROGRESS_KEY, readProgress, recordTake, troubleSounds } from "./progress.js";
import { TEXT_LANGUAGES, frontEndDownloaded, loadFrontEnd, phonesFor } from "./text/target.js";
import { drillHint, drillsFor } from "./drills.js";
import { createGame, isGameRoute } from "./game.js";
import { markOf, syllablesOf, unitProbs } from "./align.js";
import { guideOf, loadGuide } from "../ui/explain.js";
import { speaker } from "../ui/speaker.js";
import { LANGUAGE_FLAGS } from "../ui/i18n.js";
import { recordHtml } from "../ui/explain-ui.js";

// the prebuilt targets of each language (tools/make_targets.py); en-GB is judged as US English (D7-A),
// Spain's Spanish as Latin American (Pronunciada's Spanish says s for z and ce, ci)
const LESSON_FILES = speaker.lessons ?? {
  "en-us": "practice/en.json", "en-gb": "practice/en.json", fr: "practice/fr.json", de: "practice/de.json",
  "es-419": "practice/es.json", "es-es": "practice/es.json", it: "practice/it.json", "pt-br": "practice/pt.json",
  ru: "practice/ru.json", ko: "practice/ko.json", ch: "practice/zh.json", ja: "practice/ja.json",
};
const JUDGED_AS = { "en-gb": "practice_us_judge", "es-es": "practice_latam_judge" };
export const PRACTICE_LANGUAGES = Object.keys(LESSON_FILES);
const STRICTNESS_KEY = "vietify.strictness";
const LEVELS = [["understood", 0], ["careful", 0.5], ["native", 1]]; // D8-B
const LINE_KEY = "vietify.stageLine"; // the reading line a round shows
const FOLDS_KEY = "vietify.folds"; // { "<fold>": open }
const LOOP = ["listen", "map", "speak", "check", "again"];
const REVIEW = "review"; // the lesson id of the daily review in a route
// what a first typed text downloads, for the question and the message (Korean: nothing); Chinese: jieba
const TEXT_MB = { en: 1, fr: 1, es: 1, it: 1, pt: 1, ru: 2, de: 5, zh: 3 };

const lessonCache = new Map();

/** The lessons of a language ({ lessons: [...] } from public/practice/), or null when it has none. */
export function loadLessons(language) {
  const url = LESSON_FILES[language];
  if (!url) return Promise.resolve(null);
  if (!lessonCache.has(url)) {
    const letter = ({ lessons, ...data }) => ({ ...data, lessons: lessons.map((l) => ({ ...l, items: l.items.map((i) => ({ ...i, target: letterTarget(i.target) })) })) });
    lessonCache.set(url, fetch(url).then((r) => (r.ok ? r.json() : null)).then((data) => (data && language === "ko" ? letter(data) : data)).catch(() => null));
  }
  return lessonCache.get(url);
}

const normalize = (text) => text.trim().toLowerCase().replace(/[.!?,;:。！？，]+$/u, "").replace(/\s+/gu, " ");
const MAX_TEXT = 2000; // a typed text is cut here; it is practised one sentence at a time

/** Languages whose typed text can be scored (S13 English, S18 the other ported text front-ends; lessons may not exist). */
export const freeText = (language) => TEXT_LANGUAGES.includes(SCORER_LANGUAGE[language]);

/** A typed text in sentences, each practised on its own (a take is at most 15 s long). NFC: Hangul pasted from a Mac may come as loose jamo. */
export const sentencesOf = (text) => text.slice(0, MAX_TEXT).normalize("NFC").split(/(?<=[.!?…])\s+|(?<=[。！？][”’」』）]*)(?![。！？”’」』）])|\n+/u).map((s) => s.trim()).filter(Boolean);

/**
 * What the converter's 🎙 button opens for a text: the lesson item that is this text, else the
 * lesson of a sound of the text (`recordIds`: the guide records its sounds name), else null.
 */
export async function practiceFor(language, text, recordIds = []) {
  if (!SCORER_LANGUAGE[language]) return null;
  const data = await loadLessons(language);
  const wanted = normalize(text);
  for (const lesson of data?.lessons ?? []) {
    const item = lesson.items.findIndex((it) => normalize(it.text) === wanted);
    if (item >= 0) return { language, lesson: lesson.id, item };
  }
  if (freeText(language) && sentencesOf(text).length) {
    const typed = sentencesOf(text);
    return { language, text: typed.join(" "), item: typed.length === 1 ? 0 : null };
  }
  const lesson = data?.lessons.find((l) => recordIds.includes(l.record));
  return lesson ? { language, lesson: lesson.id, item: null } : null;
}

/** "luyen=en-us/EN-101/2" ⇄ { language, lesson, item }; a typed text is "luyen=en-us/~<text>/1". */
export function routeHash({ language, lesson = null, item = null, text = null } = {}) {
  if (!language) return "#luyen";
  const where = text != null ? `~${encodeURIComponent(text)}` : lesson;
  return `#luyen=${[language, where, item].filter((x) => x != null).map(String).join("/")}`;
}

export function parseRoute(hash) {
  const m = /^#luyen(?:=([^/]+)(?:\/([^/]+)(?:\/(\d+))?)?)?$/u.exec(hash);
  if (!m) return null;
  let where = null;
  try { where = m[2] == null ? null : decodeURIComponent(m[2]); } catch { return null; }
  const text = where?.startsWith("~") ? where.slice(1) : null;
  return { language: m[1] ?? null, lesson: text == null ? where : null, item: m[3] != null ? Number(m[3]) : null, text };
}

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c != null));
  return node;
};

/**
 * The practice tab in `root`. `host` gives what lives in the app: t(key, values), ui() (interface
 * language), mapFor(text, language) → { ipa, native, close } texts (+ trace: { units, native, close } columns,
 * api.js#textToVietifyTrace, for syllable colours), or { dictionary: { mb, agree() } } when that needs a download first, speak(text, language),
 * canSpeak(language, text), sample(text, language) → its timing once read (app.js#playSample), stopSpeech(), openGuide(file, anchor), setHash(hash),
 * routed(route) (the page moved there: the tab and the page language follow), store {get, set}.
 */
export function createPractice(root, host) {
  const { t, store } = host;
  const state = { route: { language: "en-us", lesson: null, item: null, text: null }, take: null, sample: null, result: null, run: 0 };
  const targets = new Map(); // "language/typed sentence" -> its target (built once)
  const lastWeak = new Map(); // item key → the sound that was weakest in its previous take (S8)
  const recordings = new Set(); // what stops each running recording unscored, when its panel is left
  const clips = []; // object URLs made for replay, revoked when the panel is left
  let audio = null;
  let guide = null;
  const guideReady = loadGuide().then((index) => { guide = index; }, () => {});

  const strictness = () => {
    const raw = store.get(STRICTNESS_KEY);
    const saved = raw == null || raw === "" ? NaN : Number(raw); // Number(null) is 0: nothing saved must not read as "Dễ"
    return [0, 0.5, 1].includes(saved) ? saved : 0.5; // "Vừa" by default (D18-A; back to 0 if S12 shows > 1/10 false marks)
  };

  function release() {
    for (const cancel of recordings) cancel();
    recordings.clear();
    audio?.pause();
    audio = null;
    for (const url of clips.splice(0)) URL.revokeObjectURL(url);
  }

  function play(url) {
    audio?.pause();
    audio = new Audio(url);
    audio.play().catch(() => {});
  }

  function go(route) {
    state.route = { language: route.language ?? state.route.language, lesson: route.lesson ?? null, item: route.item ?? null, text: route.text ?? null };
    settle();
  }

  function settle() {
    host.setHash(routeHash(state.route));
    host.routed(state.route);
    render();
  }

  async function render() {
    const run = ++state.run;
    release();
    const { language, lesson, item, text } = state.route;
    const [data, , shipped] = await Promise.all([loadLessons(language), guideReady, game.load(language, lesson)]); // the guide names the lessons of listed sounds
    if (run !== state.run) return;
    document.body.classList.remove("in-round");
    const home = text == null && (lesson == null || lesson === "@");
    root.replaceChildren(...(home ? [head(language)] : []));
    if (text != null && freeText(language)) {
      const typed = typedLesson(text, language);
      root.append(item != null && typed.items[item] ? panel(typed, item, language) : itemList(typed, language));
      return;
    }
    if (!data) {
      root.append(el("p", { className: "muted", textContent: t("practice_none") }));
      if (isGameRoute(lesson) && freeText(language)) root.append(game.view(language, lesson, item, shipped));
      return;
    }
    if (isGameRoute(lesson)) {
      root.append(game.view(language, lesson, item, shipped));
      document.body.classList.toggle("in-round", Boolean(root.querySelector(".pr-play"))); // hides the page around it
      return;
    }
    if (lesson === REVIEW) { root.append(reviewPanel(data, language, item)); return; }
    const [lessonId, drillAt] = (lesson ?? "").split(":p"); // "EN-101:p0" = drill 0 of that lesson
    const current = data.lessons.find((l) => l.id === lessonId);
    const drill = drillAt == null ? null : drillsFor(guide, language, current?.record)[Number(drillAt)];
    if (drill) root.append(drillPanel(current, drill, language));
    else if (!current || drillAt != null) root.append(lessonList(data, language));
    else if (item == null || !current.items[item]) root.append(itemList(current, language));
    else root.append(panel(current, item, language));
  }

  /** The experiment badge and, where there is one, the note on the accent the language is judged by. */
  function head(language) {
    const box = el("p", { className: "pr-head muted" }, el("span", { className: "badge-exp", textContent: t("practice_beta") }));
    if (JUDGED_AS[language]) box.append(el("span", { textContent: t(JUDGED_AS[language]) }));
    return box;
  }

  function lessonList(data, language) {
    const list = el("div", { className: "pr-lessons" });
    const review = reviewCard(data, language);
    if (review) list.append(review);
    const trouble = troubleList(data, language);
    if (trouble) list.append(trouble);
    list.append(el("p", { className: "muted", textContent: t("practice_pick_lesson") }));
    for (const lesson of data.lessons) {
      const record = guide?.[guideOf(language)]?.records?.[lesson.record];
      const button = el("button", { type: "button", className: "pr-lesson" },
        el("b", { textContent: lesson.title[host.ui()] ?? lesson.title.vi }),
        el("small", { className: "muted", textContent: lesson.items.map((i) => i.text).slice(0, 3).join(", ") }));
      if (record?.pitfall) button.title = stripTags(record.pitfall);
      button.dataset.lesson = lesson.id;
      button.addEventListener("click", () => go({ language, lesson: lesson.id }));
      list.append(button);
    }
    return list;
  }

  /** "Âm bạn hay sai" (S16): the sounds most often weakest on this device, each with its lesson; a clear button. */
  function troubleList(data, language) {
    const sounds = troubleSounds(readProgress(store), language);
    if (!sounds.length) return null;
    const box = el("section", { className: "pr-trouble" }, el("h3", { textContent: t("progress_title") }));
    const rows = sounds.map((sound) => {
      const ids = recordsForPhone(guide, language, SCORER_LANGUAGE[language], sound).map((r) => r.id);
      const lesson = ids.map((id) => data.lessons.find((l) => l.record === id)).find(Boolean);
      const row = el("li", {}, el("b", { className: "c-ipa", textContent: sound.ipa }), " ",
        el("small", { className: "muted", textContent: t("progress_counts", { miss: sound.miss, hit: sound.hit }) }));
      row.dataset.sound = sound.ipa;
      if (lesson) {
        const open = el("button", { type: "button", className: "linkish", textContent: lesson.title[host.ui()] ?? lesson.title.vi });
        open.dataset.lesson = lesson.id;
        open.addEventListener("click", () => go({ language, lesson: lesson.id }));
        row.append(" ", open);
      }
      return row;
    });
    const list = el("ul", {}, ...rows.slice(0, 3));
    const more = rows.length > 3 ? fold("trouble", `+${rows.length - 3}`, el("ul", {}, ...rows.slice(3))) : null;
    const clear = el("button", { type: "button", className: "linkish pr-clear", textContent: t("progress_clear") });
    clear.addEventListener("click", () => {
      const { [language]: _, ...rest } = readProgress(store);
      store.set(PROGRESS_KEY, JSON.stringify(rest));
      saveReview(store, language, null);
      root.querySelector(".pr-review")?.remove();
      box.remove();
    });
    box.append(...[list, more, clear].filter(Boolean));
    return box;
  }

  /** The way into today's review, or null when no sound is due. */
  function reviewCard(data, language) {
    const review = todaysReview(store, data, readProgress(store), language);
    if (!review.items.length) return null;
    const left = review.passed.filter((p) => p === null).length;
    const box = el("section", { className: "pr-review" }, el("p", {}, el("b", { textContent: t("review_title") }), el("br"),
      el("span", { className: "muted", textContent: left ? t("review_left", { n: left }) : t("review_done") })));
    if (left) {
      const start = el("button", { type: "button", className: "btn primary", textContent: t(left < review.items.length ? "review_continue" : "review_start") });
      start.addEventListener("click", () => go({ language, lesson: REVIEW }));
      box.append(start);
    }
    return box;
  }

  /** One item of the review with the way to the next; past the last one, which sounds passed. */
  function reviewPanel(data, language, item) {
    const review = todaysReview(store, data, readProgress(store), language);
    const total = review.items.length;
    const undone = review.passed.indexOf(null);
    const at = item ?? (undone < 0 ? total : undone);
    if (at >= total) return reviewEnd(review, language);
    const { lesson: id, item: index, ipa } = review.items[at];
    const next = () => go({ language, lesson: REVIEW, item: at + 1 });
    const skip = el("button", { type: "button", className: "linkish", textContent: `${t("review_skip")} ›` });
    skip.addEventListener("click", next);
    const head = el("div", { className: "pr-review" }, el("p", { innerHTML: t("review_at", { n: at + 1, total, sound: `<b class="c-ipa">${escapeHtml(ipa)}</b>` }) }), skip);
    const save = (result) => {
      review.passed[at] = soundPassed(result, ipa);
      saveReview(store, language, review);
    };
    return el("div", {}, head, panel(data.lessons.find((l) => l.id === id), index, language, { next, save }));
  }

  function reviewEnd(review, language) {
    const box = el("article", { className: "result pr-panel" }, el("h3", { textContent: t(review.items.length ? "review_end" : "review_none") }));
    const list = el("ul", { className: "pr-marks" });
    for (const ipa of new Set(review.items.map((i) => i.ipa))) {
      const takes = review.passed.filter((p, i) => review.items[i].ipa === ipa && p !== null);
      const state = !takes.length ? "unsure" : takes.every(Boolean) ? "ok" : "bad";
      list.append(el("li", { className: `pr-score ${state}` }, el("b", { className: "c-ipa", textContent: ipa }), el("small", { textContent: t(`review_sound_${state}`) })));
    }
    const back = el("button", { type: "button", className: "btn", textContent: t("practice_all_lessons") });
    back.addEventListener("click", () => go({ language }));
    box.append(list, el("p", { className: "muted", textContent: t("review_note") }), back);
    return box;
  }

  /** A typed text as a lesson of its sentences; targets are built when a sentence is practised. */
  function typedLesson(text, language) {
    const title = { vi: t("practice_text_title"), en: t("practice_text_title") };
    return { id: null, text, record: null, title, items: sentencesOf(text).map((sentence) => ({ text: sentence, target: targets.get(`${language}/${sentence}`) ?? null })) };
  }

  /** Where an item or the back link of a lesson goes. */
  const routeOf = (lesson, language, item = null) => (lesson.text != null ? { language, text: lesson.text, item } : { language, lesson: lesson.id, item });

  function itemList(lesson, language) {
    const box = el("div", { className: "pr-items" });
    const back = el("button", { type: "button", className: "linkish", textContent: `‹ ${t("practice_all_lessons")}` });
    back.addEventListener("click", () => go({ language }));
    back.hidden = !LESSON_FILES[language]; // a typed text in a language with no lessons
    box.append(back, el("h3", { textContent: lesson.title[host.ui()] ?? lesson.title.vi }));
    if (lesson.text != null) box.append(el("p", { className: "muted", textContent: t("practice_text_pick") }));
    const record = guide?.[guideOf(language)]?.records?.[lesson.record];
    if (record) box.append(el("div", { className: "pr-record", innerHTML: recordHtml({ id: lesson.record, ...record, file: guide[guideOf(language)].file }, t) }));
    const row = el("div", { className: "pr-item-row" });
    lesson.items.forEach((item, i) => {
      const button = el("button", { type: "button", className: "btn", textContent: item.text });
      button.dataset.item = i;
      button.addEventListener("click", () => go(routeOf(lesson, language, i)));
      row.append(button);
    });
    box.append(row);
    const drills = lesson.text != null ? [] : drillsFor(guide, language, lesson.record);
    if (drills.length) {
      const pairs = el("div", { className: "pr-item-row" });
      drills.forEach((drill, i) => {
        const button = el("button", { type: "button", className: "btn", textContent: drill.words.join(" ↔ ") });
        button.dataset.drill = i;
        button.addEventListener("click", () => go({ language, lesson: `${lesson.id}:p${i}` }));
        pairs.append(button);
      });
      box.append(el("h4", { textContent: t("drill_title") }), pairs);
    }
    bindGuideLinks(box);
    return box;
  }

  /** A minimal pair (S15): each word is said and scored on its own target; the line under both is a hint, not a verdict. */
  function drillPanel(lesson, drill, language) {
    release();
    if (state.take) URL.revokeObjectURL(state.take.url);
    state.take = state.result = state.progress = null;
    const box = el("article", { className: "result pr-panel pr-drill" });
    const back = el("button", { type: "button", className: "linkish", textContent: `‹ ${lesson.title[host.ui()] ?? lesson.title.vi}` });
    back.addEventListener("click", () => go({ language, lesson: lesson.id }));
    const hint = el("p", { className: "pr-good pr-drill-hint", role: "status" });
    const results = [];
    box.append(back, el("h3", { textContent: drill.words.join(" ↔ ") }), el("p", { className: "muted", textContent: t("drill_intro", { sound: drill.sound, other: drill.other }) }));
    drill.words.forEach((word, i) => {
      const item = { text: word, target: targets.get(`${language}/${word}`) ?? null };
      const mic = el("div", { className: "pr-mic" });
      const out = el("div", { className: "pr-out" });
      const verdict = el("span", { className: "pr-drill-mark" });
      const listen = el("button", { type: "button", className: "btn", textContent: `🔊 ${t("practice_listen")}`, disabled: !host.canSpeak(language, word) });
      listen.addEventListener("click", () => host.speak(word, language));
      const ctx = { box, strip: el("span"), out, item, language, guess: el("p"), key: `${language}/${lesson.id}/drill/${word}`, hear: () => host.speak(word, language) };
      ctx.onScored = (result) => {
        const marks = wordMarks(result, item.target, word);
        const heard = !result.warnings?.some((w) => /silent|heard/u.test(w));
        if (!heard) { verdict.textContent = ""; out.replaceChildren(el("p", { className: "pr-warn", textContent: t("practice_not_heard") })); results[i] = undefined; }
        else {
          const pass = marks.length > 0 && marks.every((m) => m.pass);
          results[i] = { pass };
          verdict.textContent = t(pass ? "drill_pass" : "drill_fail");
          verdict.className = `pr-drill-mark ${pass ? "ok" : "bad"}`;
          out.replaceChildren();
        }
        const found = drillHint(drill, results);
        hint.textContent = found ? t(`drill_hint_${found.key}`, found) : "";
      };
      drawMic(mic, ctx);
      box.append(el("div", { className: "pr-drill-word" }, el("b", { className: "pr-prompt", textContent: word }), listen, verdict, mic, out));
    });
    box.append(hint, el("p", { className: "muted pr-credit", textContent: t("drill_note") }));
    return box;
  }

  /**
   * One item: the loop strip, the map lines, the mic, the result. `run` puts it in a queue (the daily review):
   * { next(), save(result, marks) once per fresh heard take, canNext(marks)? (missing: always, also after a take
   * not heard), row? (a node under the prompt), layout? }. The layout "stage" (a round of the phrase game) shows the
   * phrase, one reading line and round buttons, the rest folded; it needs `head`, `verdict` and `foot`, nodes of the game.
   */
  function panel(lesson, index, language, run = null) {
    const item = lesson.items[index];
    release();
    if (state.take) URL.revokeObjectURL(state.take.url);
    state.take = state.result = state.progress = null;
    const box = el("article", { className: "result pr-panel" });
    box.dataset.scope = "1";
    const back = el("button", { type: "button", className: "linkish", textContent: `‹ ${lesson.text != null && lesson.items.length === 1 ? t("practice_all_lessons") : lesson.title[host.ui()] ?? lesson.title.vi}` });
    back.addEventListener("click", () => go(lesson.text != null && lesson.items.length === 1 ? { language } : routeOf(lesson, language)));
    const strip = el("div", { className: "ladder pr-loop" });
    for (const step of LOOP) {
      const node = el("span", { textContent: t(`practice_step_${step}`) });
      node.dataset.step = step;
      strip.append(node, step === "again" ? "" : " → ");
    }
    const prompt = el("p", { className: "pr-prompt" });
    prompt.dataset.text = item.text;
    promptParts(item.text).forEach((part) => prompt.append(/\S/u.test(part) ? el("span", { className: "w", textContent: part }) : part));
    const listen = el("button", { type: "button", className: "btn pr-listen", disabled: !host.canSpeak(language, item.text) });
    setLabel(listen, "🔊", t("practice_listen"));
    const hear = () => { mark(strip, "listen"); host.speak(item.text, language); };
    listen.addEventListener("click", hear);
    const map = el("div", { className: "pr-map" });
    const mic = el("div", { className: "pr-mic" });
    const out = el("div", { className: "pr-out" });
    const strict = el("div", { className: "pr-strict" }); // the strictness control (S9)
    const guess = el("p", { className: "muted pr-guess" }); // typed text: words whose reading is a guess
    back.hidden = lesson.text != null && lesson.items.length === 1 && !LESSON_FILES[language]; // nothing to go back to
    const credit = el("p", { className: "muted pr-credit", textContent: t("practice_credit") });
    const level = fold("strict", "", strict);
    const stage = run?.layout === "stage" ? el("div", { className: "pr-stage" }, prompt, guess, map, run.row, run.verdict, out) : null;
    const replayed = el("div", { className: "pr-replayed" }); // on the stage: the buttons a take adds beside 🎙
    if (stage) {
      box.classList.add("on-stage");
      box.append(run.head, stage, el("div", { className: "pr-dock" }, el("div", { className: "pr-keys" }, listen, mic, replayed), el("div", { className: "pr-foot" }, level, run.foot)));
    } else box.append(back, strip, el("div", { className: "row-head" }, prompt, listen), guess, map, mic, level, out);
    const showMap = (failed = () => map.replaceChildren()) => host.mapFor(item.text, language).then((lines) => {
      if (lines.dictionary) { offerDictionary(map, lines.dictionary, showMap); return; }
      drawMap(map, lines, stage !== null);
      ctx.units = lines.trace?.units;
      mark(strip, "map");
    }).catch(failed);
    showMap();
    const ctx = { box, strip, out, item, language, strict, guess, run, stage, replayed, key: lesson.text != null ? `${language}/~${item.text}` : `${language}/${lesson.id}/${index}`, hear };
    drawStrict(strict, ctx);
    strict.append(credit);
    drawMic(mic, ctx);
    return box;
  }

  /** In place of the map lines of a text whose reading needs a download the learner has not agreed to. */
  function offerDictionary(map, { mb, agree }, showMap) {
    const button = el("button", { type: "button", className: "btn pr-reading", textContent: t("practice_show_reading", { mb }) });
    button.addEventListener("click", () => {
      agree();
      map.replaceChildren(el("p", { className: "pr-status", role: "status", textContent: t("practice_text_loading", { mb }) }));
      showMap(() => map.replaceChildren(el("p", { className: "pr-warn", textContent: t("practice_text_failed") })));
    });
    map.replaceChildren(button);
  }

  /** Three levels, remembered; a stored take is scored again at once (the WASM build has no rescore). */
  function drawStrict(strict, ctx) {
    strict.replaceChildren();
    const group = el("div", { className: "seg", role: "group", ariaLabel: t("strict_label") });
    for (const [name, value] of LEVELS) {
      const button = el("button", { type: "button", textContent: t(`strict_${name}`) });
      button.dataset.strict = value;
      button.setAttribute("aria-pressed", String(strictness() === value));
      button.addEventListener("click", () => {
        if (strictness() === value) return;
        api.setStrictness(value);
        for (const other of group.children) other.setAttribute("aria-pressed", String(other === button));
        nameFold();
        if (state.take && state.scorer) runScore(ctx, { again: true });
      });
      group.append(button);
    }
    const nameFold = () => {
      strict.closest("details").querySelector("summary").textContent = `${t("strict_label")}: ${t(`strict_${LEVELS.find(([, value]) => value === strictness())[0]}`)}`;
    };
    nameFold();
    strict.append(group, el("p", { className: "muted pr-hint", textContent: t("strict_hint") }));
  }

  /**
   * The three lines; with a trace, cut into syllables (native, close) and sounds (IPA) that a result colours (S14).
   * `folded`: one line is seen, the others are in a fold where a tap on a label makes that line the one seen.
   */
  function drawMap(map, lines, folded = false) {
    map.replaceChildren();
    const piece = (t, keys) => {
      const span = el("span", { className: "s", textContent: t });
      span.dataset.keys = keys.join(" ");
      return span;
    };
    for (const mode of folded ? ["ipa", "native", "close"] : ["native", "close", "ipa"]) {
      const row = el("div", { className: `line ${mode}` }, el("span", { className: `tag ${mode}`, textContent: host.modeLabel(mode) }));
      const text = el("output");
      if (!lines.trace) {
        lines[mode].split(/(\s+)/u).forEach((part) => text.append(/\S/u.test(part) ? el("span", { className: "w", textContent: part }) : part));
      } else if (mode === "ipa") {
        let at = 0;
        for (const unit of lines.trace.units) {
          if (unit.a < at) continue;
          text.append(lines.ipa.slice(at, unit.a), piece(lines.ipa.slice(unit.a, unit.b), [unit.key]));
          at = unit.b;
        }
        text.append(lines.ipa.slice(at));
      } else {
        for (const s of syllablesOf(lines.trace[mode])) text.append(s.sep ? s.t : piece(s.t, s.keys));
      }
      row.append(text);
      row.dataset.mode = mode;
      map.append(row);
    }
    if (!folded) return;
    const rows = [...map.children];
    const others = el("div", {});
    const more = fold("readings", t("map_more"), others);
    const arrange = () => {
      const seen = rows.find((row) => row.dataset.mode === store.get(LINE_KEY)) ?? rows[0];
      map.replaceChildren(seen, more);
      others.replaceChildren(...rows.filter((row) => row !== seen));
    };
    for (const row of rows) {
      const tag = row.querySelector(".tag");
      const pick = el("button", { type: "button", className: tag.className, textContent: tag.textContent });
      pick.addEventListener("click", () => { store.set(LINE_KEY, row.dataset.mode); arrange(); });
      tag.replaceWith(pick);
    }
    arrange();
  }

  /** A <details> that stays as the learner left it, for every item and the next visit. */
  function fold(name, summary, ...children) {
    const folds = () => { try { return JSON.parse(store.get(FOLDS_KEY)) ?? {}; } catch { return {}; } };
    const box = el("details", { className: "pr-fold", open: folds()[name] === true }, el("summary", { textContent: summary }), ...children);
    box.dataset.fold = name;
    box.addEventListener("toggle", () => { if (box.open !== (folds()[name] === true)) store.set(FOLDS_KEY, JSON.stringify({ ...folds(), [name]: box.open })); });
    return box;
  }

  function drawMic(mic, ctx) {
    mic.replaceChildren();
    const app = inAppBrowser();
    if (app) {
      const open = el("button", { type: "button", className: "btn", textContent: t("rec_inapp_open") });
      open.addEventListener("click", () => openOutside());
      mic.append(el("p", { className: "pr-warn", textContent: t("rec_inapp", { app }) }), open);
      return;
    }
    if (!micSupported()) {
      const local = `http://localhost:${location.port || 80}${location.pathname}${location.hash}`;
      const text = window.isSecureContext ? t("rec_unsupported") : t("rec_insecure", { origin: location.origin, local });
      mic.append(el("p", { className: "pr-warn", textContent: text }));
      return;
    }
    const record = el("button", { type: "button", className: "btn primary pr-rec" });
    setLabel(record, "🎙", t("practice_speak"));
    const meter = el("meter", { className: "pr-meter", min: 0, max: 1, value: 0, hidden: true });
    const note = el("p", { className: "pr-status", role: "status" });
    // a drill says single words: nothing to shadow
    const words = ctx.item.target?.words.length ?? ctx.item.text.split(/\s+/u).length;
    const shadow = !ctx.onScored && words >= SENTENCE_WORDS && host.canSpeak(ctx.language, ctx.item.text)
      ? el("button", { type: "button", className: "btn pr-shadow" }) : null;
    const nameShadow = () => { setLabel(shadow, "🎧", t("shadow_start")); shadow.title = t("shadow_hint"); };
    if (shadow) nameShadow();
    mic.append(...[record, shadow, meter, note].filter(Boolean));
    ctx.note = note;
    let recording = null;
    let timer = 0;
    const cancel = () => { clearTimeout(timer); recording?.cancel(); recording = null; };
    const finish = async () => {
      clearTimeout(timer);
      const current = recording;
      if (!current) return;
      recording = null;
      recordings.delete(cancel);
      record.disabled = true;
      const take = await current.stop(); // the same Take when the recorder already stopped itself at maxSeconds
      if (!ctx.box.isConnected) { URL.revokeObjectURL(take.url); return; }
      record.disabled = false;
      if (shadow) shadow.disabled = false;
      record.classList.remove("on");
      meter.hidden = true;
      setLabel(record, "🎙", t("practice_again"));
      if (take.problem) { note.textContent = t(`rec_problem_${take.problem}`); return; }
      note.textContent = "";
      if (state.take) URL.revokeObjectURL(state.take.url);
      state.take = take;
      if (state.sample?.samples) {
        const { samples, sampleRate } = state.sample;
        try { state.sample = { scored: score(state.scorer, await to16k(samples, sampleRate), scorerTarget(ctx.item.target)) }; }
        catch (error) { console.error(error); state.sample = null; }
      }
      runScore(ctx);
    };
    const ready = async () => (await targetReady(ctx, note)) && (await scorerReady(ctx, note));
    const start = async (sample = null) => {
      const maxSeconds = takeSeconds(ctx.item.target.words.length); // start follows ready(): the target is there
      try {
        recording = await startRecording({ onLevel: (level) => { meter.value = level; }, maxSeconds });
      } catch (error) {
        note.textContent = t(error.code === "denied" ? "rec_denied" : error.code === "no-mic" ? "rec_no_mic" : "rec_unsupported");
        if (error.code === "denied") note.append(el("small", { className: "muted", textContent: ` ${t("rec_denied_help")}` }));
        return;
      }
      if (!ctx.box.isConnected) { cancel(); return; } // left while the scorer loaded or the browser asked for the mic
      recordings.add(cancel);
      state.sample = sample;
      if (shadow) shadow.disabled = true;
      timer = setTimeout(finish, maxSeconds * 1000);
      mark(ctx.strip, "speak");
      setLabel(record, "■", t("practice_stop"));
      record.classList.add("on");
      meter.hidden = false;
      note.textContent = t("practice_recording");
    };
    record.addEventListener("click", async () => {
      if (recording) { finish(); return; }
      if (await ready()) start();
    });
    let playing = false;
    shadow?.addEventListener("click", async () => {
      if (playing) { host.stopSpeech(); return; }
      if (!(await ready())) return;
      playing = true;
      record.disabled = true;
      setLabel(shadow, "■", t("practice_stop"));
      note.textContent = t("shadow_listening");
      mark(ctx.strip, "listen");
      const sample = await host.sample(ctx.item.text, ctx.language);
      playing = false;
      record.disabled = false;
      nameShadow();
      note.textContent = "";
      if (sample && ctx.box.isConnected) await start(sample); // null: stopped; the panel may be gone by now
    });
  }

  const asksForScorer = async (lang) => state.scorerLang !== lang && !scorerAgreed() && !(await isDownloaded(lang));

  /** One question for what is about to be downloaded: the dictionary of a typed text, the scorer, or both. */
  async function agreed(ctx, { text = false, scorer }) {
    const lang = SCORER_LANGUAGE[ctx.language];
    const mb = (text ? TEXT_MB[lang] : 0) + (scorer ? downloadMB(lang) : 0);
    const ok = await askForDownload(ctx.out, { what: scorer ? "scorer" : "text", mb, t });
    ctx.out.replaceChildren();
    return ok;
  }

  /** A typed sentence gets its target from the ported text front-end (S13); false when it has nothing to score. */
  async function targetReady(ctx, note) {
    if (ctx.item.target) return true;
    const lang = SCORER_LANGUAGE[ctx.language];
    if (TEXT_MB[lang] && !(await frontEndDownloaded(lang)) && !(await agreed(ctx, { text: true, scorer: await asksForScorer(lang) }))) return false;
    if (TEXT_MB[lang]) note.textContent = t("practice_text_loading", { mb: TEXT_MB[lang] });
    try {
      const target = phonesFor(await loadFrontEnd(lang), ctx.item.text);
      note.textContent = "";
      if (!target.words.length) { note.textContent = t("practice_text_nothing"); return false; }
      ctx.item.target = lang === "ko" ? letterTarget(target) : target;
      targets.set(`${ctx.language}/${ctx.item.text}`, ctx.item.target);
      const guessed = target.words.filter((w) => w.oov).map((w) => w.text);
      const skipped = target.warnings.flatMap((w) => /^skipped non-\w+ text: (.+)/u.exec(w)?.[1] ?? []);
      ctx.guess.textContent = [guessed.length && t("practice_text_guess", { words: guessed.join(", ") }), skipped.length && t("practice_text_skipped", { words: skipped.join(", "), script: t(`practice_script_${lang}`) })].filter(Boolean).join(" ");
      return true;
    } catch (error) {
      console.error(error);
      note.textContent = t(error.name === "TextError" ? "practice_text_nothing" : "practice_text_failed");
      return false;
    }
  }

  /** Asks once before the download (P4-A), then loads the scorer with its progress; false when it cannot run. */
  async function scorerReady(ctx, note) {
    const lang = SCORER_LANGUAGE[ctx.language];
    if (state.scorerLang === lang) return true;
    if ((await asksForScorer(lang)) && !(await agreed(ctx, { scorer: true }))) return false;
    try {
      state.scorer = await loadScorer(lang, {
        onProgress: ({ loaded, total }) => { note.textContent = t("scorer_loading", { percent: total ? Math.round((100 * loaded) / total) : 0 }); },
      });
      state.scorerLang = lang;
      note.textContent = "";
      return true;
    } catch (error) {
      note.textContent = t(`scorer_fail_${error.code ?? "network"}`); // P5-A: a message, the converter keeps working
      return false;
    }
  }

  /** Scores the stored take; `again` = same take at another strictness (no progress message, no new history). */
  function runScore(ctx, { again = false } = {}) {
    try {
      const { target } = ctx.item;
      state.result = letterResult(score(state.scorer, state.take.samples, scorerTarget(target), strictness()), target);
    } catch (error) {
      console.error(error);
      (ctx.note ?? ctx.out).textContent = t("practice_score_failed");
      return;
    }
    if (ctx.onScored) { ctx.onScored(state.result); return; } // a drill keeps no progress: its result is a hint
    if (!again) {
      const before = lastWeak.get(ctx.key);
      const weak = weakestPhone(state.result, ctx.item.target);
      state.progress = before && soundPassed(state.result, before) ? before : null;
      if (weak) lastWeak.set(ctx.key, weak.ipa);
      else lastWeak.delete(ctx.key);
      if (!state.result.warnings?.some((w) => /silent|heard/u.test(w))) {
        store.set(PROGRESS_KEY, JSON.stringify(recordTake(readProgress(store), ctx.language, state.result, weak)));
        ctx.run?.save(state.result, wordMarks(state.result, ctx.item.target, ctx.item.text));
      }
    }
    mark(ctx.strip, "check");
    drawResult(ctx);
  }

  /** Words pass or not, one weakest sound with its card (D9-A); the grade of each word on top (owner, 2026-12-22, instead of P9-A). */
  function drawResult(ctx) {
    const { item, language, box, out } = ctx;
    const result = state.result;
    const marks = wordMarks(result, item.target, item.text);
    const words = [...box.querySelectorAll(".pr-prompt .w")];
    words.forEach((w) => { w.classList.remove("ok", "bad"); });
    for (const m of marks) for (const k of m.words) words[k]?.classList.add(m.pass ? "ok" : "bad");
    // the map lines: by syllable when the sounds could be aligned (S14), else by word when they have
    // one word per input word (P10: otherwise only the prompt)
    if (ctx.units) {
      const probs = unitProbs(result, ctx.units);
      for (const span of box.querySelectorAll(".pr-map .s")) {
        span.classList.remove("ok", "bad");
        const mark = markOf(span.dataset.keys ? span.dataset.keys.split(" ") : [], probs);
        if (mark) span.classList.add(mark);
      }
    }
    for (const line of box.querySelectorAll(".pr-map output")) {
      const mapped = [...line.querySelectorAll(".w")];
      mapped.forEach((w) => w.classList.remove("ok", "bad"));
      if (mapped.length === words.length && item.text.split(/\s+/u).length === words.length) for (const m of marks) for (const k of m.words) mapped[k]?.classList.add(m.pass ? "ok" : "bad");
    }
    out.replaceChildren();
    release();
    const { stage, replayed } = ctx;
    if (stage) delete stage.dataset.state;
    const addReplay = (heardMarks) => {
      const row = replay(ctx, heardMarks);
      if (stage) {
        replayed.replaceChildren(row);
        box.classList.toggle("passed", Boolean(row.querySelector('[data-replay="next"]')));
        if (heardMarks) stage.dataset.state = box.classList.contains("passed") ? "ok" : "bad";
        else ctx.run.verdict.textContent = "";
      } else out.append(row);
      if (ctx.run?.canNext) row.querySelector('[data-replay="next"]')?.focus({ preventScroll: true }); // no jump past the scores
    };
    // the WASM result has no audio check, only the "silent / not heard" warnings (all scores are then 0)
    if (result.warnings?.some((w) => /silent|heard/u.test(w))) {
      out.append(el("p", { className: "pr-warn", textContent: t("practice_not_heard") }));
      addReplay(null);
      return;
    }
    const weak = weakestPhone(result, item.target);
    const details = stage ? el("div") : out; // on the stage one line is said, the rest is folded
    if (stage) out.append(fold("details", t("result_details"), details));
    if (!stage) drawScores(ctx, marks, weak, details);
    if (weak && marks[weak.word]?.omitted) {
      // a word read very differently comes back omitted, not as one weak sound (S1): no card, ask again
      out.prepend(el("p", { className: "pr-warn", textContent: t("practice_word_unclear", { word: marks[weak.word].text }) }));
      if (stage) drawScores(ctx, marks, weak, details);
      addReplay(marks);
      return;
    }
    if (!weak) {
      if (!stage) out.append(el("p", { className: "pr-good", textContent: t(marks.every((m) => m.pass) ? "practice_all_good" : "practice_words_marked") }));
    } else {
      const records = recordsForPhone(guide, language, SCORER_LANGUAGE[language], weak);
      const word = marks[weak.word]?.text ?? "";
      const line = el("p", { className: "pr-weak", innerHTML: t("practice_weak_sound", { sound: `<b class="c-ipa">${escapeHtml(weak.ipa)}</b>`, word: `<i>${escapeHtml(word)}</i>` }) });
      if (stage) out.prepend(line);
      else out.append(line);
      if (records.length) details.append(el("div", { className: "pr-record", innerHTML: recordHtml(records[0], t) }));
      else console.info("[practice] no guide record for", language, weak.ipa, weak.slot); // P3-A: the bare sound only
    }
    if (state.progress) out.append(el("p", { className: "pr-good pr-progress", innerHTML: t("practice_progress", { sound: `<b class="c-ipa">${escapeHtml(state.progress)}</b>` }) }));
    if (stage) drawScores(ctx, marks, weak, details);
    addReplay(marks);
    bindGuideLinks(out);
    host.onResult?.({ result, take: state.take, ctx, rescore: () => runScore(ctx, { again: true }) });
  }

  /** The scores of a take: words (the weakest one open), the sentence, the rhythm of a shadowed take. */
  function drawScores({ item, language }, marks, weak, out) {
    const { result, take, sample } = state;
    const { target } = item;
    const troubled = marks.length === 1 ? 0 : result.words.findIndex((word, i) => issuesOf(word, target.words[i]).length);
    out.append(wordCards({
      result, target, marks, t, open: weak?.word ?? troubled,
      clip(i) {
        const { start, end } = result.words[i];
        const url = cutClip(take, Math.max(0, start - 0.1), end + 0.1);
        clips.push(url);
        host.stopSpeech();
        play(url);
      },
      speak: (i) => (host.canSpeak(language, marks[i].text) ? () => { audio?.pause(); host.speak(marks[i].text, language); } : null),
    }));
    const look = { t, ui: host.ui() };
    const sentence = sentenceMarks(result);
    if (sentence) out.append(sentenceCard(sentence, look));
    const own = sample && rhythmOfResult(result);
    const model = own && sampleRhythm(sample, target);
    if (model) out.append(rhythmCard(model, own, marks.map((m) => m.text), look));
  }

  /** The rhythm of what the learner heard: eSpeak's audio is timed by the scorer, once; null when it cannot be told. */
  function sampleRhythm(sample, target) {
    if (sample.rhythm === undefined) {
      if (sample.scored) sample.rhythm = rhythmOfResult(sample.scored);
      else sample.rhythm = sample.seconds ? rhythmOfEvents(sample.events, sample.seconds, target) : null;
    }
    return sample.rhythm;
  }

  /** The whole take and the browser voice, to compare by ear (D10-A); a single word is played from its card. */
  function replay(ctx, marks) {
    const row = el("div", { className: "pr-replay" });
    const button = (label, onClick, extra = {}) => {
      const node = el("button", { type: "button", className: "btn", ...extra });
      setLabel(node, ...label);
      node.addEventListener("click", onClick);
      row.append(node);
      return node;
    };
    button(["▶", t("practice_own_all")], () => { host.stopSpeech(); play(state.take.url); }).dataset.replay = "own";
    if (!ctx.stage) button(["🔊", t("practice_voice")], () => { audio?.pause(); ctx.hear(); }, { disabled: !host.canSpeak(ctx.language, ctx.item.text) }).dataset.replay = "voice";
    const { run } = ctx;
    // marks = null: the take was not heard, so there is nothing for canNext to judge
    if (run && (marks ? run.canNext?.(marks) ?? true : !run.canNext)) button(["", `${t("review_next")} ›`], run.next, { className: "btn primary" }).dataset.replay = "next";
    return row;
  }

  function bindGuideLinks(node) {
    node.addEventListener("click", (event) => {
      const button = event.target.closest(".tip-more");
      if (button) host.openGuide(button.dataset.file, button.dataset.anchor);
    });
  }

  function openOutside() {
    const url = location.href;
    // Android: an intent opens Chrome; elsewhere copy the link for Safari
    if (/Android/i.test(navigator.userAgent)) location.href = `intent://${url.replace(/^https?:\/\//u, "")}#Intent;scheme=https;package=com.android.chrome;end`;
    else navigator.clipboard?.writeText(url).then(() => alert(t("practice_link_copied")), () => {});
  }

  const game = createGame({ host, el, fold, go, panel, targetFor: (language, text) => targets.get(`${language}/${text}`) ?? null, ownLists: freeText });

  const api = {
    leave() { release(); document.body.classList.remove("in-round"); if (state.take) URL.revokeObjectURL(state.take.url); state.take = null; },
    show(route) {
      if (route) state.route = { language: route.language in LANGUAGE_FLAGS ? route.language : state.route.language, lesson: route.lesson, item: route.item, text: route.text ?? null };
      settle();
    },
    rerender: render,
    strictness,
    setStrictness(value) { store.set(STRICTNESS_KEY, String(value)); },
  };
  return api;
}

/** An icon and its name; on the stage only the icon is seen (styles.css), the name is the tooltip and what a screen reader says. */
function setLabel(button, icon, name) {
  button.replaceChildren(icon && `${icon} `, el("span", { className: "lbl", textContent: name }));
  button.title = icon && name;
}

const stripTags = (html) => html.replace(/<[^>]+>/gu, "");
const escapeHtml = (text) => text.replace(/[&<>"]/gu, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function mark(strip, step) {
  for (const node of strip.querySelectorAll("[data-step]")) node.classList.toggle("on", node.dataset.step === step);
}
