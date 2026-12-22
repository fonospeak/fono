// The on-device pronunciation scorer (Pronunciada, WebAssembly). It downloads its model and language file
// itself, checks them against a SHA-256 and keeps them in Cache Storage, so the first practice asks the
// learner (consent.js) and every later one starts at once. Audio never leaves the device.

// Where the model and language files come from. Upstream for now; the plan is our own mirror (decision D5-B).
export const FILES_BASE = "https://huggingface.co/spaces/kimitonatsu/pronunciada/resolve/main/models/";
const VENDOR = new URL("../../vendor/pronunciada@1.4.0/", import.meta.url).href;
const CACHE = "scorer-1"; // the service worker never deletes this one (it only prunes its own "vietify-" caches)

// web app language code -> pronunciada code. Hindi and Portugal's Portuguese have none (decision D7-A).
export const SCORER_LANGUAGE = Object.freeze({
  "en-us": "en", "en-gb": "en", fr: "fr", de: "de", it: "it", ru: "ru", ko: "ko",
  "es-es": "es", "es-419": "es", "pt-br": "pt", ch: "zh", ja: "ja",
});

// sha256 and bytes of each file (Hugging Face LFS listing of models/, pronunciada 1.4.0)
export const SHA256 = Object.freeze({
  "model.onnx": "b1daf6225cd93a792c7ea2b7159eb8fed11945a38a0af4deaabea06884228308",
  "pronunciada-de.bin": "f4eb1a2e751d8888c3c07f168430bec93d2d563e827c3ff0053ed64e09c03408",
  "pronunciada-en.bin": "06974b2e2d5bee60c047f6360fe2d5c4368c9d0f8a9111425839dffd695cd283",
  "pronunciada-es.bin": "dc944e2db8cf666e37ba4f477e74acb7c80254df920ea1833bc500d07b5ea52e",
  "pronunciada-fr.bin": "e9001b41c828eb15f9afcfde289f551214a788db4027ddf4ca3f22b96ca8c62d",
  "pronunciada-it.bin": "65fe5ccdacd53b7082810ca11d6524dda66d1b0ee0340889076357ca19ea4be7",
  "pronunciada-ja.bin": "264db75eb7acc64757849f8078a65baf7c9bdf60aac3c4cb60af55a3a219b841",
  "pronunciada-ko.bin": "23b09921d24966939ecb07119a5f8d0be17da30492ff077cd506c3521d2d8518",
  "pronunciada-pt.bin": "7a3848683e0e6607c65a97aab62058d256720b60cbb93efbe9db0ea22fda48e5",
  "pronunciada-ru.bin": "280ca5f5755fc9d2b5c7be14a4a41c65cc9131e0d63e9185497924d36f44b9f8",
  "pronunciada-zh.bin": "258c4d71dd23563ddfaa9b7a05f7d6500c68fa887b72d71d63e527d3164e449b",
});
export const SIZES = Object.freeze({
  "model.onnx": 52323977,
  "pronunciada-de.bin": 7845288,
  "pronunciada-en.bin": 9588704,
  "pronunciada-es.bin": 8215648,
  "pronunciada-fr.bin": 3109096,
  "pronunciada-it.bin": 3949240,
  "pronunciada-ja.bin": 5360328,
  "pronunciada-ko.bin": 7240240,
  "pronunciada-pt.bin": 7259992,
  "pronunciada-ru.bin": 8283256,
  "pronunciada-zh.bin": 10661104,
});
const WASM_BYTES = 3645551; // as transferred: GitHub Pages gzips it (13.2 MB unpacked)

const files = (lang) => ["model.onnx", `pronunciada-${lang}.bin`];
const urlOf = (name) => FILES_BASE + name;

function fail(code, cause) {
  return Object.assign(new Error(`scorer: ${code}`), { code, cause });
}

