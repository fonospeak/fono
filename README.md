<div align="center">

# 🇻🇳✨ Vietify-web

**Give foreign pronunciation a Vietnamese-style spelling.**

<h1>🇬🇧 🇺🇸 🇫🇷 🇩🇪 🇪🇸 🇲🇽 🇷🇺 🇨🇳 🇯🇵 🇰🇷</h1>

[![Try the web app](https://img.shields.io/badge/▶%20Try%20the%20web%20app-b8332a?style=for-the-badge)](https://fonospeak.github.io/fono/)
[![Runs offline-ready](https://img.shields.io/badge/runs-in%20your%20browser-2d8a4e?style=flat-square)](https://fonospeak.github.io/fono/)
[![License](https://img.shields.io/badge/license-GPL--3.0--or--later-blue?style=flat-square)](LICENSE)

</div>

---

**Fono** is the new name of the web app: a pronunciation coach for Vietnamese speakers. The *Luyện nói* (practise speaking) tab lets you record a word, scores it on your device with the [Pronunciada](https://github.com/moglearn/pronunciada) WASM scorer, gives each word and sound a score, checks tones, stress and long sounds where the language has them, and shows the one weakest sound with its guide card. You can also listen and repeat to compare your rhythm, and review the sounds you often get wrong each day. The *Tra âm* tab is the converter: it shows which Vietnamese sound each foreign sound corresponds to. Code, URLs and repository names keep "Vietify" for now.

---

## 🌐 Web app — no install needed

> **👉 [Open the web app](https://fonospeak.github.io/fono/)**
>
> Type or paste text (or drop a `.txt` file), pick a language, and get the Vietnamese-style spelling. Works on phone and desktop. Conversion and scoring run locally in your browser. Your text is sent out only when a browser voice reads it aloud (the browser may send it to make the voice) and when you switch translation on, which is off by default: it then goes to Google, or to Microsoft when Google fails.

Supports 🇬🇧🇺🇸 **English (UK/US)**, 🇫🇷 **French**, 🇩🇪 **German**, 🇪🇸🇲🇽 **Spanish (Spain/Latin America)**, 🇷🇺 **Russian**, 🇮🇹 **Italian**, 🇵🇹🇧🇷 **Portuguese (Portugal/Brazil)**, 🇮🇳 **Hindi** (Devanagari), 🇨🇳 **Mandarin** (Chinese characters or pinyin), 🇯🇵 **Japanese** (kanji, kana or Hepburn), 🇰🇷 **Korean** (Hangul) and raw **IPA** input. The interface is in 🇻🇳 **Tiếng Việt** or **English**.

Found a wrong spelling? [Open an issue](https://github.com/fonospeak/fono/issues/new) (the web app's "Báo cách đọc sai" link fills one in for you).

---

## 💡 Why this exists

Vietnamese learners of a foreign language often struggle with unfamiliar sounds. Vietify doesn't translate meaning — it shows how a word *sounds*, spelled the way a Vietnamese speaker would read it:

```text
Bonjour tout le monde   ──▶   bông-ʒuʁ tul-môngd
```

Under the hood, [eSpeak NG](https://github.com/espeak-ng/espeak-ng) (compiled to WebAssembly) turns text into IPA, then a rule table maps IPA to Vietnamese spelling.

This is the browser version of the Python tool Vietify (itself based on [ipa-to-vie](https://github.com/vuadu/ipa-to-vie)), with the same output.

---

## 🚀 Usage
![example_webpage](example_webpage.png)

### 1. Enter your text

Type or paste text, or drop / browse a UTF-8 `.txt` file. Mandarin takes **Chinese characters** (`你好`, turned into pinyin first, shown above the result with a button to correct a reading) or **pinyin** (`ni3 hao3`), Japanese takes **kanji and kana** (`日本語を勉強しています`, turned into Hepburn rōmaji first; kanji need a Japanese dictionary of about 18 MB, downloaded once after you agree, kana do not) or **Hepburn romaji** (`konnichiwa`), Korean takes **Hangul** (`한국말`). **Speak** reads Chinese and Japanese characters with a browser voice (there is no voice for pinyin or romaji).

### 2. Pick a language and mode

| Mode | What it does |
| --- | --- |
| 😊 **Default** | Shows all three results below. |
| 🤓 **Close** (*Sát âm*) | Keeps more of the original sounds, with letters Vietnamese does not have. |
| 🤪 **Native** (*Thuần Việt*) | Adapts harder to Vietnamese: sounds it lacks are replaced, vowels are inserted where needed. |
| 💯 **IPA** | The IPA pronunciation only. |

Some languages have **options** (shown under the language): French liaison and `r`, English words inside French text, Mandarin tone sandhi, Japanese long vowels and spelling, Korean sound rules across a space. They are the CLI's `-o name=value`.

For English, German, Spanish, Russian, Italian and Portuguese the **stressed syllable is in capitals** (*computer* → `câm-PIU-đơ`, *término* → `TÊR-mi-nô`), and the IPA line shows the stress marks. The guide explains how each language's stress sounds (the link under the result, or hover a capital syllable).

A loaded **file** is converted line by line (IPA, native and close for every line) and can be downloaded as a `.txt`.

### 3. Convert, listen, compare

- **Convert** (or <kbd>Ctrl</kbd>+<kbd>Enter</kbd>) shows the result. 🔊 **Speak** reads the input aloud.
- **So sánh từng câu** (*Compare sentence by sentence*) opens a full-screen view, one block per sentence:

```text
 GỐC        Bonjour tout le monde.
 IPA        bɔ̃ʒuʁ tulmɔ̃d.
 SÁT ÂM     bông-ʒuʁ tul-môngd.
 THUẦN VIỆT bông-giuc tu-lơ-mông-đơ.
```

  **Select words** in any line and the matching words light up in all four lines — even when eSpeak fuses several words into one. <kbd>Esc</kbd> or **Thoát** returns to the converter.
- **Giải thích âm khi rê chuột** (*Explain sounds on hover*, on by default; mode *All*): hover (or tap) a sound in the IPA line, or its letters in a spelling line, and the matching parts light up in all three lines. A small card says in Vietnamese what the sound became in **Sát âm** and **Thuần Việt**, whether it is a *Khớp* (matched) or *Thích nghi* (adapted) sound, and how to pronounce it compared with Vietnamese sounds; **FR-103 ›** opens that section of the guide in a side drawer. The **Hướng dẫn** button opens the guide (one page per language, also `public/guide/*.html`).

---

## 🧭 How it works

```text
          ┌────────────┐   ┌──────────────┐   ┌────────────────┐
 text ───▶│ eSpeak NG  │──▶│ normalise    │──▶│ parse + rules  │──▶ close / native
          │ (WASM, IPA)│   │ IPA quirks   │   │ per syllable   │
          └────────────┘   └──────────────┘   └────────────────┘
```

Everything is plain static files: no server, no build step, no framework. The Python pipeline was ported function by function, and a test suite replays **640+ results from the Python version** (every language, both modes, the options) and requires identical output.

---

## 🗂 Project layout

| Path | Purpose |
| --- | --- |
| `public/` | The deployable site (HTML, CSS, JS, WASM). |
| `public/js/api.js` | The public API (`convert`, `convertAll`, the trace, the batch), like `vietify/api.py`. |
| `public/js/core/` | What every input kind shares, like `vietify/core/`: language registry (generated from Python), options, context, the spelling pipeline, repair, spelling rules, errors, the trace. |
| `public/js/engines/` | One engine per way of getting from text to spelling: `base` (IPA, eSpeak text), `french`, `russian`, `written` (pinyin, Hepburn, Hangul). |
| `public/js/inputs/` | `ipa/`, `pinyin/`, `hepburn/`, `hangul/`: parser, slots and front end of each input. |
| `public/js/rules/` | Rule tables per mode and language, the IPA clean-up and its hooks; `generated.js` holds the Python tables (generated). |
| `public/js/espeak/` | The eSpeak WASM wrapper (loads the data of one language at a time) and the `phonemizer` replacement. |
| `public/js/script/` | The pre-step for text in the original script of a language: Chinese characters → pinyin (`opencc-js` for Traditional, `jieba-wasm` for the words, `pinyin-pro` for the readings), Japanese kanji and kana → Hepburn (`kuromoji` in a Web Worker + our own kana table). Libraries load when first needed. Web only; `convert` stays synchronous and the same as Python. |
| `public/vendor/` | Libraries copied from `node_modules` by `npm run vendor`, in folders named with their version (no bundler). |
| `public/js/ui/` | The page: `app.js`, the hover card (`explain.js`, `explain-ui.js`), the comparison view (`align`, `interleave`, `sentences`), `i18n.js`. |
| `userGuide/phoneme_mapping/` | The guide sources (Vietnamese Markdown, one page per language). |
| `public/guide/` | The guide built from them (`*.html`, `index.json`; generated, see below). |
| `public/espeak/` | eSpeak NG 1.51 as WebAssembly (≈ 370 KB) and, in `data/`, the base tables and the dictionaries of English, French, German, Spanish, Russian, Italian, Portuguese and Hindi, one group per language (`wasm/data-groups.json`); a visit loads the engine, the base tables, English and the language in use (≈ 0.6 MB gzipped, with Russian ≈ 1.8 MB), and nothing for Mandarin, Japanese or Korean. |
| `wasm/` | Build script and C glue for the WebAssembly engine. |
| `tools/` | Generate rule tables and the Python reference corpus. |
| `test/` | Parity with the Python results, the language registry, conversions and errors, alignment, the guide and the trace. |

### Run locally

```sh
npm run serve        # http://localhost:8080  (needs http, not file://)
npm test             # Node ≥ 22; run npm run vendor:assets once first (the typed-text tests read the lexicons)
npm run build:wasm   # rebuild the eSpeak engine (emsdk, autotools, espeak-ng 1.51 data)
npm run vendor       # copy pinyin-pro, jieba-wasm, opencc-js and kuromoji (script + dictionary) from node_modules to public/vendor/ (after npm install; commit all but the ignored files; the dictionary and the pronunciada wasm are git-ignored)
npm run vendor:assets  # fetch the 18 MB Japanese dictionary, the 13 MB pronunciada wasm and its 10 MB lexicons from the GitHub releases (what the Pages workflow does); npm run pack:assets makes the release files
npm run build:guide  # userGuide/phoneme_mapping/*.md + ../vietify decisions -> public/guide/
npm run lint:guide   # sounds of the decision examples and the corpus that no record covers
```

**Phrase lists that come with the site.** Add a file `practice/lists/<name>.tsv` (the site has one list per language: `en.tsv`, `ja.tsv`…) (name of `a-z`, `0-9` and `-`, not starting with `my-`, not `new`), UTF-8, with these lines on top and then one `phrase<TAB>meaning` per line:

```
#language:en-us
#title:Câu tiếng Anh hằng ngày
#source:Fono
#tags column:3
How are you today?	Hôm nay bạn thế nào?	beginner useful
```

`#language:` is a language that can be scored (`en-us`, `en-gb`, `fr`, `de`, `it`, `ru`, `ko`, `es-es`, `es-419`, `pt-br`, `ch`, `ja`); `#source:` is optional and shown on the list page. `#tags column:3` is optional too: the third column holds tags separated by spaces, which learners filter by before a round. The known tags are in `public/js/practice/tags.js` (one level, `beginner`, `intermediate` or `advanced`, and `useful` when it applies); their names are the `tag_…` texts in `public/js/ui/i18n.js`. From Anki: File > Export > Notes in Plain Text (.txt) with "Include HTML and media references" unchecked, add the `#language:` and `#title:` lines on top and save it under the `.tsv` name; the first two text columns are the phrase and the meaning (later ones, such as the Tatoeba sentence number and author, are not shown). Then run `PRONUNCIADA_PYTHON=~/.venvs/pronunciada/bin/python npm run build:targets -- --lists` and commit the `.tsv` together with `public/practice/lists/` (`-- --lists --check` tells whether they differ). The build stops with the file and line of a mistake. The repository and the site are public: add only text you may publish, not sentences copied from a textbook or from someone else's deck.

**The guide.** Each language page is written in Vietnamese in `userGuide/phoneme_mapping/<lang>.md`: one `## FR-103 · title {#fr-103}` section per decision record with a one-line `**Tóm tắt:**` (shown in the hover card). What the build adds from the Python repo: the examples under each section (from the record's `Examples`), the summary table (from the rule tables), and which sounds a record explains (its `Covers:` line, GEN-019). After a decision changes: edit the record (and its `Covers:` line) in `../vietify/decision/`, the section here, then `npm run export:rules && npm run export:golden && npm run build:guide && npm test`.

---

## 🤝 Contributing

Contributions, bug fixes and new ideas are welcome. Open an issue or a pull request.

---

## 📜 License

**GPL-3.0-or-later** (the app bundles eSpeak NG and ports Vietify, both GPL). Based on [ipa-to-vie](https://github.com/vuadu/ipa-to-vie) by Rezza Inc. (MIT). See [`public/NOTICE.txt`](public/NOTICE.txt).

**Credits:** pronunciation scoring in the practice view runs on-device with [Pronunciada](https://github.com/moglearn/pronunciada) (Apache-2.0; speech model ZIPA, CC BY 4.0). Details in [`public/NOTICE.txt`](public/NOTICE.txt).

---

<div align="center">

*Made for people who learn languages by ear — and by eye.* 🎧

</div>
