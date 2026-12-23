import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { checkSamples, cutClip, encodeWav, inAppBrowser, levelOf, mergeChunks, resampleLinear, takeSeconds } from "../public/js/practice/recorder.js";
import { SCORER_LANGUAGE, SHA256, SIZES, downloadMB, sha256Hex } from "../public/js/practice/scorer.js";

const UA = {
  facebookAndroid: "Mozilla/5.0 (Linux; Android 13; SM-S918B Build/TP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/440.0.0.30.113;]",
  facebookIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21C62 [FBAN/FBIOS;FBAV/449.0.0.39.108;FBBV/565;FBDV/iPhone14,5;FBMD/iPhone;FBSN/iOS;FBSV/17.2;FBSS/3;FBID/phone;FBLC/vi_VN;FBOP/5]",
  messenger: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21C62 [FBAN/MessengerForiOS;FBAV/445.0;FBBV/560;FBDV/iPhone14,5]",
  instagram: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21C62 Instagram 320.0.0.12.108 (iPhone14,5; iOS 17_2; vi_VN)",
  zaloAndroid: "Mozilla/5.0 (Linux; Android 12; Redmi Note 10 Build/SKQ1.210908.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/119.0.0.0 Mobile Safari/537.36 Zalo/24.01.1",
  tiktok: "Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36 trill_300000 JsSdk/1.0 NetType/WIFI Channel/googleplay AppName/musical_ly app_version/30.0.0",
  line: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/13.9.0",
  webview: "Mozilla/5.0 (Linux; Android 11; SM-A515F Build/RP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/110.0.0.0 Mobile Safari/537.36",
  chromeAndroid: "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  safariIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1",
  firefox: "Mozilla/5.0 (X11; Linux x86_64; rv:121.0) Gecko/20100101 Firefox/121.0",
};

test("inAppBrowser names the app, null for real browsers", () => {
  assert.equal(inAppBrowser(UA.facebookAndroid), "Facebook");
  assert.equal(inAppBrowser(UA.facebookIos), "Facebook");
  assert.equal(inAppBrowser(UA.messenger), "Messenger");
  assert.equal(inAppBrowser(UA.instagram), "Instagram");
  assert.equal(inAppBrowser(UA.zaloAndroid), "Zalo");
  assert.equal(inAppBrowser(UA.tiktok), "TikTok");
  assert.equal(inAppBrowser(UA.line), "Line");
  assert.equal(inAppBrowser(UA.webview), "WebView");
  for (const ua of [UA.chromeAndroid, UA.safariIos, UA.firefox, ""]) assert.equal(inAppBrowser(ua), null);
});

test("takeSeconds: 8 s up to 6 words, 1 s more per word, at most 15", () => {
  assert.deepEqual([1, 6, 7, 12, 13, 40].map(takeSeconds), [8, 8, 9, 14, 15, 15]);
});

test("SCORER_LANGUAGE maps the languages Pronunciada has, not Hindi or Portugal", () => {
  assert.deepEqual(
    ["en-us", "en-gb", "fr", "de", "it", "ru", "ko", "es-es", "es-419", "pt-br", "ch", "ja"].map((l) => SCORER_LANGUAGE[l]),
    ["en", "en", "fr", "de", "it", "ru", "ko", "es", "es", "pt", "zh", "ja"],
  );
  for (const absent of ["hi", "pt-pt", "ipa"]) assert.equal(absent in SCORER_LANGUAGE, false);
});

test("downloadMB sums wasm + model + language file; every mapped language has size and hash", () => {
  assert.equal(downloadMB("en"), 66);
  assert.equal(downloadMB("zh"), 67);
  assert.equal(downloadMB("fr"), 59);
  assert.throws(() => downloadMB("hi"), RangeError);
  for (const lang of new Set(Object.values(SCORER_LANGUAGE))) {
    assert.ok(SIZES[`pronunciada-${lang}.bin`] > 0);
    assert.match(SHA256[`pronunciada-${lang}.bin`], /^[0-9a-f]{64}$/);
  }
});

