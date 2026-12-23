// Key-less translation, ES module port of bilingual-interleave/docs/translate-engine.js:
// Google's public web endpoint first, Microsoft's when Google fails (both send CORS "*").
// Neither is an official API: they can stop working any day.

import { hasHan } from "./script/chinese.js";
import { hasJapanese } from "./script/japanese.js";

const MAX_BATCH_ITEMS = 32;
const MAX_BATCH_CHARS = 4000;
const ATTEMPT_TIMEOUT = 8000;
const COOLDOWN = 60000;

/** Romanized text (pinyin, rōmaji) comes back as garbage, so those languages need their own script. */
const NEEDS_SCRIPT = { ch: hasHan, ja: hasJapanese, ko: (text) => /\p{Script=Hangul}/u.test(text) };

export function canTranslate(language, text) {
  if (language === "ipa" || !text.trim()) return false;
  return NEEDS_SCRIPT[language]?.(text) ?? true;
}

/** The code each service wants for a Fono language code. */
function serviceCode(service, language) {
  if (language === "ch") return service === "google" ? "zh-CN" : "zh-Hans";
  return language.split("-")[0];
}

const escapeHtml = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
const unescapeHtml = (s) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#(?:x27|39);/g, "'").replace(/&amp;/g, "&");

async function post(url, body, contentType, fetchImpl) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ATTEMPT_TIMEOUT);
  try {
    const res = await fetchImpl(url, { method: "POST", headers: { "Content-Type": contentType }, body, credentials: "omit", signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

const SERVICES = {
  async google(texts, source, target, fetchImpl) {
    const query = new URLSearchParams({ client: "gtx", sl: source, tl: target, dt: "t" });
    const body = new URLSearchParams(texts.map((text) => ["q", text]));
    const reply = await post(`https://translate.googleapis.com/translate_a/t?${query}`, body.toString(), "application/x-www-form-urlencoded", fetchImpl);
    if (texts.length === 1 && typeof reply[0] === "string") return [reply[0]];
    return reply.map((item) => (Array.isArray(item) ? item[0] : item));
  },
  async microsoft(texts, source, target, fetchImpl) {
    const query = new URLSearchParams({ from: source, to: target, isEnterpriseClient: "false" });
    const reply = await post(`https://edge.microsoft.com/translate/translatetext?${query}`, JSON.stringify(texts.map(escapeHtml)), "application/json", fetchImpl);
    return reply.map((item) => unescapeHtml(item.translations[0].text));
  },
};

const retryAt = {};
const cache = new Map();

/** Forget what was translated and which service failed (for tests). */
export function resetTranslator() {
  cache.clear();
  for (const name of Object.keys(retryAt)) delete retryAt[name];
}

function* batches(texts) {
  let batch = [];
  let chars = 0;
  for (const text of texts) {
    if (batch.length && (batch.length >= MAX_BATCH_ITEMS || chars + text.length > MAX_BATCH_CHARS)) {
      yield batch;
      batch = [];
      chars = 0;
    }
    batch.push(text);
    chars += text.length;
  }
  if (batch.length) yield batch;
}

async function translateBatch(batch, language, target, fetchImpl, now) {
  // a service that failed a moment ago is tried last
  const names = Object.keys(SERVICES);
  const ready = names.filter((name) => (retryAt[name] ?? 0) <= now());
  const errors = [];
  for (const name of [...ready, ...names.filter((n) => !ready.includes(n))]) {
    try {
      const result = await SERVICES[name](batch, serviceCode(name, language), target, fetchImpl);
      if (result.length !== batch.length) throw new Error(`got ${result.length} results for ${batch.length} inputs`);
      delete retryAt[name];
      return result;
    } catch (error) {
      retryAt[name] = now() + COOLDOWN;
      errors.push(`${name}: ${error.message}`);
    }
  }
  throw new Error(`All translation services failed: ${errors.join("; ")}`);
}

/** The translations of `texts`, in the same order; blank texts come back as they are. */
export async function translateTexts(texts, { language, target, fetch: fetchImpl = (...args) => fetch(...args), now = Date.now }) {
  const key = (text) => JSON.stringify([language, target, text]);
  const missing = [...new Set(texts.filter((text) => text.trim() && !cache.has(key(text))))];
  for (const batch of batches(missing)) {
    const result = await translateBatch(batch, language, target, fetchImpl, now);
    batch.forEach((text, i) => cache.set(key(text), result[i]));
  }
  return texts.map((text) => (text.trim() ? cache.get(key(text)) : text));
}
