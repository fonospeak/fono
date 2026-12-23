// Browser smoke test: drives the page in headless Chrome through the main flows.
//   npm run test:browser          (needs Chrome; set CHROME_PATH if it is not in the usual place)
// The unit tests (npm test) do not touch the page code in public/js/ui/app.js; this does.
//   SMOKE_SHARD="i/n" runs every n-th scenario, starting at the i-th (1-based), so n processes can share the suite.
//   SMOKE_ONLY="regex" runs the scenarios whose name matches.
// Interface words come from i18n.js, so changing them does not break a scenario.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { LANGUAGE_NAMES, MODE_EMOJI, translate } from "../public/js/ui/i18n.js";

const vi = (key, values) => translate("vi", key, values);
const en = (key, values) => translate("en", key, values);
const modeTag = (mode) => `${MODE_EMOJI[mode]} ${vi(`tag_${mode}`)}`;
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A message of the interface as a pattern, each {placeholder} standing for any text. */
const viPattern = (key) => new RegExp(vi(key, new Proxy({}, { get: () => "\0" })).split("\0").map(escapeRegExp).join(".+?"), "u");

const ROOT = fileURLToPath(new URL("../public/", import.meta.url));
const TYPES = { ".gz": "application/gzip", ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".wasm": "application/wasm", ".txt": "text/plain" };
const CHROME = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((path) => path && existsSync(path));
if (!CHROME) { console.error("Chrome not found: set CHROME_PATH"); process.exit(2); }

