// The scores of a take: a card for each word, which opens to its sounds, tones, stress and length;
// the marks of the sentence; the rhythm next to the sample's.

import { issuesOf, lengthMarks, stressMark, toneMarks } from "./delivery.js";
import { PASS } from "./result.js";

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c != null));
  return node;
};

function bar(percent) {
  const node = el("span", { className: "pr-score-bar" }, el("span"));
  node.setAttribute("aria-hidden", "true");
  node.firstChild.style.width = `${percent}%`;
  return node;
}

// pitch of the tones on the usual five levels: 55, 35, 214, 51, and a short neutral one
const CONTOURS = { 1: [5, 5], 2: [3, 5], 3: [2, 1, 4], 4: [5, 1], 5: [3, 3] };

function contour(tone) {
  const levels = CONTOURS[tone];
  const width = tone === 5 ? 12 : 32;
  const points = levels.map((level, i) => `${4 + (i * width) / (levels.length - 1)},${28 - level * 4.5}`).join(" ");
  const box = el("span", { className: "pr-tone-line" });
  box.innerHTML = `<svg viewBox="0 0 40 28" width="40" height="28" aria-hidden="true"><polyline points="${points}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  return box;
}

function toneRow(marks, t) {
  const row = el("ul", { className: "pr-marks" });
  for (const { text, expected, heard, state } of marks) {
    row.append(el("li", { className: `pr-score ${state}` }, el("b", { textContent: text }), contour(expected),
      el("small", { textContent: t(`tone_${state}`, { tone: t(`tone_name_${expected}`), heard: heard ? t(`tone_name_${heard}`) : "" }) })));
  }
  return row;
}

function stressRow({ state, syllables }, t) {
  const word = el("p", { className: `pr-stress ${state}` });
  syllables.forEach(({ ipa, stressed }, i) => word.append(i ? "·" : "", el(stressed ? "b" : "span", { className: "c-ipa", textContent: ipa })));
  return el("div", {}, word, el("small", { textContent: t(`stress_${state}`, { syllable: syllables.find((s) => s.stressed).ipa }) }));
}

function lengthRow(marks, t) {
  const row = el("ul", { className: "pr-marks" });
  for (const { text, expected, state } of marks) {
    row.append(el("li", { className: `pr-score ${state}` }, el("b", { textContent: text }), el("small", { textContent: t(`length_${expected}_${state}`) })));
  }
  return row;
}

/** Korean ㅑ is scored as two sounds, j and a: one card, with the lower marks. */
function joinGlides(phones) {
  const out = [];
  phones.forEach((phone, i) => {
    const before = phones[i - 1];
    if (phone.raw && ["j", "w"].includes(before?.raw)) out[out.length - 1] = { ...phone, prob: Math.min(phone.prob, before.prob), score: Math.min(phone.score, before.score) };
    else out.push(phone);
  });
  return out;
}

function soundRow(phones, t) {
  const row = el("ul", { className: "pr-marks" });
  for (const phone of joinGlides(phones)) {
    const percent = Math.round(phone.score * 50); // the WASM build grades a sound 0 to 2
    const pass = phone.prob >= PASS;
    row.append(el("li", { className: `pr-score pr-sound ${pass ? "ok" : "bad"}` }, el("b", { className: "c-ipa", textContent: phone.ipa }), bar(percent),
      el("small", { textContent: `${pass ? "✓" : "✗"} ${percent}`, ariaLabel: `${percent}, ${t(pass ? "drill_pass" : "drill_fail")}` })));
  }
  return row;
}

/** What one word opens to. `play` is null when the word was not heard. */
function wordDetail(word, target, { t, play, speak }) {
  const box = el("div", { className: "pr-detail" }, el("h4", { textContent: word.text }));
  const part = (title, content) => box.append(el("h5", { textContent: t(title) }), content);
  if (word.omitted) {
    box.append(el("p", { textContent: t("practice_word_unclear", { word: word.text }) }));
  } else {
    part("detail_sounds", soundRow(word.phones ?? [], t));
    const tones = toneMarks(word, target);
    if (tones.length) part("detail_tone", toneRow(tones, t));
    const stress = stressMark(word, target);
    if (stress) part("detail_stress", stressRow(stress, t));
    const lengths = lengthMarks(word, target);
    if (lengths.length) part("detail_length", lengthRow(lengths, t));
  }
  const row = el("div", { className: "pr-replay" });
  const button = (label, name, onClick) => {
    const node = el("button", { type: "button", className: "btn", textContent: label, disabled: !onClick });
    node.dataset.replay = name;
    if (onClick) node.addEventListener("click", onClick);
    row.append(node);
  };
  if (play) button(`▶ ${t("practice_own_word", { word: word.text })}`, "word", play);
  button(`🔊 ${t("practice_voice")}`, "word-voice", speak);
  box.append(row);
  return box;
}

/**
 * The grade of each word, in the order of the text; a word that was not heard has no number. `open` is the
 * index of the word shown first (-1: none). `clip(i)` plays a word of the take, `speak(i)` the voice (null: no voice).
 */
export function wordCards({ result, target, marks, open, t, clip, speak }) {
  const list = el("ul", { className: "pr-score-list" });
  const detail = el("div", { id: "pr-word-detail" });
  const buttons = marks.map((m, i) => {
    const word = result.words[i];
    const issues = issuesOf(word, target.words[i]);
    const button = el("button", { type: "button", className: `pr-score ${m.omitted ? "unheard" : m.pass ? "ok" : "bad"}` },
      el("span", { className: "pr-score-word", textContent: m.text }),
      el("b", { className: "pr-score-num", textContent: m.omitted ? "–" : m.score }),
      bar(m.omitted ? 0 : m.score),
      el("small", { textContent: t(m.omitted ? "practice_score_unheard" : m.pass ? "drill_pass" : "drill_fail") }),
      issues.length ? el("small", { className: "pr-issue", textContent: issues.map((issue) => t(`issue_${issue}`)).join(", ") }) : null);
    button.setAttribute("aria-controls", detail.id);
    button.addEventListener("click", () => show(button.getAttribute("aria-expanded") === "true" ? -1 : i));
    list.append(el("li", {}, button));
    return button;
  });
  function show(at) {
    buttons.forEach((button, i) => button.setAttribute("aria-expanded", String(i === at)));
    detail.replaceChildren();
    const word = result.words[at];
    if (word) detail.append(wordDetail(word, target.words[at], { t, play: word.omitted || word.end <= word.start ? null : () => clip(at), speak: speak(at) }));
  }
  show(open);
  return el("section", { className: "pr-scores" }, el("h4", { textContent: t("practice_scores") }), list,
    el("p", { className: "muted pr-hint", textContent: t("practice_scores_note") }), detail);
}

const decimal = (value, ui) => value.toLocaleString(ui, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function sentenceCard(marks, { t, ui }) {
  const list = el("dl", { className: "pr-sentence" });
  for (const key of ["total", "fluency", "prosodic"]) {
    list.append(el("div", {}, el("dt", { textContent: t(`sentence_${key}`) }), el("dd", {}, el("b", { textContent: decimal(marks[key], ui) }), el("small", { className: "muted", textContent: " / 10" }))));
  }
  return el("section", { className: "pr-scores" }, list, el("p", { className: "muted pr-hint", textContent: t("sentence_note") }));
}

/** The sample's words over the learner's, both stretched to the same width; only the two lengths when the voice gives no word times. */
export function rhythmCard(sample, own, words, { t, ui }) {
  const box = el("section", { className: "pr-scores pr-rhythm" }, el("h4", { textContent: t("rhythm_title") }));
  if (sample.words) {
    for (const [name, { words: spans }] of [["rhythm_sample", sample], ["rhythm_own", own]]) {
      const lane = el("div", { className: "pr-lane" });
      spans.forEach(({ from, to }, i) => {
        const piece = el("span", { textContent: words[i], title: words[i] });
        piece.style.width = `${(to - from) * 100}%`;
        lane.append(piece);
      });
      box.append(el("small", { textContent: t(name) }), lane);
    }
  }
  box.append(el("p", { className: "muted pr-hint", textContent: `${t("rhythm_seconds", { sample: decimal(sample.seconds, ui), own: decimal(own.seconds, ui) })} ${t(sample.words ? "rhythm_note" : "rhythm_no_words")}` }));
  return box;
}
