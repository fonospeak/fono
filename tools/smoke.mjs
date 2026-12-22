// Browser smoke test: drives the page in headless Chrome through the main flows.
//   npm run test:browser          (needs Chrome; set CHROME_PATH if it is not in the usual place)
// The unit tests (npm test) do not touch the page code in public/js/ui/app.js; this does.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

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

async function scenario(name, run, url = base, { before = null } = {}) {
  const context = await browser.createBrowserContext(); // fresh storage: a scenario does not see the settings of another
  const page = await context.newPage();
  const errors = [];
  page.requests = []; // what the page downloads, to see what is loaded lazily
  page.on("request", (request) => page.requests.push(new URL(request.url()).pathname));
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
  assert.deepEqual(await tags(page, "#results .result > .line:not(.print-only) > .tag"), ["💯 IPA", "🤪 Thuần Việt", "🤓 Sát âm"]);
  await page.evaluate(() => [...document.querySelectorAll("#modes .tag")].find((n) => n.textContent.includes("Sát")).click());
  assert.deepEqual(await tags(page, "#results .result > .line:not(.print-only) > .tag"), ["💯 IPA", "🤪 Thuần Việt"]);
  await page.evaluate(() => document.querySelectorAll("#modes .il-chip")[0].querySelectorAll(".btn")[1].click());
  assert.deepEqual(await tags(page, "#results .result > .line:not(.print-only) > .tag"), ["🤪 Thuần Việt", "💯 IPA"]);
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
  assert.ok(card.includes("Close") && card.includes("Native"), card);
  assert.equal(await page.$eval("#hover-hint", (el) => el.hidden), true);
  assert.equal(await text(page, "#guide-open"), "Guide");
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
  assert.deepEqual(await tags(page, '#results .ladder button:not([data-step="practice"])'), ["① Thuần Việt", "② Sát âm", "③ IPA", "🔊 nghe"]);
  await page.click('#results .ladder button[data-step="close"]');
  assert.equal(await page.$eval("#results .line.close", (el) => el.classList.contains("flash")), true);
  await page.evaluate(() => [...document.querySelectorAll("#modes .tag")].find((n) => n.textContent.includes("Sát")).click());
  assert.deepEqual(await tags(page, '#results .ladder button:not([data-step="practice"])'), ["① Thuần Việt", "③ IPA", "🔊 nghe"]);
});

await scenario("hover card: the mistake Vietnamese speakers make, with its kind; r gets the northern-accent note", async (page) => {
  await setLanguage(page, "en-us");
  await typeText(page, "think very job");
  await rows(page);
  const hint = await text(page, "#hover-hint");
  assert.ok(hint.includes("soi lỗi"), hint);
  const cardOf = async (symbol) => {
    await page.evaluate((s) => [...document.querySelectorAll("#results .line.ipa .u")].find((n) => n.textContent === s)
      .dispatchEvent(new MouseEvent("mouseover", { bubbles: true })), symbol);
    await page.waitForFunction(() => document.querySelector(".tip") && !document.querySelector(".tip").hidden);
    return text(page, ".tip");
  };
  const theta = await cardOf("θ");
  assert.ok(theta.includes("thinh") && theta.includes("Âm tiếng Việt không có"), theta);
  const r = await cardOf("ɹ");
  assert.ok(r.includes("Giọng Bắc") && r.includes("chữ r"), r);
  const j = await cardOf("dʒ");
  assert.ok(j.includes("đọc gi thành z"), j);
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
  assert.ok(card.includes("tiếng được nhấn") && card.includes("EN-122"), card);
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
  assert.equal(await text(page, "#install"), "Cài app"); // headless Chrome has a mouse: the desktop label
  await page.click("#install");
  await page.waitForFunction(() => window.prompted && document.getElementById("install").hidden);
});