const server = createServer(async (request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, "http://x").pathname)).replace(/^(\.\.[/\\])+/, "");
  try {
    const file = join(ROOT, path.endsWith("/") ? `${path}index.html` : path);
    const data = await readFile(file); // read first: a missing file (favicon.ico on a guide page) must still answer 404
    response.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" });
    response.end(data);
  } catch { response.writeHead(404).end("not found"); }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}/`;

// The practice scenario that scores a take runs only with PRACTICE_FILES (a folder with model.onnx and
// pronunciada-en.bin, served in place of Hugging Face) and PRACTICE_WAV (a recording the fake microphone plays).
const PRACTICE_FILES = process.env.PRACTICE_FILES;
const PRACTICE_WAV = process.env.PRACTICE_WAV;
const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", ...(PRACTICE_WAV ? [`--use-file-for-fake-audio-capture=${PRACTICE_WAV}`] : [])],
});
let failed = 0;
const results = [];
const [shard, shards] = (process.env.SMOKE_SHARD ?? "1/1").split("/").map(Number);
const only = new RegExp(process.env.SMOKE_ONLY ?? "");
let matched = 0;

async function scenario(name, run, url = base, { before = null, firstVisit = false } = {}) {
  if (!only.test(name) || matched++ % shards !== shard - 1) return;
  const context = await browser.createBrowserContext(); // fresh storage: a scenario does not see the settings of another
  const page = await context.newPage();
  const errors = [];
  page.requests = []; // what the page downloads, to see what is loaded lazily
  page.on("request", (request) => page.requests.push(new URL(request.url()).pathname));
  if (!url.includes("#") && !url.includes("/guide/") && !firstVisit) { // most scenarios are about Tra âm; a first visit opens Luyện câu
    await page.evaluateOnNewDocument(() => { if (!localStorage.getItem("vietify.tab")) localStorage.setItem("vietify.tab", "map"); });
  }
  if (before) await before(page);
  page.setDefaultTimeout(10000);
  page.on("pageerror", (error) => errors.push(error.message));
  try {
    await page.goto(url);
    if (!url.includes("/guide/")) await page.waitForFunction(() => { const status = document.getElementById("status"); return !status || status.textContent; }); // guide pages have none
    await run(page);
    assert.deepEqual(errors, [], "uncaught errors in the page");
    results.push(`ok   ${name}`);
    console.log(`ok   ${name}`);
  } catch (error) {
    failed++;
    results.push(`FAIL ${name}`);
    console.log(`FAIL ${name}\n     ${String(error.message).split("\n").join("\n     ")}`);
  } finally {
    await context.close();
  }
}

const text = (page, selector) => page.$eval(selector, (node) => node.textContent);
const count = (page, selector) => page.$$eval(selector, (nodes) => nodes.length);
const tags = (page, selector) => page.$$eval(selector, (nodes) => nodes.map((node) => node.textContent));
const typeText = async (page, value) => page.$eval("#text", (el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); }, value);
const setLanguage = (page, code) => page.$eval("#language", (el, v) => { el.value = v; el.dispatchEvent(new Event("change")); }, code);
const rows = (page) => page.waitForFunction(() => document.querySelectorAll("#results .result > .line:not(.print-only)").length === 3);

await scenario("examples: shown, one click converts, then hidden", async (page) => {
  assert.equal(await page.$eval("#examples", (el) => el.hidden), false);
  await setLanguage(page, "fr");
  assert.equal(await text(page, "#examples .link"), "Tu veux du pain ou du riz ?");
  await page.click("#examples .link");
  await rows(page);
  assert.equal(await page.$eval("#examples", (el) => el.hidden), true);
  assert.equal(await page.$eval("#view-switch", (el) => el.hidden), false);
  assert.ok((await page.evaluate(() => location.hash)).includes("l=fr"));
});

await scenario("result card: three coloured rows, chips hide and move a line", async (page) => {
  await setLanguage(page, "fr");
  await typeText(page, "Tu veux du pain ou du riz ?");
  await rows(page);
  assert.deepEqual(await tags(page, "#results .result > .line:not(.print-only) > .tag"), [modeTag("ipa"), modeTag("native"), modeTag("close")]);
  await page.evaluate((tag) => [...document.querySelectorAll("#modes .tag")].find((n) => n.textContent.includes(tag)).click(), vi("tag_close"));
  assert.deepEqual(await tags(page, "#results .result > .line:not(.print-only) > .tag"), [modeTag("ipa"), modeTag("native")]);
  await page.evaluate(() => document.querySelectorAll("#modes .il-chip")[0].querySelectorAll(".btn")[1].click());
  assert.deepEqual(await tags(page, "#results .result > .line:not(.print-only) > .tag"), [modeTag("native"), modeTag("ipa")]);
  assert.equal(await page.evaluate(() => localStorage.getItem("vietify.shown")), '["ipa","native"]');
});

await scenario("typing converts after a pause; clearing the box clears the result", async (page) => {
  await setLanguage(page, "fr");
  await typeText(page, "Merci beaucoup.");
  await rows(page);
  assert.ok((await text(page, "#results .line.close output")).length > 0);
  await typeText(page, "");
  await page.waitForFunction(() => document.querySelectorAll("#results .result").length === 0);
});

await scenario("hover card in the interface language; hint goes after the first hover", async (page) => {
  await setLanguage(page, "fr");
  await typeText(page, "Bonjour");
  await rows(page);
  assert.equal(await page.$eval("#hover-hint", (el) => el.hidden), false);
  await page.select("#ui-language", "en");
  await page.hover("#results .line.ipa .u");
  await page.waitForFunction(() => document.querySelector(".tip") && !document.querySelector(".tip").hidden);
  const card = await text(page, ".tip");
  assert.ok(card.includes(en("tag_close")) && card.includes(en("tag_native")), card);
  assert.equal(await page.$eval("#hover-hint", (el) => el.hidden), true);
  assert.equal(await text(page, "#guide-open"), en("guide"));
});

await scenario("intro: shown on a first visit, its button converts, × hides it for good", async (page) => {
  assert.equal(await page.$eval("#intro", (el) => el.hidden), false);
  await setLanguage(page, "en-us");
  await page.click("#intro-try");
  await rows(page);
  assert.equal(await page.$eval("#text", (el) => el.value), "I think these three things are worth it.");
  await page.click("#intro-close");
  assert.equal(await page.$eval("#intro", (el) => el.hidden), true);
  await page.reload();
  await page.waitForFunction(() => document.getElementById("status").textContent);
  assert.equal(await page.$eval("#intro", (el) => el.hidden), true);
});

await scenario("ladder: the steps of the shown lines, a step lights its row, a hidden line loses its step", async (page) => {
  await setLanguage(page, "en-us");
  await typeText(page, "think");
  await rows(page);
  assert.deepEqual(await tags(page, '#results .ladder button:not([data-step="practice"])'), [`① ${vi("tag_native")}`, `② ${vi("tag_close")}`, `③ ${vi("tag_ipa")}`, `🔊 ${vi("ladder_listen")}`]);
  await page.click('#results .ladder button[data-step="close"]');
  assert.equal(await page.$eval("#results .line.close", (el) => el.classList.contains("flash")), true);
  await page.evaluate((tag) => [...document.querySelectorAll("#modes .tag")].find((n) => n.textContent.includes(tag)).click(), vi("tag_close"));
  assert.deepEqual(await tags(page, '#results .ladder button:not([data-step="practice"])'), [`① ${vi("tag_native")}`, `③ ${vi("tag_ipa")}`, `🔊 ${vi("ladder_listen")}`]);
});

await scenario("hover card: the mistake Vietnamese speakers make, with its kind; r gets the northern-accent note", async (page) => {
  await setLanguage(page, "en-us");
  await typeText(page, "think very job");
  await rows(page);
  const hint = await text(page, "#hover-hint");
  assert.ok(hint.includes(vi("hover_hint")), hint);
  const cardOf = async (symbol) => {
    await page.evaluate((s) => [...document.querySelectorAll("#results .line.ipa .u")].find((n) => n.textContent === s)
      .dispatchEvent(new MouseEvent("mouseover", { bubbles: true })), symbol);
    await page.waitForFunction(() => document.querySelector(".tip") && !document.querySelector(".tip").hidden);
    return text(page, ".tip");
  };
  const theta = await cardOf("θ");
  assert.ok(theta.includes("thinh") && theta.includes(vi("u_kind_sound")), theta);
  const r = await cardOf("ɹ");
  assert.ok(r.includes(vi("u_dialect_r")), r);
  const j = await cardOf("dʒ");
  assert.ok(j.includes(vi("u_dialect_gi")), j);
});

await scenario("stress: capitals get a hint and a card that open the language's stress section; French has none", async (page) => {
  await setLanguage(page, "en-us");
  await typeText(page, "computer");
  await rows(page);
  assert.equal(await page.$eval("#stress-hint", (el) => el.hidden), false);
  await page.evaluate(() => [...document.querySelectorAll("#results .line.native .u")].find((n) => n.textContent === "IU")
    .dispatchEvent(new MouseEvent("mouseover", { bubbles: true })));
  await page.waitForFunction(() => document.querySelector(".tip") && !document.querySelector(".tip").hidden);
  const card = await text(page, ".tip");
  assert.ok(card.includes(vi("u_stress")) && card.includes("EN-122"), card);
  await page.click("#stress-how");
  await page.waitForFunction(() => !document.getElementById("guide-drawer").hidden);
  const src = await page.$eval("#guide-frame", (el) => el.getAttribute("src"));
  assert.ok(src.includes("en.html") && src.endsWith("#en-122"), src);
  await page.keyboard.press("Escape");
  await setLanguage(page, "fr");
  await typeText(page, "Bonjour");
  await page.waitForFunction(() => document.getElementById("stress-hint").hidden);
});

await scenario("feedback: the card link fills an issue with the text; the footer links the issues", async (page) => {
  await setLanguage(page, "fr");
  await typeText(page, "Bonjour");
  await rows(page);
  const href = await page.$eval("#results .feedback", (el) => el.href);
  assert.ok(href.startsWith("https://github.com/fonospeak/fono/issues/new?") && href.includes("Bonjour"), href);
  assert.equal(await page.$eval("#feedback-foot", (el) => el.href), "https://github.com/fonospeak/fono/issues/new");
});

await scenario("install: hidden until the browser offers it, then one click opens its prompt", async (page) => {
  assert.equal(await page.$eval("#install", (el) => el.hidden), true);
  await page.evaluate(() => {
    const event = new Event("beforeinstallprompt");
    event.prompt = () => { window.prompted = true; };
    event.userChoice = Promise.resolve({ outcome: "accepted" });
    window.dispatchEvent(event);
  });
  assert.equal(await page.$eval("#install", (el) => el.hidden), false);
  assert.equal(await text(page, "#install"), vi("install_desktop")); // headless Chrome has a mouse: the desktop label
  await page.click("#install");
  await page.waitForFunction(() => window.prompted && document.getElementById("install").hidden);
});

await scenario("share card and app manifest are in the page head", async (page) => {
  const meta = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll("meta[property^='og:'], meta[name^='twitter:']")]
    .map((m) => [m.getAttribute("property") ?? m.getAttribute("name"), m.content])));
  assert.equal(meta["og:image"], "https://fonospeak.github.io/fono/og.png");
  assert.match(meta["og:title"], /Fono/);
  assert.equal(meta["og:site_name"], "Fono");
  assert.equal(await page.title(), meta["og:title"]);
  assert.equal(await text(page, "h1"), "Fono");
  assert.equal(meta["twitter:card"], "summary_large_image");
  const manifest = await page.evaluate(async () => (await fetch(document.querySelector("link[rel=manifest]").href)).json());
  assert.equal(manifest.icons.length, 3);
});

await scenario("selecting a word lights up the same word in the other lines", async (page) => {
  await setLanguage(page, "fr");
  await typeText(page, "Bonjour tout le monde");
  await rows(page);
  await page.evaluate(() => {
    const word = document.querySelector("#results .line.ipa .w");
    const range = document.createRange();
    range.selectNodeContents(word);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
  });
  await page.waitForFunction(() => document.querySelectorAll("#results .w.hl").length >= 2);
});

await scenario("sentence view: pairs, order chips, speak selection, back to the whole text", async (page) => {
  await setLanguage(page, "fr");
  await typeText(page, "Bonjour tout le monde. Ça va bien ?");
  await rows(page);
  await page.click('#view-switch [data-view="sentences"]');
  await page.waitForFunction(() => document.querySelectorAll("#results .pair").length === 2);
  assert.equal(await count(page, "#results .play"), 2);
  assert.deepEqual(await tags(page, "#results .pair:first-child .tag"), [vi("tag_src"), modeTag("ipa"), modeTag("close"), modeTag("native")]);
  await page.evaluate(() => document.querySelectorAll("#modes .il-chip")[2].querySelectorAll(".btn")[0].click());
  assert.deepEqual(await tags(page, "#results .pair:first-child .tag"), [vi("tag_src"), modeTag("ipa"), modeTag("native"), modeTag("close")]);
  await page.evaluate(() => {
    const source = document.querySelectorAll("#results .pair")[1].querySelector(".line.src .text");
    const range = document.createRange();
    range.setStart(source.firstChild, 0);
    range.setEnd(source.firstChild, 1);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
  });
  await page.waitForFunction((label) => document.getElementById("speak-label").textContent === label, {}, vi("speak_selection"));
  await page.click('#view-switch [data-view="all"]');
  await rows(page);
});

// a voice that records what is spoken: window.spoken
const fakeVoice = (page) => page.evaluateOnNewDocument(() => {
  window.spoken = [];
  const voice = { name: "Fake", lang: "fr-FR", localService: false, default: true, voiceURI: "fake" };
  const english = { name: "Fake", lang: "en-US", localService: false, default: false, voiceURI: "fake-en" };
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } }; // the real one rejects a voice that is not the browser's own
  Object.defineProperty(window, "speechSynthesis", { value: {
    getVoices: () => [voice, english], cancel() {}, addEventListener() {}, removeEventListener() {},
    speak(utterance) { window.spoken.push(utterance.text); setTimeout(() => utterance.onend?.({}), 0); },
  } });
});
const selectIn = (page, selector, from, to) => page.evaluate((selector, from, to) => {
  const words = document.querySelectorAll(selector);
  const range = document.createRange();
  range.setStartBefore(words[from]);
  range.setEndAfter(words[to]);
  getSelection().removeAllRanges();
  getSelection().addRange(range);
}, selector, from, to);

await scenario("sentence view: the icon of a sentence reads the selected part of its source, the other icons the whole sentence", async (page) => {
  await setLanguage(page, "fr");
  await typeText(page, "Bonjour tout le monde. Ça va bien ?");
  await rows(page);
  await page.click('#view-switch [data-view="sentences"]');
  await page.waitForFunction(() => document.querySelectorAll("#results .pair").length === 2);
  await selectIn(page, "#results .pair:first-child .line.src .w", 1, 2);
  await page.waitForFunction((title) => document.querySelector("#results .pair:first-child .play").title === title, {}, vi("speak_sentence_part"));
  assert.equal(await page.$eval("#results .pair:nth-child(2) .play", (el) => el.title), vi("speak_sentence"));
  await page.click("#results .pair:first-child .play");
  await page.waitForFunction(() => window.spoken.length === 1);
  assert.equal(await page.evaluate(() => window.spoken[0]), "tout le");
  await page.click("#results .pair:nth-child(2) .play");
  await page.waitForFunction(() => window.spoken.length === 2);
  assert.equal(await page.evaluate(() => window.spoken[1]), "Ça va bien ?");
}, base, { before: fakeVoice });

await scenario("sentence view: a word selected in a converted row is read from its source word", async (page) => {
  await setLanguage(page, "fr");
  await typeText(page, "Bonjour tout le monde. Ça va bien ?");
  await rows(page);
  await page.click('#view-switch [data-view="sentences"]');
  await page.waitForFunction(() => document.querySelectorAll("#results .pair").length === 2);
  await selectIn(page, "#results .pair:first-child .line.ipa .w", 0, 0);
  await page.waitForFunction((title) => document.querySelector("#results .pair:first-child .play").title === title, {}, vi("speak_sentence_part"));
  await page.click("#results .pair:first-child .play");
  await page.waitForFunction(() => window.spoken.length === 1);
  assert.equal(await page.evaluate(() => window.spoken[0]), "Bonjour");
}, base, { before: fakeVoice });

const toSentences = async (page, count) => {
  await page.click('#view-switch [data-view="sentences"]');
  await page.waitForFunction((n) => document.querySelectorAll("#results .pair").length === n, {}, count);
};
const visible = (page, selector) => page.$eval(selector, (el) => !el.hidden && getComputedStyle(el).display !== "none");

await scenario("sentence view: a pop-up speaker next to the selection reads it; gone when the selection goes; never in the whole-text view", async (page) => {
  await setLanguage(page, "fr");
  await typeText(page, "Bonjour tout le monde. Ça va bien ?");
  await rows(page);
  await selectIn(page, "#results .result > .line.ipa .w", 0, 1); // whole-text view: nothing
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.equal(await visible(page, "#sel-speak"), false);
  await toSentences(page, 2);
  await selectIn(page, "#results .pair:first-child .line.src .w", 1, 2);
  await page.waitForFunction(() => !document.getElementById("sel-speak").hidden);
  const box = await page.evaluate(() => {
    const rects = [...getSelection().getRangeAt(0).getClientRects()];
    const last = rects[rects.length - 1];
    const b = document.getElementById("sel-speak").getBoundingClientRect();
    return { top: b.top, bottom: b.bottom, left: b.left, selTop: last.top, selBottom: last.bottom, selRight: last.right };
  });
  assert.ok(box.top < box.selBottom + 2 && box.bottom > box.selTop - 2, `no vertical overlap with the selection: ${JSON.stringify(box)}`);
  assert.ok(box.left >= box.selRight - 4, `button is left of the selection end: ${JSON.stringify(box)}`);
  await page.click("#sel-speak");
  await page.waitForFunction(() => window.spoken.length === 1);
  assert.equal(await page.evaluate(() => window.spoken[0]), "tout le");
  await page.evaluate(() => getSelection().removeAllRanges());
  await page.waitForFunction(() => document.getElementById("sel-speak").hidden);
}, base, { before: fakeVoice });

await scenario("guide page: a speaker after an example word reads it, a second click stops it; IPA examples have none", async (page) => {
  await page.waitForSelector(".ex-play");
  await page.evaluate(() => [...document.querySelectorAll(".ex-word")].find((w) => w.textContent === "church").parentElement.querySelector(".ex-play").click());
  await page.waitForFunction(() => window.spoken.length === 1);
  assert.deepEqual(await page.evaluate(() => window.spoken), ["church"]);
  assert.equal(await page.evaluate(() => document.querySelectorAll('li[data-lang="ipa"] .ex-play').length), 0);
}, `${base}guide/en.html`, { before: fakeVoice });

await scenario("sentence view: hovering a sound lights its source word in that sentence only; the whole-text view lights nothing", async (page) => {
  await setLanguage(page, "fr");
  await typeText(page, "Bonjour tout le monde. Ça va bien ?");
  await rows(page);
  await page.hover("#results .result > .line.native .u");
  await new Promise((resolve) => setTimeout(resolve, 400));
  assert.equal(await count(page, ".src-hl"), 0);
  await page.mouse.move(0, 0);
  await toSentences(page, 2);
  await page.hover("#results .pair:first-child .line.native .u");
  await page.waitForFunction(() => document.querySelectorAll("#results .pair:first-child .line.src .src-hl").length > 0);
  assert.equal(await count(page, "#results .pair:nth-child(2) .src-hl"), 0);
  assert.equal(await count(page, "#results .pair:first-child .line:not(.src) .src-hl"), 0);
  await page.mouse.move(0, 0);
  await page.waitForFunction(() => document.querySelectorAll(".src-hl").length === 0);
  await page.hover("#results .pair:first-child .line.native .u");
  await page.waitForFunction(() => document.querySelectorAll(".src-hl").length > 0);
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.querySelectorAll(".src-hl").length === 0);
});

await scenario("Chinese sentence view: the icon reads the characters of the word selected in the pinyin row", async (page) => {
  await setLanguage(page, "ch");
  await typeText(page, "你好。我很好！");
  await page.waitForFunction(() => document.querySelectorAll("#results .result > .line:not(.print-only)").length === 4);
  await toSentences(page, 2);
  await selectIn(page, "#results .pair:first-child .line.rom .w", 0, 0);
  await page.waitForFunction((title) => document.querySelector("#results .pair:first-child .play").title === title, {}, vi("speak_sentence_part"));
  const word = await page.$eval("#results .pair:first-child .line.src .w", (el) => el.textContent);
  await page.click("#results .pair:first-child .play");
  await page.waitForFunction(() => window.spoken.length === 1);
  const spoken = await page.evaluate(() => window.spoken[0]);
  assert.equal(spoken, word);
  assert.notEqual(spoken, "你好。");
}, base, { before: (page) => page.evaluateOnNewDocument(() => {
  window.spoken = [];
  const voice = { name: "Fake", lang: "zh-CN", localService: false, default: true, voiceURI: "fake" };
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  Object.defineProperty(window, "speechSynthesis", { value: {
    getVoices: () => [voice], cancel() {}, addEventListener() {}, removeEventListener() {},
    speak(utterance) { window.spoken.push(utterance.text); setTimeout(() => utterance.onend?.({}), 0); },
  } });
}) });

await scenario("a sentence: Tab to it and Enter reads it, lit while it is read; Escape stops", async (page) => {
  await setLanguage(page, "fr");
  await typeText(page, "Bonjour tout le monde. Ça va bien ?");
  await rows(page);
  await page.click('#view-switch [data-view="sentences"]');
  await page.waitForFunction(() => document.querySelectorAll("#results .pair").length === 2);
  await page.focus("#results .pair:nth-child(2)");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector("#results .pair:nth-child(2).reading"));
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector("#results .pair.reading"));
});

await scenario("the clear icon empties the box and the result, and the examples come back", async (page) => {
  await setLanguage(page, "fr");
  assert.equal(await page.$eval("#text-clear", (el) => el.hidden), true);
  await typeText(page, "Bonjour");
  await rows(page);
  assert.equal(await page.$eval("#text-clear", (el) => el.hidden), false);
  await page.click("#text-clear");
  assert.equal(await page.$eval("#text", (el) => el.value), "");
  assert.equal(await count(page, "#results .result"), 0);
  assert.equal(await page.$eval("#examples", (el) => el.hidden), false);
  assert.equal(await page.$eval("#text-clear", (el) => el.hidden), true);
});

await scenario("print: only the results, with the original text", async (page) => {
  await setLanguage(page, "fr");
  await typeText(page, "Tu veux du pain ou du riz ?");
  await rows(page);
  await page.emulateMediaType("print");
  const shown = (selector) => page.$eval(selector, (el) => getComputedStyle(el).display !== "none");
  assert.equal(await shown(".card"), false);
  assert.equal(await shown(".top"), false);
  assert.equal(await shown("#results .line.src"), true);
  assert.equal(await shown("#results .line.ipa"), true);
  await page.emulateMediaType("screen");
  assert.equal(await shown("#results .line.src"), false);
});

await scenario("changing the language converts again", async (page) => {
  await setLanguage(page, "fr");
  await typeText(page, "Bonjour");
  await rows(page);
  const before = await text(page, "#results .line.close output");
  await setLanguage(page, "de");
  await page.waitForFunction((was) => document.querySelector("#results .line.close output")?.textContent !== was, {}, before);
});

await scenario("flags: one per language, the clicked one picks the language and is marked", async (page) => {
  const pressed = () => page.$$eval("#flags .flag[aria-pressed=true]", (nodes) => nodes.map((node) => node.textContent));
  assert.equal(await count(page, "#flags .flag"), 14);
  assert.deepEqual(await pressed(), ["🇺🇸"]);
  await page.click(`#flags .flag[title="${LANGUAGE_NAMES.vi.ja}"]`);
  assert.equal(await page.$eval("#language", (el) => el.value), "ja");
  assert.deepEqual(await pressed(), ["🇯🇵"]);
});

