// Builds the guide of English speakers: userGuide/anglify/*.md -> public/guide/en/*.html + index.json
// (same index shape as tools/build_guide.py, read by public/js/ui/explain.js).
//
//   node tools/build_guide_en.mjs [--check]
//
// A section `## AFR-101 · Title {#afr-101}` is one record. Its lines:
//   **Summary:** one sentence, shown on hover (required, at most 240 characters)
//   **Common mistake:** {sound} or {spelling}, then a sentence (shown on hover, up to **Fix:**);
//                       {pair: y>u} after the tag backs the drills of js/practice/drills.js
//   Covers: onset ʁ; coda ʁ        the sounds it explains, as anglify's parser reads them
//   Examples: rouge | trois        their spelling is filled in by the converter, so it cannot go stale
//   Examples [es-419]: cerveza     another language than the page's
import { readFileSync, writeFileSync } from "node:fs";
import { convertAll } from "../public/js/api.js";
import { getEngine } from "../test/helpers.js";

const SRC = new URL("../userGuide/anglify/", import.meta.url);
const OUT = new URL("../public/guide/en/", import.meta.url);
const CSS = readFileSync(new URL("guide.css", import.meta.url), "utf8");
// index key -> [page, title, language of the examples]
const PAGES = {
  chung: ["general", "How the spelling works", "en-us"],
  fr: ["fr", "French", "fr"],
  es: ["es", "Spanish", "es-es"],
  de: ["de", "German", "de"],
  it: ["it", "Italian", "it"],
  pt: ["pt", "Portuguese", "pt-br"],
  ru: ["ru", "Russian", "ru"],
  hi: ["hi", "Hindi", "hi"],
  zh: ["zh", "Mandarin", "ch"],
  ja: ["ja", "Japanese", "ja"],
  ko: ["ko", "Korean", "ko"],
  en: ["en", "English", "en-us"],
};
const SPECIAL = {
  chung: { epen: "ANG-106" },
  ...Object.fromEntries(["en", "es", "de", "it", "pt", "ru"].map((code) => [code, { stress: `A${code.toUpperCase()}-003` }])),
};
const KINDS = { "{sound}": ["sound", "Sound English lacks · practice"], "{spelling}": ["letter", "Spelling trap · handled"] };

const PAIR_TAG = / \{pair: ([^{}]*)\}/; // as in tools/build_guide.py: target>sub1,sub2; target2>sub

const errors = [];
const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function inline(text) {
  let out = escape(text);
  for (const [tag, [kind, label]] of Object.entries(KINDS)) out = out.replaceAll(tag, `<span class="pit-kind ${kind}">${label}</span>`);
  return out
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*\n]+)\*/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
}

/** Paragraphs, `- ` lists and tables. */
function blocks(lines) {
  const html = [];
  for (const block of lines.join("\n").split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean)) {
    const rows = block.split("\n");
    if (rows.every((row) => row.startsWith("- "))) html.push(`<ul>${rows.map((row) => `<li>${inline(row.slice(2))}</li>`).join("")}</ul>`);
    else if (rows[0].startsWith("|")) {
      const cells = (row, tag) => `<tr>${row.replace(/^\||\|$/g, "").split("|").map((c) => `<${tag}>${inline(c.trim())}</${tag}>`).join("")}</tr>`;
      html.push(`<table><thead>${cells(rows[0], "th")}</thead><tbody>${rows.slice(2).map((row) => cells(row, "td")).join("")}</tbody></table>`);
    } else html.push(`<p>${inline(rows.join(" "))}</p>`);
  }
  return html.join("\n");
}

