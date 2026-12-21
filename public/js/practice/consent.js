// The question before the first scorer download, in place of a result (same look as the Japanese dictionary one).
import { downloadMB } from "./scorer.js";

export const SCORER_CONSENT = "vietify.scorerConsent";

const store = {
  get() { try { return localStorage.getItem(SCORER_CONSENT); } catch { return null; } },
  set() { try { localStorage.setItem(SCORER_CONSENT, "1"); } catch { /* storage unavailable */ } },
};

/** Resolves true when the learner agrees (at once if they did before), false on "later". lang: pronunciada code. */
export function askForScorer(container, { lang, t }) {
  if (store.get() === "1") return Promise.resolve(true);
  return new Promise((resolve) => {
    const box = document.createElement("article");
    box.className = "result dict-ask";
    const button = (className, textContent, answer) => {
      const el = Object.assign(document.createElement("button"), { type: "button", className, textContent });
      el.addEventListener("click", () => {
        if (answer) store.set();
        box.remove();
        resolve(answer);
      });
      return el;
    };
    const row = Object.assign(document.createElement("div"), { className: "row-buttons" });
    row.append(button("btn primary", t("scorer_download"), true), button("btn", t("scorer_later"), false));
    box.append(
      Object.assign(document.createElement("h3"), { textContent: t("scorer_title") }),
      Object.assign(document.createElement("p"), { textContent: t("scorer_text", { mb: downloadMB(lang) }) }),
      row,
    );
    container.replaceChildren(box);
  });
}