await scenario("a shared link marks the flag of its language", async (page) => {
  assert.deepEqual(await page.$$eval("#flags .flag[aria-pressed=true]", (nodes) => nodes.map((node) => node.textContent)), ["🇫🇷"]);
}, `${base}#l=fr&t=Bonjour`);

await scenario("wrong script and invalid input: a short message, the detail folded", async (page) => {
  await setLanguage(page, "ch");
  await typeText(page, "こんにちは");
  await page.waitForFunction((message) => document.getElementById("status").textContent.includes(message), {}, vi("script_ch"));
  await page.click("#convert");
  assert.ok((await text(page, "#hint")).includes(vi("hint_ch")));
  await setLanguage(page, "ja");
  await typeText(page, "xyzq");
  await page.click("#convert");
  await page.waitForFunction(() => document.querySelector("#notes details pre"));
  assert.ok((await text(page, "#notes details pre")).includes("xyzq"));
});

await scenario("a shared link opens converted", async (page) => {
  assert.equal(await page.$eval("#text", (el) => el.value), "Bonjour tout le monde");
  assert.equal(await page.$eval("#language", (el) => el.value), "fr");
  await rows(page);
}, `${base}#l=fr&t=Bonjour%20tout%20le%20monde`);

await scenario("a file: line list, show more, file over 1000 lines goes stale on a language change", async (page) => {
  const lines = Array.from({ length: 1100 }, (_, i) => `Bonjour ${i}`).join("\n");
  await page.$eval("#file", (input, content) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([content], "long.txt", { type: "text/plain" }));
    input.files = transfer.files;
    input.dispatchEvent(new Event("change"));
  }, lines);
  await page.waitForFunction(() => document.getElementById("file-label").textContent.includes("long.txt"));
  await setLanguage(page, "fr");
  await page.click("#convert");
  await page.waitForFunction(() => document.querySelectorAll("#results .batch-line").length === 200);
  await page.click("#results .result > .btn");
  await page.waitForFunction(() => document.querySelectorAll("#results .batch-line").length === 400);
  await setLanguage(page, "de");
  await page.waitForFunction(() => document.getElementById("results").classList.contains("stale"));
});

const pinyinTags = (page) => tags(page, "#results .result > .line:not(.print-only) > .tag");

await scenario("Chinese characters: pinyin row, three converted rows, edit puts the pinyin in the box", async (page) => {
  await setLanguage(page, "ch");
  assert.ok(!page.requests.some((path) => path.includes("pinyin-pro")), "pinyin-pro is not loaded before it is needed");
  await typeText(page, "我喜欢北京的花儿。2026年");
  await page.waitForFunction(() => document.querySelectorAll("#results .result > .line:not(.print-only)").length === 4);
  assert.deepEqual(await pinyinTags(page), [vi("tag_rom"), modeTag("ipa"), modeTag("native"), modeTag("close")]);
  assert.equal(await text(page, "#results .line.rom output"), "wǒ xǐhuan běijīng de huār. nián");
  assert.ok(page.requests.some((path) => path.includes("pinyin-pro@")), "pinyin-pro is loaded by the first conversion");
  assert.ok((await text(page, "#notes")).includes("2026"), "the numbers that are not read are in the notes");
  assert.ok((await page.evaluate(() => location.hash)).includes("t=%E6%88%91"), "the link holds the characters");
  await page.click("#results .line.rom .btn:last-child");
  await page.waitForFunction(() => document.getElementById("text").value.startsWith("wǒ xǐhuan"));
  await page.waitForFunction(() => document.querySelectorAll("#results .result > .line:not(.print-only)").length === 3);
  assert.equal(await page.$eval("#speak", (el) => el.disabled), true, "there is no voice for pinyin");
});

await scenario("Chinese sentence view: characters, pinyin, then the converted lines", async (page) => {
  await setLanguage(page, "ch");
  await typeText(page, "你好。我很好！");
  await page.waitForFunction(() => document.querySelectorAll("#results .result > .line:not(.print-only)").length === 4);
  await page.click('#view-switch [data-view="sentences"]');
  await page.waitForFunction(() => document.querySelectorAll("#results .pair").length === 2);
  assert.deepEqual(await tags(page, "#results .pair:first-child .tag"), [vi("tag_src"), vi("tag_rom"), modeTag("ipa"), modeTag("close"), modeTag("native")]);
  assert.equal(await text(page, "#results .pair:first-child .line.src .text"), "你好。");
  assert.equal(await text(page, "#results .pair:first-child .line.rom .text"), "nǐhǎo.");
  await page.evaluate(() => { // select the characters: the pinyin and the converted words light up
    const word = document.querySelector("#results .pair .line.src .w");
    const range = document.createRange();
    range.selectNodeContents(word);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
  });
  await page.waitForFunction(() => document.querySelectorAll("#results .pair:first-child .line:not(.src) .w.hl").length >= 3);
});

await scenario("a file of Chinese characters: each line shows the characters and their pinyin", async (page) => {
  await setLanguage(page, "ch");
  await page.$eval("#file", (input) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(["你好\n\n谢谢你"], "hanzi.txt", { type: "text/plain" }));
    input.files = transfer.files;
    input.dispatchEvent(new Event("change"));
  });
  await page.waitForFunction(() => document.getElementById("file-label").textContent.includes("hanzi.txt"));
  await page.click("#convert");
  await page.waitForFunction(() => document.querySelectorAll("#results .batch-line").length === 2);
  assert.deepEqual(await tags(page, "#results .batch-line .src"), [`${vi("line", { n: 1 })}: 你好 (nǐhǎo)`, `${vi("line", { n: 3 })}: 谢谢你 (xièxie nǐ)`]);
});

await scenario("Japanese kanji: the page asks before it downloads the dictionary, then converts; kana need no dictionary", async (page) => {
  await setLanguage(page, "ja");
  await typeText(page, "ありがとうございます");
  await page.waitForFunction(() => document.querySelectorAll("#results .result > .line:not(.print-only)").length === 4); // kana only: no dictionary, no question
  assert.ok(!page.requests.some((path) => path.includes("kuromoji")), "nothing of kuromoji for kana");
  assert.ok((await text(page, "#notes")).includes("without the dictionary"));
  await typeText(page, "私は学生です。");
  await page.waitForSelector("#results .dict-ask");
  assert.ok(!page.requests.some((path) => path.endsWith(".dat.gz") || path.endsWith("kuromoji.js")), "asked first: nothing downloaded but the size list");
  await page.click("#results .dict-ask .btn.primary");
  await page.waitForFunction(() => document.querySelectorAll("#results .result > .line:not(.print-only)").length === 4, { timeout: 60000 });
  assert.equal(await text(page, "#results .line.rom output"), "watashi wa gakusei desu.");
  assert.deepEqual(await pinyinTags(page), [vi("tag_rom_ja"), modeTag("ipa"), modeTag("native"), modeTag("close")]);
  assert.equal(await page.evaluate(() => localStorage.getItem("vietify.jaDict")), "1");
  assert.ok(page.requests.filter((path) => path.includes("/dict/") && path.endsWith(".dat.gz")).length >= 12);
  await page.click('#view-switch [data-view="sentences"]');
  await page.waitForFunction(() => document.querySelectorAll("#results .pair").length === 1);
  assert.deepEqual(await tags(page, "#results .pair .tag"), [vi("tag_src"), vi("tag_rom_ja"), modeTag("ipa"), modeTag("close"), modeTag("native")]);
  assert.equal(await text(page, "#results .pair .line.src .text"), "私は学生です。");
});

await scenario("Japanese: once agreed, kanji convert at once (no question)", async (page) => {
  await page.waitForFunction(() => document.querySelectorAll("#results .result > .line:not(.print-only)").length === 4, { timeout: 60000 });
  assert.equal(await text(page, "#results .line.rom output"), "nippon e iku");
  assert.equal(await page.$$eval("#results .dict-ask", (nodes) => nodes.length), 0);
}, `${base}#l=ja&t=${encodeURIComponent("日本へ行く")}`, { before: (page) => page.evaluateOnNewDocument(() => localStorage.setItem("vietify.jaDict", "1")) });