await scenario("share card and app manifest are in the page head", async (page) => {
  const meta = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll("meta[property^='og:'], meta[name^='twitter:']")]
    .map((m) => [m.getAttribute("property") ?? m.getAttribute("name"), m.content])));
  assert.equal(meta["og:image"], "https://fonospeak.github.io/fono/og.png");
  assert.equal(meta["og:title"], "Fono · Luyện phát âm ngoại ngữ cho người Việt");
  assert.equal(meta["og:site_name"], "Fono");
  assert.equal(await page.title(), "Fono · Luyện phát âm ngoại ngữ cho người Việt");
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
  assert.deepEqual(await tags(page, "#results .pair:first-child .tag"), ["Gốc", "💯 IPA", "🤓 Sát âm", "🤪 Thuần Việt"]);
  await page.evaluate(() => document.querySelectorAll("#modes .il-chip")[2].querySelectorAll(".btn")[0].click());
  assert.deepEqual(await tags(page, "#results .pair:first-child .tag"), ["Gốc", "💯 IPA", "🤪 Thuần Việt", "🤓 Sát âm"]);
  await page.evaluate(() => {
    const source = document.querySelectorAll("#results .pair")[1].querySelector(".line.src .text");
    const range = document.createRange();
    range.setStart(source.firstChild, 0);
    range.setEnd(source.firstChild, 1);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
  });
  await page.waitForFunction(() => document.getElementById("speak-label").textContent === "Đọc phần chọn");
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
  await page.waitForFunction(() => document.querySelector("#results .pair:first-child .play").title === "Đọc phần chọn của câu");
  assert.equal(await page.$eval("#results .pair:nth-child(2) .play", (el) => el.title), "Đọc câu này");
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
  await page.waitForFunction(() => document.querySelector("#results .pair:first-child .play").title === "Đọc phần chọn của câu");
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
  await page.waitForFunction(() => document.querySelector("#results .pair:first-child .play").title === "Đọc phần chọn của câu");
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
  await page.click("#flags .flag[title*='Nhật']");
  assert.equal(await page.$eval("#language", (el) => el.value), "ja");
  assert.deepEqual(await pressed(), ["🇯🇵"]);
});

await scenario("a shared link marks the flag of its language", async (page) => {
  assert.deepEqual(await page.$$eval("#flags .flag[aria-pressed=true]", (nodes) => nodes.map((node) => node.textContent)), ["🇫🇷"]);
}, `${base}#l=fr&t=Bonjour`);

await scenario("wrong script and invalid input: a short message, the detail folded", async (page) => {
  await setLanguage(page, "ch");
  await typeText(page, "こんにちは");
  await page.waitForFunction(() => document.getElementById("status").textContent.includes("kana"));
  await page.click("#convert");
  assert.ok((await text(page, "#hint")).includes("pinyin"));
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
  assert.deepEqual(await pinyinTags(page), ["Pinyin", "💯 IPA", "🤪 Thuần Việt", "🤓 Sát âm"]);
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
  assert.deepEqual(await tags(page, "#results .pair:first-child .tag"), ["Gốc", "Pinyin", "💯 IPA", "🤓 Sát âm", "🤪 Thuần Việt"]);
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
  assert.deepEqual(await tags(page, "#results .batch-line .src"), ["Dòng 1: 你好 (nǐhǎo)", "Dòng 3: 谢谢你 (xièxie nǐ)"]);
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
  assert.deepEqual(await pinyinTags(page), ["Rōmaji", "💯 IPA", "🤪 Thuần Việt", "🤓 Sát âm"]);
  assert.equal(await page.evaluate(() => localStorage.getItem("vietify.jaDict")), "1");
  assert.ok(page.requests.filter((path) => path.includes("/dict/") && path.endsWith(".dat.gz")).length >= 12);
  await page.click('#view-switch [data-view="sentences"]');
  await page.waitForFunction(() => document.querySelectorAll("#results .pair").length === 1);
  assert.deepEqual(await tags(page, "#results .pair .tag"), ["Gốc", "Rōmaji", "💯 IPA", "🤓 Sát âm", "🤪 Thuần Việt"]);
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
  await page.waitForFunction(() => { const b = document.querySelector('.ladder [data-step="practice"]'); return b && !b.dataset.old && b.textContent.includes("Nói thử"); });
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
  assert.equal(await text(page, ".pr-items h3"), "Câu bạn nhập");
  await page.click('.pr-item-row [data-item="1"]');
  await page.waitForFunction(() => document.querySelector(".pr-prompt")?.textContent === "How are you?");
  await page.click(".pr-panel > .linkish");
  await page.waitForSelector('.pr-item-row [data-item="0"]');
}, `${base}#luyen=en-us/~${encodeURIComponent("Hello there. How are you?")}`);