function sectionsOf(text) {
  const sections = [];
  for (const line of text.split("\n")) {
    const head = /^(#{1,3}) (.*?)(?: \{#([\w-]+)\})?\s*$/.exec(line);
    if (head) sections.push({ level: head[1].length, title: head[2], anchor: head[3] ?? null, lines: [] });
    else sections.at(-1)?.lines.push(line);
  }
  return sections;
}

const engine = await getEngine();

function examplesHtml(language, words) {
  const items = words.map((word) => {
    const { native, close, ipa } = convertAll(word, language, engine, { target: "en" });
    return `<li data-lang="${language}"><em class="ex-word">${escape(word)}</em> <small>/${escape(ipa)}/</small> → Close <code>${escape(close.vie)}</code> · Easy <code>${escape(native.vie)}</code></li>`;
  });
  return `<div class="examples"><strong>Examples</strong><ul>${items.join("")}</ul></div>`;
}

function buildPage(key) {
  const [page, title, language] = PAGES[key];
  const guide = { title, file: `en/${page}.html`, records: {}, covers: {}, ...(SPECIAL[key] ? { special: SPECIAL[key] } : {}) };
  const body = [];
  const toc = [];
  for (const { level, title: heading, anchor, lines } of sectionsOf(readFileSync(new URL(`${page}.md`, SRC), "utf8"))) {
    const id = /^a[a-z]{2}-\d{3}$/.test(anchor ?? "") ? anchor.toUpperCase() : null;
    const field = (name) => lines.find((line) => line.startsWith(name))?.slice(name.length).trim();
    const cls = !id || id.startsWith("ANG") ? "general" : Number(id.slice(4)) >= 100 ? "adapted" : "matched";
    const prose = lines.filter((line) => !/^(Covers|Examples)( \[[\w-]+\])?:/.test(line)).map((line) => line.replace(PAIR_TAG, ""));
    if (level === 2 && anchor) toc.push(`<li><a href="#${anchor}">${escape(heading)}</a></li>`);
    const badge = !id || cls === "general" ? "" : ` <span class="badge ${cls}">${cls === "adapted" ? "Adapted" : "Matches"}</span>`;
    body.push(`<h${level}${anchor ? ` id="${anchor}"` : ""}>${inline(heading)}${badge}</h${level}>`, blocks(prose));
    for (const line of lines) {
      const examples = /^Examples(?: \[([\w-]+)\])?:(.*)$/.exec(line);
      if (examples) body.push(examplesHtml(examples[1] ?? language, examples[2].split("|").map((w) => w.trim()).filter(Boolean)));
    }
    if (!id) continue;
    if (lines.some((line) => line.startsWith("HINT"))) errors.push(`${page}: ${id} still has a HINT line`);
    const summary = field("**Summary:**");
    if (!summary) errors.push(`${page}: ${id} has no **Summary:** line`);
    else if (summary.length > 240) errors.push(`${page}: summary of ${id} is ${summary.length} characters (max 240)`);
    const record = (guide.records[id] = { title: heading, cls, summary: inline(summary ?? ""), anchor });
    const tagged = field("**Common mistake:**");
    if (tagged) {
      const pairs = PAIR_TAG.exec(tagged)?.[1].split(";").map((group) => group.split(">").map((x) => x.trim()));
      if (pairs) record.pairs = pairs.map(([sound, others]) => [sound, others.split(",").map((x) => x.trim())]);
      const mistake = tagged.replace(PAIR_TAG, "");
      const tag = Object.keys(KINDS).find((t) => mistake.startsWith(t));
      if (!tag) errors.push(`${page}: common mistake of ${id} must start with {sound} or {spelling}`);
      else Object.assign(record, { pitfall_kind: KINDS[tag][0], pitfall: inline(mistake.slice(tag.length).split("**Fix:**")[0].trim()) });
    }
    // the parser writes a nasal vowel as vowel + combining tilde
    const covers = (field("Covers:") ?? "").replace(/[ãẽĩõũ]/gu, (vowel) => vowel.normalize("NFD"));
    for (const part of covers.split(";").map((p) => p.trim()).filter(Boolean)) {
      const [kind, ...symbols] = part.split(/\s+/);
      if (!["onset", "medial", "nucleus", "coda"].includes(kind)) errors.push(`${page}: ${id} covers unknown kind ${kind}`);
      for (const symbol of symbols) (guide.covers[`${kind} ${symbol}`] ??= []).push(id);
    }
  }
  const nav = Object.values(PAGES).map(([p, t]) => `<a href="${p}.html"${p === page ? ' aria-current="page"' : ""}>${t}</a>`).join(" ");
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Fono</title>
<style>${CSS}</style>
<script type="module" src="../../js/guide/speak.js"></script>
<script>if (location.search.includes("embed")) document.documentElement.classList.add("embed");</script>
</head>
<body>
<nav class="pages">${nav}</nav>
<main>
<ul class="toc">${toc.join("")}</ul>
${body.join("\n")}
</main>
</body>
</html>
`;
  return [guide, page, html];
}

const files = {};
const index = {};
for (const key of Object.keys(PAGES)) {
  const [guide, page, html] = buildPage(key);
  index[key] = guide;
  files[`${page}.html`] = html;
}
files["index.json"] = `${JSON.stringify(index, null, 1)}\n`;
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
if (process.argv.includes("--check")) {
  const stale = Object.entries(files).filter(([name, text]) => { try { return readFileSync(new URL(name, OUT), "utf8") !== text; } catch { return true; } });
  if (stale.length) { console.error(`stale, run npm run build:guide:en: ${stale.map(([n]) => n).join(", ")}`); process.exit(1); }
} else {
  for (const [name, text] of Object.entries(files)) writeFileSync(new URL(name, OUT), text);
  console.log(`wrote public/guide/en (${Object.values(index).map((g) => Object.keys(g.records).length).join(" + ")} records)`);
}