await scenario("a shared link with Chinese characters opens converted", async (page) => {
  assert.equal(await page.$eval("#text", (el) => el.value), "你好");
  await page.waitForFunction(() => document.querySelectorAll("#results .result > .line:not(.print-only)").length === 4);
}, `${base}#l=ch&t=${encodeURIComponent("你好")}`);

await scenario("eSpeak: nothing downloaded for a written language, only the data of the language otherwise", async (page) => {
  await page.waitForFunction(() => document.getElementById("language").value === "ch");
  await new Promise((resolve) => setTimeout(resolve, 3500)); // past the idle preload
  assert.deepEqual(page.requests.filter((path) => path.startsWith("/espeak/")), [], "ch, ja, ko are not read by eSpeak");
  await setLanguage(page, "fr");
  await page.waitForFunction(() => document.querySelector("#examples .link"));
  await page.waitForFunction(() => performance.getEntriesByType("resource").some((entry) => entry.name.includes("fr_dict")), { timeout: 8000 });
  const loaded = page.requests.filter((path) => path.includes("/espeak/data/"));
  assert.ok(loaded.some((path) => path.endsWith("fr_dict")) && loaded.some((path) => path.endsWith("en_dict")), loaded.join(" "));
  assert.ok(!loaded.some((path) => path.endsWith("ru_dict") || path.endsWith("cmn_dict")), loaded.join(" "));
}, base, { before: (page) => page.evaluateOnNewDocument(() => localStorage.setItem("vietify.lang", "ch")) });

await scenario("eSpeak: a visitor who saves data gets the engine when a conversion needs it", async (page) => {
  await new Promise((resolve) => setTimeout(resolve, 3500));
  assert.deepEqual(page.requests.filter((path) => path.startsWith("/espeak/")), [], "no preload with Save-Data");
  await typeText(page, "Bonjour");
  await rows(page);
  assert.ok(page.requests.some((path) => path.endsWith("fr_dict")));
}, base, { before: async (page) => {
  await page.evaluateOnNewDocument(() => { localStorage.setItem("vietify.lang", "fr"); Object.defineProperty(navigator, "connection", { value: { saveData: true, effectiveType: "4g" } }); });
} });

// Headless Chrome has no Ubuntu font, so the bad glyphs cannot be seen here. What is tested is the cause:
// IPA characters must be drawn with the "Vietify IPA" stack, before system-ui, and Vietnamese must not.
// A probe span holding only ʃ and ə is put inside the element, so it takes the element's font stack.
async function ipaFonts(page, selector) {
  const session = await page.createCDPSession();
  await session.send("DOM.enable"); await session.send("CSS.enable");
  const probe = async (content) => {
    await page.evaluate((sel, text) => {
      const host = document.querySelector(sel);
      const span = document.createElement("span");
      span.id = "font-probe"; span.textContent = text;
      host.append(span);
      return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))); // let the page lay it out
    }, selector, content);
    const { root } = await session.send("DOM.getDocument", { depth: 0 });
    const { nodeId } = await session.send("DOM.querySelector", { nodeId: root.nodeId, selector: "#font-probe" });
    const { fonts } = await session.send("CSS.getPlatformFontsForNode", { nodeId });
    const family = await page.$eval("#font-probe", (el) => getComputedStyle(el).fontFamily);
    await page.$eval("#font-probe", (el) => el.remove());
    return { family, fonts: fonts.map((font) => font.familyName) };
  };
  const ipa = await probe("ʃə");
  const vietnamese = await probe("Tóm tắt");
  await session.detach();
  return { ipa, vietnamese };
}
function assertIpaFont({ ipa, vietnamese }, where) {
  assert.ok(ipa.family.startsWith('"Vietify IPA"'), `${where}: font-family ${ipa.family}`);
  assert.ok(ipa.fonts.length > 0 && ipa.fonts.every((name) => /Noto Sans|DejaVu Sans|Vietify IPA/.test(name)), `${where}: ʃ ə drawn with ${ipa.fonts}`);
  assert.ok(vietnamese.fonts.length > 0 && !vietnamese.fonts.some((name) => /Vietify IPA/.test(name)), `${where}: Vietnamese drawn with ${vietnamese.fonts}`);
}

await scenario("IPA font: results line and hover card draw IPA letters with the Vietify IPA stack", async (page) => {
  await typeText(page, "church shoe");
  await rows(page);
  assertIpaFont(await ipaFonts(page, "#results .line.ipa .w"), "ipa line");
  await page.hover("#results .line.ipa .u");
  await page.waitForFunction(() => document.querySelector(".tip") && !document.querySelector(".tip").hidden);
  assertIpaFont(await ipaFonts(page, ".tip .c-ipa"), "hover card");
}, base, { before: (page) => page.evaluateOnNewDocument(() => localStorage.setItem("vietify.lang", "en-us")) });

await scenario("IPA font: guide body, code, italics, headings and tables draw IPA letters with the Vietify IPA stack", async (page) => {
  for (const selector of ["main p", "main code", "main em", "main h2", "main td"]) {
    assertIpaFont(await ipaFonts(page, selector), `guide ${selector}`);
  }
  const face = await page.evaluate(() => [...document.fonts].filter((f) => f.family.includes("Vietify IPA")).map((f) => f.style));
  assert.deepEqual(face.sort(), ["italic", "normal"]);
}, `${base}guide/en.html`);

await scenario("practice tab: lessons, an item with its map and mic; the converter's 🎙 opens the lesson item", async (page) => {
  await page.waitForFunction(() => document.querySelectorAll(".pr-lesson").length >= 16);
  assert.equal(await page.$eval("#tab-map", (node) => node.hidden), true);
  await page.click('.pr-lesson[data-lesson="EN-101"]');
  await page.waitForSelector('.pr-item-row [data-item="0"]');
  await page.click('.pr-item-row [data-item="0"]');
  await page.waitForFunction(() => document.querySelectorAll(".pr-map .line").length === 3);
  assert.equal(await text(page, ".pr-prompt"), "think");
  assert.ok(await count(page, ".pr-map .native .s") >= 2, "native line cut into syllables (S14)");
  assert.ok(await page.$(".pr-rec"), "the record button");
  assert.match(await text(page, ".pr-credit"), /Pronunciada/);
  assert.equal(await page.evaluate(() => location.hash), "#luyen=en-us/EN-101/0");
  await page.click('[data-tab="map"]');
  await typeText(page, "Thank you very much.");
  await rows(page);
  await page.waitForSelector('.ladder [data-step="practice"]');
  await page.click('.ladder [data-step="practice"]');
  await page.waitForFunction(() => !document.getElementById("tab-practice").hidden && document.querySelector(".pr-prompt")?.textContent === "Thank you very much.");
  // an English text that is no lesson item: the button opens the text itself (S13)
  await page.click('[data-tab="map"]');
  await page.$eval('.ladder [data-step="practice"]', (node) => { node.dataset.old = "1"; });
  await typeText(page, "thin glorpy");
  await page.waitForFunction((label) => { const b = document.querySelector('.ladder [data-step="practice"]'); return b && !b.dataset.old && b.textContent.includes(label); }, {}, vi("practice_try"));
  await page.click('.ladder [data-step="practice"]');
  await page.waitForFunction(() => document.querySelector(".pr-prompt")?.textContent === "thin glorpy");
  assert.equal(await page.evaluate(() => location.hash), "#luyen=en-us/~thin%20glorpy/0");
  // pressing Nói builds the target in the page (the ported text front-end): the guessed word is named
  await page.click(".pr-rec");
  await page.waitForSelector(".pr-out .dict-ask .btn.primary");
  await page.click(".pr-out .dict-ask .btn.primary");
  await page.waitForFunction(() => document.querySelector(".pr-guess")?.textContent.includes("glorpy"), { timeout: 20000 });
}, `${base}#luyen`, { before: blockScorer });

await scenario("practice: a typed text of two sentences is practised one sentence at a time", async (page) => {
  await page.waitForSelector('.pr-item-row [data-item="1"]');
  assert.equal(await text(page, ".pr-items h3"), vi("practice_text_title"));
  await page.click('.pr-item-row [data-item="1"]');
  await page.waitForFunction(() => document.querySelector(".pr-prompt")?.textContent === "How are you?");
  await page.click(".pr-panel > .linkish");
  await page.waitForSelector('.pr-item-row [data-item="0"]');
}, `${base}#luyen=en-us/~${encodeURIComponent("Hello there. How are you?")}`);

await scenario("practice: the strictness control is remembered across a reload", async (page) => {
  await page.waitForSelector(".pr-strict .seg");
  assert.deepEqual(await tags(page, ".pr-strict .seg button"), [vi("strict_understood"), vi("strict_careful"), vi("strict_native")]);
  const pressed = () => page.$$eval(".pr-strict .seg button", (b) => b.map((x) => x.getAttribute("aria-pressed")));
  assert.deepEqual(await pressed(), ["false", "true", "false"]);
  await page.click('[data-fold="strict"] > summary');
  await page.click('.pr-strict [data-strict="1"]');
  assert.deepEqual(await pressed(), ["false", "false", "true"]);
  await page.reload();
  await page.waitForSelector(".pr-strict .seg");
  assert.deepEqual(await pressed(), ["false", "false", "true"]);
}, `${base}#luyen=en-us/EN-101/0`);

await scenario("practice: a minimal-pair drill opens from its lesson, with a mic for each word", async (page) => {
  await page.waitForSelector('.pr-lesson[data-lesson="EN-101"]');
  await page.click('.pr-lesson[data-lesson="EN-101"]');
  await page.waitForSelector("[data-drill]");
  assert.deepEqual(await tags(page, "[data-drill]"), ["thin ↔ tin", "think ↔ sink"]);
  await page.click('[data-drill="0"]');
  await page.waitForSelector(".pr-drill");
  assert.equal(await page.evaluate(() => location.hash), "#luyen=en-us/EN-101:p0");
  assert.deepEqual(await tags(page, ".pr-drill .pr-drill-word .pr-prompt"), ["thin", "tin"]);
  assert.equal(await count(page, ".pr-drill .pr-rec"), 2);
  assert.match(await text(page, ".pr-drill .pr-credit"), viPattern("drill_note"));
  await page.reload();
  await page.waitForSelector(".pr-drill");
}, `${base}#luyen`);

await scenario("practice: a French typed text opens with the record button and a way back to the French lessons (S18)", async (page) => {
  await page.waitForSelector(".pr-prompt");
  assert.equal(await text(page, ".pr-prompt"), "Bonjour");
  assert.equal(await page.$eval("#language", (node) => node.value), "fr");
  assert.ok(await page.$(".pr-rec"), "the record button");
  await page.click(".pr-panel > .linkish");
  await page.waitForSelector('.pr-lesson[data-lesson="FR-103"]');
}, `${base}#luyen=fr/~Bonjour/0`);

