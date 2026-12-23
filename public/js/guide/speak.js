// A speaker button after each example word of a guide page, read with the browser voice of the main
// page (speech/webspeech.js). No button for IPA examples, for Chinese and Japanese (their examples are
// pinyin and Hepburn, which voices read badly), or for a language without a good voice.
import { createWebSpeech, stripMarkers } from "../speech/webspeech.js";

const SPEAKER = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M3 9v6h4l5 4V5L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z"/></svg>';
const ROMANIZED = new Set(["ipa", "ch", "zh", "ja"]);

const speech = createWebSpeech();
if (speech.available) {
  await speech.refresh();
  let active = null;
  const done = (button) => { if (active === button) { active = null; } button.classList.remove("on"); };
  for (const item of document.querySelectorAll("li[data-lang]")) {
    const lang = item.dataset.lang;
    const word = item.querySelector(".ex-word");
    if (!word || ROMANIZED.has(lang) || !speech.canSpeak(lang)) continue;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ex-play";
    button.innerHTML = SPEAKER;
    button.title = button.ariaLabel = document.documentElement.lang === "en" ? "Listen" : "Nghe";
    button.addEventListener("click", () => {
      if (active === button) { speech.stop(); done(button); return; }
      if (active) done(active);
      active = button;
      button.classList.add("on");
      speech.speak(stripMarkers(word.textContent).trim(), lang).catch(() => {}).finally(() => done(button));
    });
    word.after(button);
  }
}
