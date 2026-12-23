// The translator, with a fake fetch: no network.
import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { canTranslate, resetTranslator, translateTexts } from "../public/js/translate.js";

beforeEach(resetTranslator);

/** A fake of both services that answers "<service>:<text>"; `fail` names the ones that answer HTTP 503. */
function fakeFetch({ fail = [], drop = [] } = {}) {
  const calls = [];
  const fetch = async (url, options) => {
    const { hostname, searchParams } = new URL(url);
    const service = hostname === "translate.googleapis.com" ? "google" : "microsoft";
    const texts = service === "google" ? new URLSearchParams(options.body).getAll("q") : JSON.parse(options.body);
    calls.push({ service, texts, query: Object.fromEntries(searchParams) });
    if (fail.includes(service)) return { ok: false, status: 503 };
    const out = texts.map((text) => `${service}:${text}`).slice(drop.includes(service) ? 1 : 0);
    return { ok: true, json: async () => (service === "google" ? out : out.map((text) => ({ translations: [{ text }] }))) };
  };
  return { fetch, calls, services: () => calls.map((call) => call.service) };
}

test("translate: order kept, blank texts come back as they are and are not sent", async () => {
  const fake = fakeFetch();
  const out = await translateTexts(["one", "  ", "two", "one"], { language: "en-us", target: "vi", fetch: fake.fetch });
  assert.deepEqual(out, ["google:one", "  ", "google:two", "google:one"]);
  assert.deepEqual(fake.calls.map((call) => call.texts), [["one", "two"]]);
});

test("translate: batches of at most 32 texts and 4000 characters", async () => {
  const byCount = fakeFetch();
  const many = Array.from({ length: 70 }, (_, i) => `s${i}`);
  const out = await translateTexts(many, { language: "fr", target: "vi", fetch: byCount.fetch });
  assert.deepEqual(byCount.calls.map((call) => call.texts.length), [32, 32, 6]);
  assert.equal(out[69], "google:s69");

  const bySize = fakeFetch();
  await translateTexts(["a".repeat(2500), "b".repeat(2500), "c".repeat(5000), "d"], { language: "fr", target: "vi", fetch: bySize.fetch });
  assert.deepEqual(bySize.calls.map((call) => call.texts.length), [1, 1, 1, 1]);
});

test("translate: Microsoft when Google fails; it escapes and unescapes HTML", async () => {
  const fake = fakeFetch({ fail: ["google"] });
  const out = await translateTexts([`a < b & "c"`], { language: "de", target: "en", fetch: fake.fetch });
  assert.deepEqual(out, [`microsoft:a < b & "c"`]);
  assert.deepEqual(fake.services(), ["google", "microsoft"]);
  assert.deepEqual(fake.calls[1].texts, ["a &lt; b &amp; &quot;c&quot;"]);
});

test("translate: a failed service is tried last for 60 s, then first again", async () => {
  let time = 1000;
  const now = () => time;
  const options = (fake) => ({ language: "fr", target: "vi", fetch: fake.fetch, now });
  await translateTexts(["a"], options(fakeFetch({ fail: ["google"] })));
  time += 59000;
  const during = fakeFetch();
  await translateTexts(["b"], options(during));
  assert.deepEqual(during.services(), ["microsoft"]);
  time += 2000;
  const after = fakeFetch();
  await translateTexts(["c"], options(after));
  assert.deepEqual(after.services(), ["google"]);
});

test("translate: rejects when both services fail, and nothing is cached", async () => {
  const down = fakeFetch({ fail: ["google", "microsoft"] });
  await assert.rejects(translateTexts(["a"], { language: "fr", target: "vi", fetch: down.fetch }), /503.*503/);
  const up = fakeFetch();
  await translateTexts(["a"], { language: "fr", target: "vi", fetch: up.fetch });
  assert.equal(up.calls.length, 1);
});

test("translate: a wrong number of results is a failure", async () => {
  const fake = fakeFetch({ drop: ["google"] });
  assert.deepEqual(await translateTexts(["a", "b"], { language: "fr", target: "vi", fetch: fake.fetch }), ["microsoft:a", "microsoft:b"]);
});

test("translate: a text already translated makes no request, per language and target", async () => {
  const fake = fakeFetch();
  const ask = (texts, language, target) => translateTexts(texts, { language, target, fetch: fake.fetch });
  await ask(["a"], "fr", "vi");
  assert.deepEqual(await ask(["a"], "fr", "vi"), ["google:a"]);
  assert.equal(fake.calls.length, 1);
  await ask(["a", "b"], "fr", "vi");
  assert.deepEqual(fake.calls[1].texts, ["b"]);
  await ask(["a"], "fr", "en");
  await ask(["a"], "de", "vi");
  assert.equal(fake.calls.length, 4);
});

test("translate: Fono language codes become each service's codes", async () => {
  const codes = { "en-us": "en", "en-gb": "en", "es-419": "es", "es-es": "es", "pt-br": "pt", "pt-pt": "pt", ch: "zh-CN", ja: "ja", ko: "ko", fr: "fr", de: "de", it: "it", ru: "ru", hi: "hi" };
  for (const [language, code] of Object.entries(codes)) {
    resetTranslator();
    const fake = fakeFetch({ fail: ["google"] });
    await translateTexts(["x"], { language, target: "vi", fetch: fake.fetch });
    const [google, microsoft] = fake.calls;
    assert.deepEqual([google.query.sl, google.query.tl], [code, "vi"], language);
    assert.deepEqual([microsoft.query.from, microsoft.query.to], [language === "ch" ? "zh-Hans" : code, "vi"], language);
  }
});

test("translate: only original script can be translated", () => {
  for (const [language, text] of [["ch", "你好"], ["ja", "にほんご"], ["ja", "日本"], ["ko", "한국말"], ["fr", "Bonjour"], ["ru", "привет"]]) {
    assert.equal(canTranslate(language, text), true, `${language} ${text}`);
  }
  for (const [language, text] of [["ch", "nǐ hǎo"], ["ja", "ohayou gozaimasu"], ["ko", "annyeong"], ["ipa", "bɔ̃ʒuʁ"], ["fr", "  "]]) {
    assert.equal(canTranslate(language, text), false, `${language} ${text}`);
  }
});