await scenario("practice: a typed text asks once, dictionary and scorer together, before it downloads anything", async (page) => {
  const lexicons = () => page.evaluate(() => performance.getEntriesByType("resource").map((r) => r.name).filter((name) => name.includes("/practice/lex/")));
  await page.waitForSelector(".pr-rec");
  await page.click(".pr-rec");
  await page.waitForSelector(".pr-out .dict-ask");
  assert.match(await text(page, ".pr-out .dict-ask p"), /69 MB/); // 64 scorer + 5 dictionary
  await page.click(".pr-out .dict-ask .btn:not(.primary)");
  await page.waitForFunction(() => !document.querySelector(".pr-out .dict-ask"));
  assert.deepEqual(await lexicons(), []);
  await page.evaluate(() => localStorage.setItem("vietify.scorerConsent", "1")); // the scorer was agreed to with a lesson
  await page.click(".pr-rec");
  await page.waitForSelector(".pr-out .dict-ask");
  assert.match(await text(page, ".pr-out .dict-ask p"), /5 MB/);
  assert.deepEqual(await lexicons(), []);
  await page.click(".pr-out .dict-ask .btn.primary");
  await page.waitForFunction(() => performance.getEntriesByType("resource").some((r) => r.name.endsWith("/de.tsv.gz")));
}, `${base}#luyen=de/~Guten%20Tag/0`, { before: blockScorer });

await scenario("practice: a typed Korean sentence is practised as typed, no dictionary to download", async (page) => {
  await page.waitForFunction(() => document.querySelectorAll(".pr-map .line").length === 3);
  assert.equal(await text(page, ".pr-prompt"), "저는 BTS 팬이에요.");
  assert.ok(await page.$(".pr-rec"), "the record button");
  await page.click(".pr-rec");
  await page.waitForFunction(() => document.querySelector(".pr-guess")?.textContent.includes("BTS")); // not Hangul: said to be left out
  assert.ok(!page.requests.some((path) => path.includes("/practice/lex/")));
}, `${base}#luyen=ko/~${encodeURIComponent("저는 BTS 팬이에요.")}/0`);

await scenario("practice: a typed Chinese text is cut in sentences and read with jieba", async (page) => {
  await page.waitForFunction(() => document.querySelectorAll(".pr-map .line").length === 3, { timeout: 20000 });
  assert.equal(await text(page, ".pr-prompt"), "這個音樂會很好，BTS也去。");
  assert.ok(await count(page, ".pr-prompt .w") >= 9, "a mark for each character");
  await page.click(".pr-rec");
  await page.waitForFunction(() => document.querySelector(".pr-guess")?.textContent.includes("BTS"), { timeout: 20000 });
  assert.match(await text(page, ".pr-guess"), new RegExp(escapeRegExp(vi("practice_script_zh")), "u"));
  assert.ok(page.requests.some((path) => path.includes("/vendor/jieba-wasm")));
}, `${base}#luyen=ch/~${encodeURIComponent("你好。這個音樂會很好，BTS也去。")}/1`);

await scenario("practice: a Chinese lesson item in characters gets its map from the pinyin", async (page) => {
  await page.waitForFunction(() => document.querySelectorAll(".pr-map .line").length === 3, { timeout: 20000 });
  assert.equal(await text(page, ".pr-prompt"), "你好");
  assert.ok(await count(page, ".pr-map .native .s") >= 2, "two syllables");
}, `${base}#luyen=ch/ZH-108/0`);