/** Megabytes a first practice in this pronunciada language downloads: wasm + model + language file. */
export function downloadMB(lang) {
  if (!SIZES[`pronunciada-${lang}.bin`]) throw new RangeError(`no scorer language ${lang}`);
  return Math.round((WASM_BYTES + files(lang).reduce((n, f) => n + SIZES[f], 0)) / 1e6);
}

export async function sha256Hex(bytes) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function openCache() {
  try { return await caches.open(CACHE); } catch { return null; } // private mode, or no Cache Storage
}

export async function isDownloaded(lang) {
  const cache = await openCache();
  if (!cache) return false;
  const hits = await Promise.all(files(lang).map((name) => cache.match(urlOf(name))));
  return hits.every(Boolean);
}

/** Asks the browser not to evict the files when the disk runs low. It may refuse; Firefox asks the learner. */
async function keepFiles() {
  try {
    if (!(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch { /* no Storage API: the files stay evictable */ }
}

/** One file as bytes: from the cache, else downloaded (with progress), verified and kept. */
async function fetchFile(name, report) {
  const cache = await openCache();
  const hit = await cache?.match(urlOf(name));
  if (hit) {
    const bytes = new Uint8Array(await hit.arrayBuffer());
    report(name, bytes.length);
    return bytes;
  }
  let response;
  try {
    response = await fetch(urlOf(name), { mode: "cors", credentials: "omit" });
  } catch (error) {
    throw fail("network", error);
  }
  if (!response.ok) throw fail("network", new Error(`${name}: ${response.status}`));
  const bytes = new Uint8Array(SIZES[name]);
  let got = 0;
  try {
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (got + value.length > bytes.length) throw fail("hash", new Error(`${name}: longer than expected`));
      bytes.set(value, got);
      got += value.length;
      report(name, got);
    }
  } catch (error) {
    throw error.code ? error : fail("network", error);
  }
  if (got !== bytes.length || (await sha256Hex(bytes)) !== SHA256[name]) throw fail("hash");
  try { await cache?.put(urlOf(name), new Response(bytes.slice())); } catch { /* no room: used without being kept */ }
  return bytes;
}

let current = null; // { lang, promise }

/**
 * The scorer of a pronunciada language. Keeps one in memory: asking for another language frees the first.
 * onProgress({loaded, total}) counts the model and the language file (the wasm is small and cached by the page).
 * Throws an Error with .code "unsupported" (no WebAssembly), "network", "hash" or "memory".
 */
export function loadScorer(lang, { onProgress = () => {} } = {}) {
  if (current?.lang === lang) return current.promise;
  if (typeof WebAssembly === "undefined") return Promise.reject(fail("unsupported"));
  if (!SIZES[`pronunciada-${lang}.bin`]) return Promise.reject(new RangeError(`no scorer language ${lang}`));
  const previous = current?.promise;
  const promise = (async () => {
    (await previous?.catch(() => null))?.free();
    const names = files(lang);
    const total = names.reduce((n, f) => n + SIZES[f], 0);
    const loaded = Object.fromEntries(names.map((f) => [f, 0]));
    const report = (name, got) => {
      loaded[name] = got;
      onProgress({ loaded: Object.values(loaded).reduce((a, b) => a + b, 0), total });
    };
    const [model, bundle] = [await fetchFile(names[0], report), await fetchFile(names[1], report)];
    try {
      const { createScorer } = await import(`${VENDOR}index.mjs`);
      const scorer = await createScorer({ lang, model, bundle, threads: 1, locateFile: (name) => VENDOR + name });
      keepFiles(); // not awaited: Firefox's question must not hold up the score
      return scorer;
    } catch (error) {
      throw fail("memory", error); // the model needs about 300 MB; the usual failure is running out
    }
  })();
  current = { lang, promise };
  promise.catch(() => { if (current?.promise === promise) current = null; });
  return promise;
}

/** strictness: 0 (understandable) | 0.5 | 1 (fully correct). Returns pronunciada's result object. */
export function score(scorer, samples, target, strictness = 0.5) {
  return scorer.score(samples, target, strictness);
}
