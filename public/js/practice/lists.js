// A learner's own phrase lists: read from pasted text or a file (plain lines, columns, Anki's "Notes in Plain
// Text" export) and kept on this device as an array of { id, language, title, items: [{ text, vi }] }.

import { phraseKey } from "./phrases.js";

export const LISTS_KEY = "vietify.lists";
export const MAX_ITEMS = 1000;
export const MAX_PHRASE = 200;

const SEPARATORS = { tab: "\t", comma: ",", semicolon: ";", pipe: "|", space: " ", colon: ":" };
const HEADER = /^#([a-z ]+):(.*)$/i;
const SPECIAL_COLUMNS = ["guid", "notetype", "deck", "tags"];
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** The "#name:value" lines at the top, and the text after them. */
function splitHeader(text) {
  const lines = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
  const header = {};
  let at = 0;
  for (; at < lines.length; at++) {
    const match = HEADER.exec(lines[at]);
    if (match) header[match[1].toLowerCase()] = match[2];
    else if (lines[at].trim()) break;
  }
  return { header, body: lines.slice(at).join("\n") };
}

function separatorOf(named, body) {
  // a tab or a space given as itself must not be trimmed away
  const given = named?.length === 1 ? named : SEPARATORS[named?.trim().toLowerCase()];
  if (given) return given;
  if (body.includes("\t")) return "\t";
  const lines = body.split("\n").filter((line) => line.trim());
  return [";", "|"].find((mark) => lines.length && lines.every((line) => line.includes(mark))) ?? null;
}

/** Rows of cells. A cell is quoted only when its closing quote ends it; otherwise the quote is part of the phrase. */
function rowsOf(body, separator) {
  if (!separator) return body.split("\n").map((line) => [line]);
  const mark = `\\u${separator.charCodeAt(0).toString(16).padStart(4, "0")}`;
  const quoted = new RegExp(`"([^"]*(?:""[^"]*)*)"(?=${mark}|\\n|$)`, "y");
  const plain = new RegExp(`[^${mark}\\n]*`, "y");
  const rows = [];
  let row = [];
  let at = 0;
  for (;;) {
    quoted.lastIndex = plain.lastIndex = at;
    const match = quoted.exec(body);
    row.push(match ? match[1].replaceAll('""', '"') : plain.exec(body)[0]);
    at = match ? quoted.lastIndex : plain.lastIndex;
    if (body[at] !== separator) {
      rows.push(row);
      row = [];
      if (at >= body.length) return rows;
    }
    at++;
  }
}

function decode(entity, name) {
  if (name[0] !== "#") return ENTITIES[name.toLowerCase()] ?? entity;
  const code = name[1].toLowerCase() === "x" ? parseInt(name.slice(2), 16) : Number(name.slice(1));
  return code <= 0x10ffff ? String.fromCodePoint(code) : entity;
}

/** A cell as the text to say: no cloze marks, sounds or HTML. */
const clean = (cell) => phraseKey(cell
  .replace(/\{\{c\d+::([\s\S]*?)(?:::[\s\S]*?)?\}\}/g, "$1")
  .replace(/\[sound:[^\]]*\]/g, "")
  .replace(/<!--[\s\S]*?-->/g, "")
  .replace(/<\/?(?:br|div|p|li)\b[^<>]*>/gi, " ")
  .replace(/<\/?[a-z][a-z0-9-]*(?:\s[^<>]*)?\/?>/gi, "")
  .replace(/&(#\d+|#x[\da-f]+|[a-z]+);/gi, decode));

/** The columns that are not phrase or meaning, as 0-based indexes. */
function specialColumns(header, separator) {
  const skip = new Set(SPECIAL_COLUMNS.map((name) => Number(header[`${name} column`]) - 1));
  (header.columns?.split(separator ?? "\t") ?? []).forEach((name, i) => {
    if (SPECIAL_COLUMNS.includes(name.trim().toLowerCase())) skip.add(i);
  });
  return skip;
}

/** { title, source, items: [{ text, vi }], dropped: counts of the rows left out }. */
export function parseList(text, { swap = false } = {}) {
  const { header, body } = splitHeader(text);
  const separator = separatorOf(header.separator, body);
  const skip = specialColumns(header, separator);
  const items = [];
  const dropped = { repeated: 0, long: 0, over: 0, empty: 0 };
  const seen = new Set();
  for (const row of rowsOf(body, separator)) {
    if (row.every((cell) => !cell.trim())) continue;
    let [phrase = "", vi = ""] = row.filter((_, i) => !skip.has(i)).map(clean);
    if (swap) [phrase, vi] = [vi, phrase];
    if (!phrase) dropped.empty++;
    else if ([...phrase].length > MAX_PHRASE) dropped.long++;
    else if (seen.has(phrase)) dropped.repeated++;
    else if (items.length >= MAX_ITEMS) dropped.over++;
    else {
      seen.add(phrase);
      items.push({ text: phrase, vi });
    }
  }
  return { title: header.title?.trim() ?? "", source: header.source?.trim() ?? "", items, dropped };
}

/** A cell written so that parseList reads the same text back. */
function cellOf(text) {
  const safe = text.replace(/&(?=#?\w+;)|<(?=[a-z/!])|\[(?=sound:)|\{(?=\{c\d+::)/gi, (c) => `&#${c.charCodeAt(0)};`);
  // a leading # would be read as a header line, a leading quote as a quoted field
  return /^["#]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

const rowText = ({ text, vi }) => (vi ? `${cellOf(text)}\t${cellOf(vi)}` : cellOf(text));

export function listText({ title, items }) {
  return ["#separator:tab", `#title:${title}`, ...items.map(rowText)].join("\n");
}

/** The items as text for the paste box; the separator is named only when the rows alone would read differently. */
export function boxText(items) {
  const rows = items.map(rowText).join("\n");
  const read = parseList(rows).items;
  const same = read.length === items.length && read.every(({ text, vi }, i) => text === items[i].text && vi === items[i].vi);
  return same ? rows : `#separator:tab\n${rows}`;
}

export const newListId = () => `my-${Math.random().toString(36).slice(2, 8)}`;

export const isList = (list) => ["id", "language", "title"].every((key) => typeof list?.[key] === "string")
  && Array.isArray(list.items)
  && list.items.every((item) => typeof item?.text === "string" && typeof item.vi === "string");

export function readLists(store) {
  try {
    const data = JSON.parse(store.get(LISTS_KEY) ?? "[]");
    return Array.isArray(data) ? data.filter(isList) : [];
  } catch {
    return [];
  }
}

/** False when the device did not keep it: store.set says nothing when the storage is full. */
export function writeLists(store, lists) {
  const json = JSON.stringify(lists);
  store.set(LISTS_KEY, json);
  return store.get(LISTS_KEY) === json;
}

export function saveList(store, list) {
  const lists = readLists(store);
  const at = lists.findIndex((other) => other.id === list.id);
  return writeLists(store, at < 0 ? [...lists, list] : lists.with(at, list));
}

export const deleteList = (store, id) => writeLists(store, readLists(store).filter((list) => list.id !== id));