await scenario("practice: the sounds often wrong are listed with their lesson; the list clears for good", async (page) => {
  await page.waitForSelector(".pr-trouble [data-sound]");
  assert.deepEqual(await page.$$eval(".pr-trouble [data-sound]", (n) => n.map((x) => x.dataset.sound)), ["θ"]);
  await page.click(".pr-trouble [data-lesson]");
  await page.waitForSelector(".pr-item-row");
  assert.match(await page.evaluate(() => location.hash), /^#luyen=en-us\/EN-\d+$/u);
  await page.click(".pr-items > .linkish"); // back to all lessons
  await page.waitForSelector(".pr-trouble .pr-clear");
  await page.click(".pr-trouble .pr-clear");
  await page.reload();
  await page.waitForFunction(() => document.querySelectorAll(".pr-lesson").length >= 16);
  assert.equal(await page.$(".pr-trouble"), null);
}, `${base}#luyen`, {
  async before(page) {
    await page.evaluateOnNewDocument(() => {
      if (!sessionStorage.getItem("seeded")) {
        sessionStorage.setItem("seeded", "1");
        localStorage.setItem("vietify.progress", JSON.stringify({ "en-us": { θ: { ipa: "θ", slot: "onset", stress: 1, miss: 2, hit: 0, last: 1 } } }));
      }
    });
  },
});

await scenario("practice: Hindi has no 🎙 on the converter", async (page) => {
  await setLanguage(page, "hi");
  await typeText(page, "नमस्ते");
  await rows(page);
  await new Promise((resolve) => setTimeout(resolve, 500));
  assert.equal(await page.$('.ladder [data-step="practice"]'), null);
});

await scenario("the header fits a phone: no sideways scroll", async (page) => {
  for (const width of [375, 320]) {
    await page.setViewport({ width, height: 700 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width} px`);
  }
});

await scenario("practice: the daily review goes through the items of the due sounds and ends with a summary", async (page) => {
  await page.waitForSelector(".pr-review .btn");
  assert.ok((await text(page, ".pr-review")).includes(vi("review_left", { n: 2 })));
  await page.click(".pr-review .btn");
  for (const n of [1, 2]) {
    await page.waitForFunction((at) => document.querySelector(".pr-review")?.textContent.includes(at), {}, vi("review_at", { n, total: 2, sound: "θ" }));
    assert.ok(await page.$(".pr-rec"), "the record button");
    await page.click(".pr-review .linkish");
  }
  await page.waitForSelector(".pr-panel .pr-marks");
  assert.match(await text(page, ".pr-panel .pr-marks"), new RegExp(`θ.*${escapeRegExp(vi("review_sound_unsure"))}`, "u"));
}, `${base}#luyen`, {
  before: (page) => page.evaluateOnNewDocument(() => {
    localStorage.setItem("vietify.progress", JSON.stringify({ "en-us": { θ: { ipa: "θ", slot: "onset", stress: 1, miss: 2, hit: 0, last: 1 } } }));
  }),
});

const phraseList = { id: "my-test", language: "en-us", title: "Du lịch", items: [{ text: "Thank you very much.", vi: "Cảm ơn nhiều" }, { text: "Good morning.", vi: "Chào buổi sáng" }] };
const withPhraseList = (page, list = phraseList) => page.evaluateOnNewDocument((l) => { if (!localStorage.getItem("vietify.lists")) localStorage.setItem("vietify.lists", JSON.stringify([l])); }, list);

await scenario("phrase game: paste a list, play, skip, the end screen, and the counts stay after a reload", async (page) => {
  await page.waitForSelector('.pr-game [data-list="new"]');
  await page.click('.pr-game [data-list="new"]');
  await page.waitForSelector(".pr-editor textarea");
  assert.equal(await page.$eval('[data-game="save"]', (b) => b.disabled), true, "nothing to save yet");
  await page.$eval(".pr-editor textarea", (area) => {
    area.value = "Good morning.\tChào buổi sáng\nThank you.\tCảm ơn\nSee you.\nSee you.";
    area.dispatchEvent(new Event("input"));
  });
  assert.match(await text(page, ".pr-preview"), new RegExp(escapeRegExp(`${vi("game_found", { n: 3 })} ${vi("game_dropped_repeated", { n: 1 })}`), "u"));
  await page.type('.pr-editor input[type="text"]', "Du lịch");
  await page.click('[data-game="save"]');
  await page.waitForSelector('[data-game="start"]');
  assert.equal(await count(page, ".pr-phrases li"), 3);
  await page.click('[data-game="start"]');
  for (const n of [1, 2, 3]) {
    await page.waitForFunction((at) => document.querySelector(".pr-play")?.textContent.includes(at), {}, vi("game_at", { n, total: 3 }));
    assert.ok(await page.$(".pr-rec"), "the record button");
    assert.equal(await page.$('[data-replay="next"]'), null, "no way on before the phrase is said");
    await page.click('[data-game="skip"]');
  }
  await page.waitForSelector('.pr-game-end [data-game="retry"].primary');
  assert.equal(await page.$eval(".pr-tally", (node) => `${node.dataset.passed}/${node.dataset.total}`), "0/3");
  await page.goto(`${base}#luyen=en-us/@`);
  await page.reload();
  await page.waitForSelector(".pr-game [data-list^='my-']");
  await page.click(".pr-game [data-list^='my-']");
  await page.waitForSelector(".pr-phrases li");
  assert.ok((await tags(page, ".pr-phrases small")).every((s) => s === vi("game_skipped", { n: 1 })));
}, `${base}#luyen=en-us/@`);

await scenario("phrase game: the meaning is hidden until asked for, then stays shown; a link into a round that is gone opens the list", async (page) => {
  await page.waitForSelector('[data-game="start"]');
  await page.click('[data-game="start"]');
  await page.waitForSelector(".pr-meaning");
  assert.equal(await page.$eval(".pr-meaning span", (s) => s.hidden), true);
  await page.click(".pr-meaning .linkish");
  assert.equal(await page.$eval(".pr-meaning span", (s) => s.hidden), false);
  await page.click('[data-game="skip"]');
  await page.waitForFunction((at) => document.querySelector(".pr-play")?.textContent.includes(at), {}, vi("game_at", { n: 2, total: 2 }));
  assert.equal(await page.$eval(".pr-meaning span", (s) => s.hidden), false);
  await page.reload();
  await page.waitForSelector('[data-game="start"]');
}, `${base}#luyen=en-gb/@my-test/0`, { before: withPhraseList }); // en-gb is judged as en-us: one set of lists

if (PRACTICE_FILES && PRACTICE_WAV) {
  await scenario("practice: listen then repeat records by itself and draws both rhythms; a word opens to its sounds", async (page) => {
    await page.waitForSelector(".pr-shadow:not([disabled])");
    await page.click(".pr-shadow");
    await page.waitForFunction(() => document.querySelector(".pr-rec")?.classList.contains("on"), { timeout: 60000 }); // after the sample
    await new Promise((resolve) => setTimeout(resolve, 2500));
    await page.click(".pr-rec");
    await page.waitForSelector(".pr-sentence", { timeout: 20000 });
    assert.equal(await count(page, ".pr-sentence dd"), 3);
    const heard = !(await tags(page, ".pr-score-num")).includes("–"); // times mean nothing when a word was not heard
    if (heard) assert.equal(await count(page, ".pr-lane"), 2);
    const last = "li:last-child > button.pr-score";
    if (await page.$eval(last, (b) => b.getAttribute("aria-expanded")) !== "true") await page.click(last);
    assert.equal(await text(page, ".pr-detail h4"), "much");
    await page.click(last);
    assert.equal(await page.$(".pr-detail"), null, "a second press closes it");
  }, `${base}#luyen=en-us/EN-101/4`, { before: servePracticeFiles });

  await scenario("practice: a take is scored on the device and the result is drawn", async (page) => {
    await page.waitForSelector('.pr-item-row [data-item="0"]');
    await page.click('.pr-item-row [data-item="0"]');
    await page.waitForSelector(".pr-rec");
    await page.click(".pr-rec");
    await page.waitForFunction(() => document.querySelector(".pr-rec")?.classList.contains("on"), { timeout: 60000 }); // download + load first
    await new Promise((resolve) => setTimeout(resolve, 2000));
    await page.click(".pr-rec");
    await page.waitForFunction(() => [...document.querySelectorAll(".pr-out .pr-scores, .pr-status")].some((node) => node.textContent), { timeout: 20000 });
    const out = await page.$eval(".pr-panel", (node) => node.textContent);
    const failures = ["practice_score_failed", "practice_text_failed", "scorer_fail_memory", "scorer_fail_network", "scorer_fail_hash", "scorer_fail_unsupported"];
    assert.ok(failures.every((key) => !out.includes(vi(key))), out);
    // replay buttons, then another strictness redraws the stored result without recording again
    await page.waitForSelector(".pr-replay [data-replay='own']");
    assert.ok(await page.$(".pr-replay [data-replay='voice']"), "browser voice button");
    const grades = () => tags(page, ".pr-score-num");
    const before = await grades();
    assert.ok(before.length > 0 && before.every((n) => /^(\d{1,3}|–)$/u.test(n)), before.join());
    await page.$eval(".pr-scores", (node) => { node.dataset.old = "1"; });
    await page.click('[data-fold="strict"] > summary');
    await page.click('.pr-strict [data-strict="1"]');
    await page.waitForFunction(() => document.querySelector(".pr-scores") && !document.querySelector(".pr-scores").dataset.old);
    assert.equal(await page.$eval('.pr-strict [data-strict="1"]', (b) => b.getAttribute("aria-pressed")), "true");
    assert.deepEqual(await grades(), before, "the grade does not move with the strictness");
    assert.doesNotMatch(await page.$eval(".pr-panel", (n) => n.textContent), /\+\d+\s?%/);
  }, `${base}#luyen=en-us/EN-101`, { before: servePracticeFiles });

  await scenario("practice: a typed text is scored with a target built in the page", async (page) => {
    await page.waitForSelector(".pr-rec");
    await page.click(".pr-rec");
    await page.waitForSelector(".pr-out .dict-ask .btn.primary");
    await page.click(".pr-out .dict-ask .btn.primary");
    await page.waitForFunction(() => document.querySelector(".pr-rec")?.classList.contains("on"), { timeout: 60000 });
    await new Promise((resolve) => setTimeout(resolve, 2000));
    await page.click(".pr-rec");
    await page.waitForSelector(".pr-out .pr-scores", { timeout: 20000 });
    assert.equal(await count(page, ".pr-prompt .w.ok, .pr-prompt .w.bad"), 2, "both typed words are marked");
    assert.deepEqual(await tags(page, ".pr-score-word"), ["three", "trees"]);
    assert.ok(await count(page, ".pr-map .s.ok, .pr-map .s.bad") > 0, "map syllables are coloured (S14)");
  }, `${base}#luyen=en-us/~${encodeURIComponent("three trees")}/0`, { before: servePracticeFiles });

  await scenario("practice: both words of a drill are scored, then the hint is shown", async (page) => {
    await page.waitForSelector(".pr-drill .pr-rec");
    for (const k of [0, 1]) {
      const rec = `.pr-drill-word:nth-of-type(${k + 1}) .pr-rec`;
      await page.waitForSelector(rec);
      await page.click(rec);
      if (k === 0) { // the words have no prebuilt target: the page asks for the dictionary once
        await page.waitForSelector(".pr-out .dict-ask .btn.primary");
        await page.click(".pr-out .dict-ask .btn.primary");
      }
      await page.waitForFunction((sel) => document.querySelector(sel)?.classList.contains("on"), { timeout: 60000 }, rec);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await page.click(rec);
      await page.waitForFunction((i) => document.querySelectorAll(".pr-drill-mark")[i]?.textContent || document.querySelectorAll(".pr-drill .pr-out")[i]?.textContent, { timeout: 20000 }, k);
    }
    await page.waitForFunction(() => document.querySelector(".pr-drill-hint")?.textContent, { timeout: 20000 });
    const hint = await text(page, ".pr-drill-hint");
    assert.ok(["ok", "fix", "swap", "both"].some((key) => viPattern(`drill_hint_${key}`).test(hint)), hint);
  }, `${base}#luyen=en-us/EN-101:p0`, { before: servePracticeFiles });
}

/** The scorer files fail to load, for a scenario that agrees to the download but needs no score. */
async function blockScorer(page) {
  await page.evaluateOnNewDocument(() => {
    const real = window.fetch;
    window.fetch = (url, options) => (String(url).startsWith("https://huggingface.co/") ? Promise.reject(new TypeError("blocked")) : real(url, options));
  });
}

async function servePracticeFiles(page) {
  await page.evaluateOnNewDocument(() => localStorage.setItem("vietify.scorerConsent", "1"));
  await page.setRequestInterception(true);
  page.on("request", async (request) => {
    const url = new URL(request.url());
    if (url.hostname !== "huggingface.co") { request.continue(); return; }
    const body = await readFile(join(PRACTICE_FILES, url.pathname.split("/").pop()));
    request.respond({ status: 200, headers: { "Access-Control-Allow-Origin": "*", "Content-Length": String(body.length) }, body });
  });
}

/** Both translation services answered by the test: page.translations lists each request's service and texts. */
async function fakeTranslators(page, { fail = false } = {}) {
  page.translations = [];
  await page.setRequestInterception(true);
  page.on("request", (request) => {
    const { hostname } = new URL(request.url());
    const google = hostname === "translate.googleapis.com";
    if (!google && hostname !== "edge.microsoft.com") { request.continue(); return; }
    if (request.method() === "OPTIONS") {
      request.respond({ status: 204, headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type" } });
      return;
    }
    const texts = google ? new URLSearchParams(request.postData()).getAll("q") : JSON.parse(request.postData());
    page.translations.push({ service: google ? "google" : "microsoft", texts });
    const out = texts.map((value) => `nghĩa: ${value}`);
    request.respond({ status: fail ? 500 : 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify(google ? out : out.map((value) => ({ translations: [{ text: value }] }))) });
  });
}
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const meanings = (page) => tags(page, "#results .line.meaning .text");
const twoSentences = "Bonjour à tous.\n\nMerci <fr>beaucoup</fr>.";

await scenario("translation: off by default, converting asks no service", async (page) => {
  await setLanguage(page, "fr");
  await typeText(page, "Bonjour");
  await page.click("#convert");
  await rows(page);
  await pause(1500);
  assert.equal(await page.$eval("#translate", (el) => el.checked), false);
  assert.equal(await page.$eval("#translate-note", (el) => el.hidden), true);
  assert.equal(await count(page, "#results .line.meaning"), 0);
  assert.deepEqual(page.translations, []);
}, base, { before: fakeTranslators });

await scenario("translation: on fills one row, then one per sentence with no new request, and is remembered", async (page) => {
  await setLanguage(page, "fr");
  await typeText(page, twoSentences);
  await page.waitForSelector("#results .result");
  await page.click("#translate");
  await page.waitForFunction(() => document.querySelector("#results .line.meaning .text")?.textContent.startsWith("nghĩa"));
  assert.deepEqual(await meanings(page), ["nghĩa: Bonjour à tous.\n\nnghĩa: Merci beaucoup."]);
  assert.deepEqual(page.translations, [{ service: "google", texts: ["Bonjour à tous.", "Merci beaucoup."] }]);
  assert.equal(await text(page, "#results .line.meaning .tag"), vi("tag_meaning"));
  assert.equal(await page.$eval("#results .line.meaning .text", (el) => el.lang), "vi");
  assert.equal(await count(page, "#results .line.meaning .w, #results .line.meaning [data-g]"), 0);
  assert.equal(await page.$eval("#translate-note", (el) => el.hidden), false);
  await page.click('#view-switch [data-view="sentences"]');
  await page.waitForFunction(() => document.querySelectorAll("#results .pair .line.meaning").length === 2
    && document.querySelector("#results .pair .line.meaning .text").textContent.startsWith("nghĩa"));
  assert.deepEqual(await meanings(page), ["nghĩa: Bonjour à tous.", "nghĩa: Merci beaucoup."]);
  assert.equal(page.translations.length, 1);
  await page.reload();
  await page.waitForFunction(() => document.getElementById("status").textContent);
  assert.equal(await page.$eval("#translate", (el) => el.checked), true);
}, base, { before: fakeTranslators });

await scenario("translation: both services down gives one message, the results stay", async (page) => {
  await setLanguage(page, "fr");
  await page.click("#translate");
  await typeText(page, "Bonjour");
  await page.waitForSelector("#results .line.close"); // rows() counts the meaning row too
  await page.click("#convert");
  await page.waitForSelector("#results .line.meaning.failed");
  assert.deepEqual(await meanings(page), [vi("translate_failed")]);
  assert.ok((await text(page, "#results .line.close output")).length > 0);
  assert.deepEqual(page.translations.map((request) => request.service), ["google", "microsoft"]);
}, base, { before: (page) => fakeTranslators(page, { fail: true }) });

await scenario("translation: typing ten letters makes one request", async (page) => {
  await setLanguage(page, "fr");
  await page.click("#translate");
  await page.type("#text", "Bonsoir ", { delay: 30 });
  await pause(600); // converted, the request still waiting
  await page.type("#text", "tu", { delay: 300 });
  await page.waitForFunction(() => document.querySelector("#results .line.meaning .text")?.textContent.startsWith("nghĩa"));
  await pause(1500);
  assert.deepEqual(page.translations.map((request) => request.texts), [["Bonsoir tu"]]);
  // Convert clicked right after typing: asked at once, and the pending live conversion does not redraw
  await page.type("#text", " vas");
  await page.click("#convert");
  await page.waitForFunction(() => document.querySelector("#results .line.meaning .text")?.textContent === "nghĩa: Bonsoir tu vas");
  await page.$eval("#results .result", (node) => { node.dataset.old = "1"; });
  await pause(700);
  assert.equal(await count(page, "#results .result[data-old]"), 1);
  assert.equal(page.translations.length, 2);
}, base, { before: fakeTranslators });

await scenario("translation: pinyin gets a hint and no row; English into English gets none", async (page) => {
  await page.click("#translate");
  await setLanguage(page, "ch");
  await typeText(page, "nǐ hǎo");
  await page.waitForSelector("#results .result");
  assert.equal(await page.$eval("#translate-hint", (el) => el.hidden), false);
  assert.equal(await count(page, "#results .line.meaning"), 0);
  await page.select("#ui-language", "en");
  await setLanguage(page, "en-us");
  await typeText(page, "hello");
  await page.waitForFunction(() => document.querySelector("#results .line.native")?.textContent.length > 0 && document.getElementById("translate-hint").hidden);
  await pause(1500);
  assert.equal(await count(page, "#results .line.meaning"), 0);
  assert.deepEqual(page.translations, []);
}, base, { before: fakeTranslators });

await scenario("phrase game: an own list is edited and keeps its id, then deleted after being asked once", async (page) => {
  await page.waitForSelector('[data-game="edit"]');
  await page.click('[data-game="edit"]');
  await page.waitForSelector(".pr-editor textarea");
  assert.equal(await page.$eval(".pr-editor textarea", (a) => a.value), "Thank you very much.\tCảm ơn nhiều\nGood morning.\tChào buổi sáng");
  await page.$eval(".pr-editor textarea", (area) => { area.value += "\nSee you."; area.dispatchEvent(new Event("input")); });
  await page.click('[data-game="save"]');
  await page.waitForSelector('[data-game="start"]');
  assert.equal(await count(page, ".pr-phrases li"), 3);
  assert.match(page.url(), /@my-test$/);
  await page.click('[data-game="delete"]');
  await page.click('[data-game="delete-no"]');
  await page.click('[data-game="delete"]');
  await page.click('[data-game="delete-yes"]');
  await page.waitForSelector('.pr-game [data-list="new"]');
  assert.equal(await count(page, ".pr-game [data-list^='my-']"), 0);
  assert.equal(await page.evaluate(() => localStorage.getItem("vietify.lists")), "[]");
}, `${base}#luyen=en-us/@my-test`, { before: withPhraseList });

await scenario("phrase game: a backup downloaded on one device restores the list and counts on another", async (page) => {
  await page.waitForSelector('[data-game="backup"]');
  await page.evaluate(() => {
    localStorage.setItem("vietify.phrases", JSON.stringify({ en: { "Good morning.": { pass: 1, fail: 2, skip: 0, last: 3 } } }));
    URL.revokeObjectURL = () => {}; // the test reads the blob after the click
    HTMLAnchorElement.prototype.click = function () { window.downloaded = [this.download, this.href]; };
  });
  await page.click('[data-fold="backup"] > summary');
  await page.click('[data-game="backup"]');
  const [name, json] = await page.evaluate(async () => [window.downloaded[0], await (await fetch(window.downloaded[1])).text()]);
  assert.equal(name, "fono-phrases.json");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('.pr-game [data-list="new"]');
  const give = (content) => page.$eval('.pr-game input[type="file"]', (input, value) => {
    const data = new DataTransfer();
    data.items.add(new File([value], "backup.json"));
    input.files = data.files;
    input.dispatchEvent(new Event("change"));
  }, content);
  await give("not a backup");
  await page.waitForSelector('.pr-game .pr-warn[role="status"]');
  assert.equal(await count(page, ".pr-game [data-list^='my-']"), 0);
  await page.evaluate(() => localStorage.removeItem("vietify.lists"));
  await give(json);
  await page.waitForSelector(".pr-game [data-list='my-test']");
  assert.match(await text(page, '.pr-game > [role="status"]'), viPattern("game_restore_ok"));
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("vietify.phrases")).en["Good morning."].fail), 2);
}, `${base}#luyen=en-us/@`, { before: (page) => page.evaluateOnNewDocument((l) => { if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.setItem("vietify.lists", JSON.stringify([l])); } }, phraseList) });

await scenario("phrase game: missing meanings are filled once and saved; playing asks no service", async (page) => {
  await page.waitForSelector('.pr-game [data-list="new"]');
  await page.click('.pr-game [data-list="new"]');
  await page.waitForSelector(".pr-editor textarea");
  await page.$eval(".pr-editor textarea", (area) => {
    area.value = "#title:Chào hỏi\nGood morning.\tChào\nThank you.\nSee you.";
    area.dispatchEvent(new Event("input"));
  });
  assert.match(await text(page, '[data-game="translate"]'), new RegExp(escapeRegExp(vi("game_translate", { n: 2 })), "u"));
  assert.match(await text(page, ".pr-translate"), viPattern("translate_note"));
  assert.deepEqual(page.translations, []);
  await page.click('[data-game="translate"]');
  await page.waitForFunction(() => !document.querySelector('[data-game="translate"]'));
  assert.match(await text(page, ".pr-preview"), /nghĩa: Thank you\./);
  assert.deepEqual(page.translations, [{ service: "google", texts: ["Thank you.", "See you."] }]);
  await page.click('[data-game="save"]');
  await page.waitForSelector('[data-game="start"]');
  assert.equal(await text(page, ".pr-game-list h3"), "Chào hỏi");
  await page.click('[data-game="start"]');
  await page.waitForSelector(".pr-meaning");
  await page.click('[data-game="skip"]');
  await pause(1000);
  assert.equal(page.translations.length, 1);
}, `${base}#luyen=en-us/@`, { before: fakeTranslators });

await scenario("phrase game: a failed translation says so and leaves the text", async (page) => {
  await page.waitForSelector(".pr-editor textarea");
  await page.type(".pr-editor textarea", "Thank you.");
  await page.click('[data-game="translate"]');
  await page.waitForSelector(".pr-translate .pr-warn:not([hidden])");
  assert.equal(await page.$eval(".pr-editor textarea", (a) => a.value), "Thank you.");
  assert.equal(await page.$eval('[data-game="translate"]', (b) => b.disabled), false);
}, `${base}#luyen=en-us/@new`, { before: (page) => fakeTranslators(page, { fail: true }) });

for (const [language, name] of [["en-us", "en"], ["ja", "ja"], ["ch", "zh"], ["ko", "ko"], ["ru", "ru"], ["fr", "fr"], ["de", "de"], ["es-es", "es"], ["it", "it"], ["pt-br", "pt-br"]]) {
  await scenario(`phrase game: the shipped ${language} list opens and plays with no dictionary download`, async (page) => {
    await page.waitForSelector('.pr-hero [data-fold="customize"]');
    const fetched = () => page.requests.filter((path) => path.includes("/practice/lists/")).map((path) => path.split("/").pop());
    assert.deepEqual(await fetched(), ["index.json"], "no list is downloaded before it is opened");
    await page.click('.pr-hero [data-fold="customize"] > summary');
    await page.waitForSelector(`.pr-hero [data-list="${name}"]`);
    await page.click(`.pr-hero [data-list="${name}"]`);
    await page.waitForSelector('[data-game="start"]');
    assert.deepEqual(await fetched(), ["index.json", `${name}.json`], "only the list that was opened");
    assert.ok(await count(page, ".pr-phrases li") >= 10);
    if (language === "ja") await page.click('[data-game="clear-tags"]').catch(() => {}); // the beginner filter leaves out the first kanji phrase
    assert.match(await text(page, ".pr-game-list"), viPattern("game_source"));
    assert.equal(await page.$('[data-game="edit"]'), null, "a shipped list cannot be edited");
    await page.click('[data-game="start"]');
    await page.waitForSelector(".pr-rec");
    // Japanese with kanji: a button in place of the map lines, and only the size list is fetched
    await page.waitForSelector(language === "ja" ? ".pr-map .pr-reading" : ".pr-map .line.native");
    if (language === "ja") assert.match(await text(page, ".pr-reading"), new RegExp(`^${escapeRegExp(vi("practice_show_reading", { mb: "#" })).replace("#", "\\d+")}$`, "u"));
    assert.ok(!page.requests.some((path) => path.includes("/practice/lex/") || path.endsWith(".dat.gz") || path.endsWith("kuromoji.js")));
  }, `${base}#luyen=${language}/@`, {
    // the round is drawn at random and some Japanese phrases have no kanji: always take the first phrases
    before: (page) => page.evaluateOnNewDocument(() => { Math.random = () => 0; }),
  });
}

await scenario("phrase game: tags narrow the list and the round, are remembered, and can be cleared", async (page) => {
  await page.waitForSelector('[data-tag="beginner"]');
  const shown = () => count(page, ".pr-phrases li");
  const chip = (tag) => page.$eval(`[data-tag="${tag}"]`, (b) => ({ on: b.getAttribute("aria-pressed") === "true", n: Number(/\((\d+)\)/.exec(b.textContent)[1]) }));
  const all = await shown();
  const [easy, useful] = [(await chip("beginner")).n, (await chip("useful")).n];
  await page.click('[data-tag="beginner"]');
  assert.equal(await shown(), easy);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.tag), "beginner", "the focus stays on the chip");
  await page.click('[data-tag="useful"]');
  const both = await shown();
  assert.ok(both > 0 && both < Math.min(easy, useful), "a level and useful: only phrases with both");
  await page.reload();
  await page.waitForSelector('[data-tag="beginner"]');
  assert.deepEqual([(await chip("beginner")).on, (await chip("useful")).on, await shown()], [true, true, both]);
  await page.click(".pr-game-start .seg button:last-child");
  await page.click('[data-game="start"]');
  await page.waitForSelector(".pr-round p");
  assert.equal(await text(page, ".pr-round p"), vi("game_at", { n: 1, total: both }));
  await page.goto(`${base}#luyen=en-us/@en`);
  await page.reload();
  await page.waitForSelector('[data-game="clear-tags"]');
  await page.click('[data-game="clear-tags"]');
  assert.equal(await shown(), all);
}, `${base}#luyen=en-us/@en`);