await scenario("practice: the strictness control is remembered across a reload", async (page) => {
  await page.waitForSelector(".pr-strict .seg");
  assert.deepEqual(await tags(page, ".pr-strict .seg button"), ["Dễ", "Vừa", "Khó"]);
  const pressed = () => page.$$eval(".pr-strict .seg button", (b) => b.map((x) => x.getAttribute("aria-pressed")));
  assert.deepEqual(await pressed(), ["false", "true", "false"]);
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
  assert.match(await text(page, ".pr-drill .pr-credit"), /tham khảo/);
  await page.reload();
  await page.waitForSelector(".pr-drill");
}, `${base}#luyen`);

await scenario("practice: a French typed text opens with the record button and a way back to the French lessons (S18)", async (page) => {
  await page.waitForSelector(".pr-prompt");
  assert.equal(await text(page, ".pr-prompt"), "Bonjour");
  assert.equal(await page.$eval("#practice-language", (node) => node.value), "fr");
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
  assert.match(await text(page, ".pr-guess"), /chữ Hán/u);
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
  assert.match(await text(page, ".pr-review"), /2 câu/);
  await page.click(".pr-review .btn");
  for (const n of [1, 2]) {
    await page.waitForFunction((k) => document.querySelector(".pr-review")?.textContent.includes(`Câu ${k}/2`), {}, n);
    assert.ok(await page.$(".pr-rec"), "the record button");
    await page.click(".pr-review .linkish");
  }
  await page.waitForSelector(".pr-panel .pr-marks");
  assert.match(await text(page, ".pr-panel .pr-marks"), /θ.*chưa nói/);
}, `${base}#luyen`, {
  before: (page) => page.evaluateOnNewDocument(() => {
    localStorage.setItem("vietify.progress", JSON.stringify({ "en-us": { θ: { ipa: "θ", slot: "onset", stress: 1, miss: 2, hit: 0, last: 1 } } }));
  }),
});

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
    await page.waitForFunction(() => document.querySelector(".pr-out .pr-scores, .pr-status")?.textContent, { timeout: 20000 });
    const out = await page.$eval(".pr-panel", (node) => node.textContent);
    assert.doesNotMatch(out, /Could not|chưa chấm được|Không tải/, out);
    // replay buttons, then another strictness redraws the stored result without recording again
    await page.waitForSelector(".pr-replay [data-replay='own']");
    assert.ok(await page.$(".pr-replay [data-replay='voice']"), "browser voice button");
    const grades = () => tags(page, ".pr-score-num");
    const before = await grades();
    assert.ok(before.length > 0 && before.every((n) => /^(\d{1,3}|–)$/u.test(n)), before.join());
    await page.$eval(".pr-scores", (node) => { node.dataset.old = "1"; });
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
      await page.waitForFunction((sel) => document.querySelector(sel)?.classList.contains("on"), { timeout: 60000 }, rec);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await page.click(rec);
      await page.waitForFunction((i) => document.querySelectorAll(".pr-drill-mark")[i]?.textContent || document.querySelectorAll(".pr-drill .pr-out")[i]?.textContent, { timeout: 20000 }, k);
    }
    await page.waitForFunction(() => document.querySelector(".pr-drill-hint")?.textContent, { timeout: 20000 });
    assert.match(await text(page, ".pr-drill-hint"), /từ/);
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

await scenario("the service worker registers", async (page) => {
  await page.waitForFunction(async () => Boolean(await navigator.serviceWorker.getRegistration()));
});

await browser.close();
server.close();
console.log(failed ? `\n${failed} scenario(s) failed` : `\nall ${results.length} scenarios passed`);
process.exit(failed ? 1 : 0);