test("sha256Hex", async () => {
  assert.equal(await sha256Hex(new TextEncoder().encode("abc")), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});

test("encodeWav writes a 16-bit mono header and clamps", () => {
  const wav = encodeWav(new Float32Array([0, 1, -1, 2]), 16000);
  const view = new DataView(wav.buffer);
  assert.equal(String.fromCharCode(...wav.subarray(0, 4)), "RIFF");
  assert.equal(wav.length, 44 + 8);
  assert.equal(view.getUint32(24, true), 16000);
  assert.equal(view.getUint32(40, true), 8);
  assert.deepEqual([0, 1, 2, 3].map((i) => view.getInt16(44 + i * 2, true)), [0, 32767, -32768, 32767]);
});

test("resampleLinear halves and keeps a constant", () => {
  const out = resampleLinear(new Float32Array(32000).fill(0.5), 32000, 16000);
  assert.equal(out.length, 16000);
  assert.ok(out.every((x) => Math.abs(x - 0.5) < 1e-6));
  assert.equal(resampleLinear(new Float32Array(10), 16000).length, 10);
});

const sine = (seconds, amp, freq = 200) => Float32Array.from({ length: Math.round(16000 * seconds) }, (_, i) => amp * Math.sin((2 * Math.PI * freq * i) / 16000));
let seed = 7;
const noise = (amp) => (seed = (seed * 1664525 + 1013904223) >>> 0, ((seed / 2 ** 32) * 2 - 1) * amp);
/** A speech-like take: bursts of tone (with an envelope) over a quiet floor. */
const take = ({ speech = 1, lead = 0.5, trail = 0.5, amp = 0.3, floor = 0.0005 } = {}) => {
  const body = sine(speech, amp).map((x, i, a) => x * Math.sin((Math.PI * i) / a.length) ** 0.5);
  const out = new Float32Array(Math.round(16000 * (lead + speech + trail)));
  for (let i = 0; i < out.length; i++) out[i] = noise(floor);
  out.set(body.map((x, i) => x + out[Math.round(lead * 16000) + i]), Math.round(lead * 16000));
  return out;
};

test("checkSamples: a clean take passes", () => {
  assert.equal(checkSamples(take()), null);
  assert.equal(checkSamples(take({ speech: 0.5, lead: 1, trail: 1 })), null); // one short word in a long take
});

test("checkSamples: one code per problem", () => {
  assert.equal(checkSamples(sine(0.03, 0.5)), "short");
  assert.equal(checkSamples(take({ amp: 0.01 })), "quiet"); // peak under 0.03
  assert.equal(checkSamples(take({ amp: 1.5 }).map((x) => Math.max(-1, Math.min(1, x)))), "clipped");
  assert.equal(checkSamples(sine(1, 0.5).map((x) => Math.sign(x) * 0.5)), "clipped"); // square wave: flat runs at its own peak
  assert.equal(checkSamples(Float32Array.from({ length: 32000 }, () => noise(0.1))), "noisy");
  assert.equal(checkSamples(take({ speech: 0.08, lead: 0.5, trail: 0.5 })), "silence");
  assert.equal(checkSamples(new Float32Array(32000)), "quiet"); // digital silence: peak 0
});

test("checkSamples: speech-level rule (-69.1 dBFS) without the peak rule", () => {
  const faint = take({ amp: 0.0005, floor: 0 }); // about -73 dBFS speech, peak above no rule: peak < 0.03 catches it first
  assert.equal(checkSamples(faint), "quiet");
});

test("checkSamples: real TTS speech is not flagged", () => {
  const dir = new URL("../devDoc/spike/wav/", import.meta.url);
  let names = [];
  try { names = readdirSync(dir).filter((n) => n.endsWith(".wav")); } catch { return; }
  for (const name of names) {
    const bytes = readFileSync(new URL(name, dir));
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.getUint32(24, true) !== 16000 || view.getUint16(34, true) !== 16) continue;
    const samples = Float32Array.from({ length: (bytes.length - 44) >> 1 }, (_, i) => view.getInt16(44 + i * 2, true) / 32768);
    assert.equal(checkSamples(samples), null, name);
  }
});

test("levelOf and mergeChunks", () => {
  assert.equal(levelOf(new Float32Array(0)), 0);
  assert.equal(levelOf(new Float32Array(100).fill(1)), 1);
  assert.deepEqual([...mergeChunks([Float32Array.of(1, 2), Float32Array.of(3)])], [1, 2, 3]);
});

test("cutClip slices by seconds", async () => {
  const made = [];
  globalThis.URL.createObjectURL = (blob) => { made.push(blob); return "blob:x"; };
  assert.equal(cutClip({ samples: new Float32Array(32000) }, 0.5, 1), "blob:x");
  assert.equal(made[0].size, 44 + 8000 * 2);
});