await scenario("phrase game: a shipped list that cannot be loaded gives a message", async (page) => {
  await page.waitForSelector(".pr-game-list, .pr-panel .pr-warn");
  assert.match(await text(page, ".pr-panel .pr-warn"), viPattern("game_load_failed"));
}, `${base}#luyen=en-us/@no-such-list`);

await scenario("a first visit opens the phrases; a flag changes the language of every tab; tabs and old links keep their place", async (page) => {
  const hash = () => page.evaluate(() => location.hash);
  const tab = () => page.$eval('[data-tab][aria-selected="true"]', (node) => node.dataset.tab);
  await page.waitForSelector(".pr-hero");
  assert.deepEqual([await tab(), await hash()], ["phrases", "#luyen=en-us/@"]);
  await page.click(`.flag[aria-label="${LANGUAGE_NAMES.vi.fr}"]`);
  await page.waitForFunction(() => location.hash === "#luyen=fr/@");
  await page.click('[data-tab="practice"]');
  await page.waitForSelector('.pr-lesson[data-lesson="FR-103"]');
  await page.click(`.flag[aria-label="${LANGUAGE_NAMES.vi.de}"]`);
  await page.waitForFunction(() => location.hash === "#luyen=de" && document.querySelector('.pr-lesson[data-lesson^="DE-"]'));
  await page.click('[data-tab="map"]');
  assert.equal(await page.$eval("#language", (node) => node.value), "de");
  await page.click('[data-tab="phrases"]');
  await page.waitForFunction(() => location.hash === "#luyen=de/@");
  await page.reload();
  await page.waitForSelector(".pr-hero");
  assert.equal(await tab(), "phrases");
  await page.goto(`${base}#luyen=en-us/@en`);
  await page.reload();
  await page.waitForSelector(".pr-game-list");
  assert.deepEqual([await tab(), await page.$eval("#language", (node) => node.value)], ["phrases", "en-us"]);
}, base, { firstVisit: true });

