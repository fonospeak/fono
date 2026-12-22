// The question before a practice download, in place of a result (same look as the Japanese dictionary one).

export const SCORER_CONSENT = "vietify.scorerConsent";

const store = {
  get() { try { return localStorage.getItem(SCORER_CONSENT); } catch { return null; } },
  set() { try { localStorage.setItem(SCORER_CONSENT, "1"); } catch { /* storage unavailable */ } },
};

export const scorerAgreed = () => store.get() === "1";

/**
 * Resolves true when the learner agrees, false on "later". what: "scorer" (remembered for every language)
 * or "text" (the dictionary of a typed text alone); mb: the size to show.
 */
export function askForDownload(container, { what, mb, t }) {
  return new Promise((resolve) => {
    const box = document.createElement("article");
    box.className = "result dict-ask";
    const button = (className, textContent, answer) => {
      const el = Object.assign(document.createElement("button"), { type: "button", className, textContent });
      el.addEventListener("click", () => {
        if (answer && what === "scorer") store.set();
        box.remove();
        resolve(answer);
      });
      return el;
    };
    const row = Object.assign(document.createElement("div"), { className: "row-buttons" });
    row.append(button("btn primary", t(what === "scorer" ? "scorer_download" : "dict_download"), true), button("btn", t("scorer_later"), false));
    box.append(
      Object.assign(document.createElement("h3"), { textContent: t(what === "scorer" ? "scorer_title" : "practice_text_ask_title") }),
      Object.assign(document.createElement("p"), { textContent: t(what === "scorer" ? "scorer_text" : "practice_text_ask", { mb }) }),
      row,
    );
    container.replaceChildren(box);
  });
}