await scenario("phrase game: one tap starts a round, the easy phrases first; on a phone all of it is in view and little to press", async (page) => {
  await page.waitForSelector('[data-game="quick"]');
  await page.setViewport({ width: 390, height: 844 });
  assert.equal(await text(page, '[data-game="quick"]'), vi("game_quick", { n: 10 }));
  await page.click('[data-game="quick"]');
  await page.waitForSelector(".pr-stage .pr-map .line.native");
  assert.equal(await text(page, ".pr-round p"), vi("game_at", { n: 1, total: 10 }));
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("vietify.phraseTags"))), { en: ["beginner"] });
  await page.$eval(".pr-prompt", (node) => { node.textContent = "Would you like another glass of beer before we go home tonight?"; });
  assert.ok(await page.evaluate(() => [".pr-rec", '[data-game="skip"]'].every((s) => document.querySelector(s).getBoundingClientRect().bottom <= innerHeight)), "record and skip in view");
  const pressable = () => page.$$eval("button, summary, a, select, input", (nodes) => nodes.filter((node) => node.checkVisibility()).length);
  assert.ok(await pressable() <= 10, `${await pressable()} things to press`);
  assert.deepEqual(await page.$$eval(".pr-stage .pr-map .line", (nodes) => nodes.filter((node) => node.checkVisibility()).map((node) => node.dataset.mode)), ["ipa"]);
  await page.click('[data-fold="readings"] > summary');
  await page.click('[data-fold="readings"] .tag.native');
  await page.click('[data-game="skip"]');
  await page.waitForSelector(".pr-map > .line.native");
  assert.equal(await page.$eval('[data-fold="readings"]', (node) => node.open), true, "the fold stays as it was left");
  await page.click(".pr-leave");
  await page.waitForSelector(".pr-hero");
  assert.equal(await page.$eval(".top", (node) => node.checkVisibility()), true, "the header is back");
}, `${base}#luyen=en-us/@`);

await scenario("phrase game: Enter skips; Space records, but not while a button has the focus", async (page) => {
  const at = (n) => page.waitForFunction((label) => document.querySelector(".pr-round p")?.textContent === label, {}, vi("game_at", { n, total: 2 }));
  await page.waitForSelector('[data-game="start"]');
  await page.click('[data-game="start"]');
  await at(1);
  await page.keyboard.press("Space");
  await page.waitForSelector(".pr-out .dict-ask"); // recording begins with the question about the download
  await page.click(".pr-leave");
  await page.goto(`${base}#luyen=en-us/@my-test`);
  await page.reload();
  await page.waitForSelector('[data-game="start"]');
  await page.click('[data-game="start"]');
  await at(1);
  await page.keyboard.press("Enter");
  await at(2);
  await page.focus('[data-game="skip"]');
  await page.keyboard.press("Space");
  await page.waitForSelector(".pr-game-end");
}, `${base}#luyen=en-us/@my-test`, { before: async (page) => { await blockScorer(page); await withPhraseList(page); } });

/** The microphone hears PRACTICE_WAV once, from its start: Chrome's fake one loops it from anywhere, which cuts words. */
async function wavMicrophone(page) {
  await page.evaluateOnNewDocument((wav) => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext();
      const source = ctx.createBufferSource();
      source.buffer = await ctx.decodeAudioData(Uint8Array.from(atob(wav), (c) => c.charCodeAt(0)).buffer);
      const out = ctx.createMediaStreamDestination();
      source.connect(out);
      setTimeout(() => source.start(), 300);
      return out.stream;
    };
  }, (await readFile(PRACTICE_WAV)).toString("base64"));
}

if (PRACTICE_FILES && PRACTICE_WAV) { // PRACTICE_WAV: someone saying "Thank you very much." (or not: both ends are checked)
  for (const [name, phrase, passes] of [["a phrase that passes opens the way on", "Thank you very much.", true], ["another phrase than the one asked does not", "Good morning, Mister Brown.", false]]) {
    await scenario(`phrase game: ${name}`, async (page) => {
      await page.waitForSelector('[data-game="start"]');
      await page.click('[data-game="start"]');
      await page.waitForSelector(".pr-rec");
      await page.click(".pr-rec");
      await page.waitForFunction(() => document.querySelector(".pr-rec")?.classList.contains("on") || document.querySelector(".pr-out .dict-ask .btn.primary"), { timeout: 60000 });
      await page.$eval(".pr-out .dict-ask .btn.primary", (b) => b.click()).catch(() => {});
      await page.waitForFunction(() => document.querySelector(".pr-rec")?.classList.contains("on"), { timeout: 60000 });
      await new Promise((resolve) => setTimeout(resolve, 2500));
      await page.click(".pr-rec");
      await page.waitForFunction(() => document.querySelector(".pr-verdict")?.textContent, { timeout: 20000 });
      assert.equal(Boolean(await page.$('[data-replay="next"]')), passes, await text(page, ".pr-out"));
      const counts = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem("vietify.phrases")).en)[0]);
      assert.deepEqual([counts.pass, counts.fail], passes ? [1, 0] : [0, 1]);
      if (!passes) return;
      await page.keyboard.press("Enter"); // the button has the focus
      await page.waitForSelector('.pr-game-end [data-game="more"].primary');
    }, `${base}#luyen=en-us/@my-test`, { before: async (page) => { await servePracticeFiles(page); await wavMicrophone(page); await withPhraseList(page, { ...phraseList, items: [{ text: phrase, vi: "" }] }); } });
  }
}

if (PRACTICE_FILES && PRACTICE_WAV) {
  await scenario("phrase game: skipping while recording drops the take: no fail counted, the mic is off", async (page) => {
    await page.waitForSelector('[data-game="start"]');
    await page.click('[data-game="start"]');
    await page.waitForSelector(".pr-rec");
    await page.click(".pr-rec");
    await page.waitForSelector(".pr-out .dict-ask .btn.primary");
    await page.click(".pr-out .dict-ask .btn.primary");
    await page.waitForFunction(() => document.querySelector(".pr-rec")?.classList.contains("on"), { timeout: 60000 });
    await page.click('[data-game="skip"]');
    await page.waitForFunction((at) => document.querySelector(".pr-play")?.textContent.includes(at), {}, vi("game_at", { n: 2, total: 2 }));
    assert.ok(await page.evaluate(() => window.micTracks.length === 1 && window.micTracks.every((track) => track.readyState === "ended")), "the mic is off");
    await new Promise((resolve) => setTimeout(resolve, 9000)); // past the end of the take
    const counts = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem("vietify.phrases")).en));
    assert.deepEqual(counts.map(({ pass, fail, skip }) => [pass, fail, skip]), [[0, 0, 1]]);
  }, `${base}#luyen=en-us/@my-test`, { before: async (page) => {
    await servePracticeFiles(page);
    await withPhraseList(page);
    await page.evaluateOnNewDocument(() => {
      window.micTracks = [];
      const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async (options) => { const stream = await real(options); window.micTracks.push(...stream.getTracks()); return stream; };
    });
  } });
}

await scenario("the service worker registers", async (page) => {
  await page.waitForFunction(async () => Boolean(await navigator.serviceWorker.getRegistration()));
});

const asEnglishSpeaker = (page) => page.evaluateOnNewDocument(() => localStorage.setItem("vietify.native", "en"));

await scenario("native language: asked on a first visit only, Vietnamese keeps the page", async (page) => {
  assert.equal(await page.$eval("#ask-native", (el) => el.hidden), false);
  await page.click('#ask-native [data-native="vi"]');
  assert.equal(await page.$eval("#ask-native", (el) => el.hidden), true);
  await page.reload();
  assert.equal(await page.$eval("#ask-native", (el) => el.hidden), true);
  assert.equal(await text(page, "#guide-open"), vi("guide"));
}, base, { firstVisit: true });

await scenario("native language: a returning visitor is not asked", async (page) => {
  assert.equal(await page.$eval("#ask-native", (el) => el.hidden), true);
  assert.equal(await page.$eval("#native-language", (el) => el.value), "vi");
});

await scenario("native language: English loads the page for English speakers", async (page) => {
  await Promise.all([page.waitForNavigation(), page.click('#ask-native [data-native="en"]')]);
  await page.waitForFunction(() => document.getElementById("status")?.textContent);
  assert.equal(await text(page, "#guide-open"), en("guide"));
  assert.equal(await page.$eval("#language", (el) => el.value), "es-419");
  assert.equal(await count(page, "#language option"), 15);
  await page.waitForSelector(".pr-hero h2");
  assert.equal(await text(page, ".pr-hero h2"), "Spanish phrases");
}, base, { firstVisit: true });

await scenario("English speaker: respelling, hover card with the English guide, link without the target", async (page) => {
  await setLanguage(page, "fr");
  await typeText(page, "Tu veux du pain ?");
  await rows(page);
  assert.equal(await text(page, "#results .line.native output"), "tew vuh dew pan ?");
  await page.hover("#results .line.ipa .u:nth-of-type(2)");
  await page.waitForFunction(() => /AFR-104/u.test(document.querySelector(".tip")?.textContent ?? ""));
  assert.ok(!(await page.evaluate(() => location.hash)).includes("target"));
}, base, { before: asEnglishSpeaker });

await scenario("English speaker: the sound lessons are English", async (page) => {
  await page.waitForSelector(".pr-lesson");
  assert.match(await page.evaluate(() => document.body.innerText), /The nose vowels/u);
}, `${base}#luyen=fr`, { before: asEnglishSpeaker });

await scenario("English speaker: phrase meanings are English", async (page) => {
  await page.waitForFunction(() => /Bonjour\.Hello\./u.test(document.body.textContent));
  assert.doesNotMatch(await page.evaluate(() => { document.querySelector("footer").remove(); return document.body.innerText; }), /[ạảấầẩậắằặẹẻẽếềểệỉịọỏốồổộớờởợụủứừửựỳỵỷỹ]/u);
}, `${base}#luyen=fr/@fr`, { before: asEnglishSpeaker });

await scenario("English speaker: Korean is respelled and its sounds have a card", async (page) => {
  await setLanguage(page, "ko");
  await typeText(page, "음식");
  await rows(page);
  assert.equal(await text(page, "#results .line.native output"), "oom-sheek");
  assert.equal(await text(page, "#results .line.close output"), "eum-sheek");
  await page.hover("#results .line.close .u");
  await page.waitForFunction(() => /AKO-103/u.test(document.querySelector(".tip")?.textContent ?? ""));
}, base, { before: asEnglishSpeaker });

await scenario("English speaker: a Korean word-pair drill opens from its lesson", async (page) => {
  await page.waitForSelector('.pr-lesson[data-lesson="AKO-102"]');
  await page.click('.pr-lesson[data-lesson="AKO-102"]');
  await page.waitForSelector("[data-drill]");
  assert.deepEqual(await tags(page, "[data-drill]"), ["탈 ↔ 달", "딸 ↔ 탈"]);
}, `${base}#luyen=ko`, { before: asEnglishSpeaker });

for (const [language, id] of [["ja", "ja"], ["ch", "zh"], ["ru", "ru"], ["pt-br", "pt-br"]]) {
  await scenario(`English speaker: ${id} phrases have English titles and meanings`, async (page) => {
    await page.waitForSelector(".pr-phrases, .pr-stage, .pr-game");
    const shown = await page.evaluate(() => { document.querySelector("footer").remove(); return document.body.innerText; });
    assert.doesNotMatch(shown, /[ạảấầẩậắằặẹẻẽếềểệỉịọỏốồổộớờởợụủứừửựỳỵỷỹđ]/u);
  }, `${base}#luyen=${language}/@${id}`, { before: asEnglishSpeaker });
}

await browser.close();
server.close();
if (!results.length) console.log(`\nno scenario matches SMOKE_SHARD=${process.env.SMOKE_SHARD ?? ""} SMOKE_ONLY=${process.env.SMOKE_ONLY ?? ""}`);
else console.log(failed ? `\n${failed} scenario(s) failed` : `\nall ${results.length} scenarios passed`);
process.exit(failed || !results.length ? 1 : 0);
