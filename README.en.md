<div align="center">

# 🇻🇳🎙️ Fono

**A pronunciation coach for Vietnamese speakers: see the sound, say it, find out what to fix.**

<h1>🇬🇧 🇺🇸 🇫🇷 🇩🇪 🇪🇸 🇲🇽 🇷🇺 🇮🇹 🇵🇹 🇧🇷 🇮🇳 🇨🇳 🇯🇵 🇰🇷</h1>

[![Try the web app](https://img.shields.io/badge/▶%20Try%20the%20web%20app-b8332a?style=for-the-badge)](https://fonospeak.github.io/fono/)
[![Runs in your browser](https://img.shields.io/badge/runs-in%20your%20browser-2d8a4e?style=flat-square)](https://fonospeak.github.io/fono/)
[![Scored on your device](https://img.shields.io/badge/scored-on%20your%20device-7c3aed?style=flat-square)](#-privacy)
[![License](https://img.shields.io/badge/license-GPL--3.0--or--later-blue?style=flat-square)](LICENSE)

[Tiếng Việt](README.md) · **English**

</div>

---

**Fono** has three tabs that work together:

| Tab | What it does |
| --- | --- |
| 🃏 **Luyện câu** (*Phrases*, experimental) | Fono shows one phrase at a time, from a ready-made list or your own. You say it, and Fono scores each word and sound, then points at the one sound to fix first. |
| 🎯 **Luyện âm** (*Sounds*, experimental) | Lessons on the sounds Vietnamese speakers often get wrong, scored the same way. |
| 🗺️ **Tra âm** (*Sound map*) | Rewrites foreign text in Vietnamese-style spelling and explains which Vietnamese sound each foreign sound corresponds to. |

> Fono was called **Vietify-web** before. [Vietify](https://github.com/fonospeak/vietify) is still the name of the Python engine behind the sound map, so you will meet it in the code.

---

## 🌐 Web app: no install needed

> **👉 [Open the web app](https://fonospeak.github.io/fono/)**
>
> Works on phone and desktop, and can be added to the home screen. The interface is in 🇻🇳 **Tiếng Việt** or **English**.
>
> **English speakers** can choose "English (US)" when the page asks for their native language (or later, at the bottom of the page). Words are then respelled with English letters: *gracias* becomes `GRAH-syahss`. It works for every language in the table below, with its own guide, sound lessons and English meanings for the phrase lists.

| Language | 🗺️ Sound map | 🎙️ Scoring |
| --- | :---: | :---: |
| 🇬🇧🇺🇸 English (UK/US) | ✅ | ✅ judged as American |
| 🇫🇷 French | ✅ | ✅ |
| 🇩🇪 German | ✅ | ✅ |
| 🇪🇸🇲🇽 Spanish (Spain/Latin America) | ✅ | ✅ judged as Latin American |
| 🇷🇺 Russian | ✅ | ✅ |
| 🇮🇹 Italian | ✅ | ✅ |
| 🇧🇷 Portuguese (Brazil) | ✅ | ✅ |
| 🇵🇹 Portuguese (Portugal) | ✅ | – |
| 🇮🇳 Hindi (Devanagari) | ✅ | – |
| 🇨🇳 Mandarin (Chinese characters or pinyin) | ✅ | ✅ characters only |
| 🇯🇵 Japanese (kanji, kana or Hepburn) | ✅ | ✅ lessons and the built-in phrases only |
| 🇰🇷 Korean (Hangul) | ✅ | ✅ |
| 💯 Raw IPA | ✅ | – |

Found a wrong spelling? [Open an issue](https://github.com/fonospeak/fono/issues/new) (the web app's "Báo cách đọc sai" link fills one in for you).

---

## 💡 Why this exists

Everyone learning a language maps its sounds onto the ones they already know. Fono makes that systematic for Vietnamese speakers: it shows how a word *sounds*, spelled the way a Vietnamese speaker would read it, and marks where Vietnamese has no such sound:

```text
Bonjour tout le monde   ──▶   bông-ʒuʁ tul-môngd
```

Then you say it, and the scorer tells you which sound to work on. The goal is to be understood, not to sound "perfect".

---

## 🚀 Usage

### 🎙️ Phrases and sounds (*Luyện câu*, *Luyện âm*)

Pick a language with the flags at the top, then a way to practise:

| Way to practise | What you do |
| --- | --- |
| 🎯 **Lessons** (Sounds tab) | One lesson for each sound Vietnamese speakers often get wrong, some with drills on word pairs that are easy to mix up. |
| 🃏 **Phrase lists** (Phrases tab) | About 13,400 phrases with Vietnamese meanings, in ten languages. One button starts a round; say each phrase until it passes, or skip it. Open **Tùy chỉnh** (*Customise*) to filter by level and choose 5, 10, 20 or all. |
| ➕ **Your own list** (Phrases tab) | Paste phrases or open a text file exported from Anki. Lists can be backed up to a file and restored on another device. |
| ✍️ **Your own text** | Type a text in the sound map and press 🎙 to practise it one sentence at a time. |
| 📅 **Daily review** (*Ôn mỗi ngày*, Sounds tab) | Sounds you miss come back soon, sounds you get right come back later. |

After each take you get:

- a **score out of 100 for each word**; press a word to see each sound, and the tones, stress and long or short sounds where the language has them;
- the **one sound to fix first**, with its card from the guide;
- your own voice and the sample, to compare by ear. **Nghe rồi nói theo** (*Listen, then repeat*) also draws both rhythms.

You choose how strict the scoring is: *Dễ*, *Vừa* or *Khó* (understandable, careful, native-like).

> 📦 The first practice asks before it downloads the scorer and its speech model (about 60 to 70 MB, depending on the language). Your browser keeps them, so this happens once. Your own text may also need a dictionary for its language (up to about 5.5 MB, for German).

### 🗺️ Look up sounds (*Tra âm*)

#### 1. Enter your text

Type or paste text, or drop / browse a UTF-8 `.txt` file. Three languages have their own input:

- 🇨🇳 **Mandarin**: Chinese characters (`你好`, turned into pinyin first, with a button to correct a reading) or pinyin (`ni3 hao3`).
- 🇯🇵 **Japanese**: kanji and kana (`日本語を勉強しています`, turned into Hepburn rōmaji first) or Hepburn romaji (`konnichiwa`). Kanji need a Japanese dictionary of about 18 MB, downloaded once after you agree; kana do not.
- 🇰🇷 **Korean**: Hangul (`한국말`).

#### 2. Pick a language and the lines to show

| Line | What it shows |
| --- | --- |
| 💯 **IPA** | The IPA pronunciation. |
| 🤓 **Close** (*Sát âm*) | Keeps more of the original sounds, with letters Vietnamese does not have. |
| 🤪 **Native** (*Thuần Việt*) | Adapts harder to Vietnamese: sounds it lacks are replaced, vowels are inserted where needed. |
| 🌏 **Meaning** (*Dịch nghĩa*) | A translation, off by default. |

Pick the language with the flags at the top. Open **Tùy chỉnh** (*Customise*) to hide lines or change their order. Some languages also have their own **options** there: French liaison and `r`, English words inside French text, Mandarin tone sandhi, Japanese long vowels and spelling, Korean sound rules across a space. They are the Vietify CLI's `-o name=value`.

For English, German, Spanish, Russian, Italian and Portuguese the **stressed syllable is in capitals** (*computer* → `câm-PIU-đơ`, *término* → `TÊR-mi-nô`), and the IPA line shows the stress marks.

A loaded **file** is converted line by line (IPA, native and close for every line) and can be downloaded as a `.txt`.

#### 3. Convert, listen, compare

- **Chuyển đổi** (*Convert*, or <kbd>Ctrl</kbd>+<kbd>Enter</kbd>) shows the result. 🔊 **Đọc** (*Speak*) reads the input aloud. Chinese and Japanese need the original characters for this: there is no voice for pinyin or romaji.
- **Từng câu** (*Sentence by sentence*) shows one block per sentence:

```text
 GỐC        Bonjour tout le monde.
 IPA        bɔ̃ʒuʁ tulmɔ̃d.
 SÁT ÂM     bông-ʒuʁ tul-môngd.
 THUẦN VIỆT bông-giuc tu-lơ-mông-đơ.
```

- **Select words** in any line and the matching words light up in the others, even when eSpeak fuses several words into one.
- **Hover (or tap) a sound** to see what it became in each spelling, whether it is *Khớp* (matched) or *Thích nghi* (adapted), and the mistake Vietnamese speakers often make with it. The card links to that section of the guide.
- **Sao chép link** (*Copy link*) shares the text, language and options as a link.
- **Hướng dẫn** (*Guide*) opens the guide, one page per language.

---

## 🔒 Privacy

Conversion and scoring run in your browser. **Your recordings never leave your device**, and your lists and progress are stored only there. Text you type is sent out in three cases:

- 🔊 a browser voice reads it aloud (the browser may send it out to make the voice);
- 🌏 you ask for a translation, which is off by default: the text goes to Google, or to Microsoft when Google fails;
- 🐞 you submit a report on GitHub, which contains the text you are reporting.

---

## 🧭 How it works

```text
 🗺️ Sound map
          ┌────────────┐   ┌──────────────┐   ┌────────────────┐
 text ───▶│ eSpeak NG  │──▶│ normalise    │──▶│ parse + rules  │──▶ close / native
          │ (WASM, IPA)│   │ IPA quirks   │   │ per syllable   │
          └────────────┘   └──────────────┘   └────────────────┘

 🎙️ Phrases, Sounds
          ┌────────────┐   ┌──────────────┐   ┌────────────────┐
 voice ──▶│ recorder   │──▶│ Pronunciada  │──▶│ marks + guide  │──▶ the sound to fix
          │ (16 kHz)   │   │ (WASM, ZIPA) │   │ card           │
          └────────────┘   └──────────────┘   └────────────────┘
                                  ▲
 phrase ──▶ expected sounds ──────┘
```

Mandarin, Japanese and Korean skip eSpeak: pinyin, Hepburn and Hangul have their own parsers.

Everything is plain static files: no server, no build step, no framework. The sound map is a function-by-function port of the Python [Vietify](https://github.com/fonospeak/vietify), and a test suite replays **850+ results from the Python version** (every language, both spellings, the options) and requires identical output.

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
| `public/js/anglify/` | The respelling for English speakers (IPA → `HOR-muzz`): clean-up, sound tables, one layer per language, syllables. It exists in JavaScript only; its rules are in `userGuide/anglify/`. |
| `public/js/espeak/` | The eSpeak WASM wrapper (loads the data of one language at a time) and the `phonemizer` replacement. |
| `public/js/script/` | The pre-step for original scripts: Chinese characters → pinyin (`opencc-js` for Traditional, `jieba-wasm` for the words, `pinyin-pro` for the readings), Japanese kanji and kana → Hepburn (`kuromoji` in a Web Worker + our own kana table). Libraries load when first needed. |
| `public/js/practice/` | The Phrases and Sounds tabs: recorder, scorer, results, lessons, drills, review, phrase lists and backup. `text/` turns a typed text into the sounds to expect (a port of Pronunciada's Python text front ends). |
| `public/js/speech/`, `public/js/translate.js` | Reading aloud with browser voices; the optional translation. |
| `public/js/ui/` | The page: `app.js`, the hover card (`explain.js`, `explain-ui.js`), the sentence view (`align`, `interleave`, `sentences`), `i18n.js`. |
| `public/practice/` | Lessons and phrase lists with their scoring targets (generated from `practice/`), and `lex/`, the dictionaries for typed text. |
| `public/guide/` | The guide (`*.html`, `index.json`; generated from `userGuide/`). |
| `public/espeak/` | eSpeak NG 1.51 as WebAssembly and its data, one group per language (`wasm/data-groups.json`). A visit loads the engine, the base tables, English and the language in use, and nothing for Mandarin, Japanese or Korean. |
| `public/vendor/` | Libraries copied from `node_modules` by `npm run vendor`, in folders named with their version (no bundler). |
| `practice/` | Sources of the lessons (`lessons/*.json`) and the phrase lists (`lists/*.tsv`). |
| `userGuide/phoneme_mapping/` | The guide sources (Vietnamese Markdown, one page per language). |
| `userGuide/anglify/` | The guide for English speakers and the rules of their respelling (`npm run build:guide:en`). |
| `wasm/` | Build script and C glue for the eSpeak engine. |
| `tools/` | Generators (rule tables, reference corpus, scoring targets, guide), vendoring, browser test. |
| `test/` | Parity with the Python results, conversions, the guide, and the practice logic. |

### Run locally

You need **Node ≥ 22** and Python 3 (for the small web server).

```sh
git clone https://github.com/fonospeak/fono.git
cd fono
npm install
npm run vendor:assets  # fetch the big files that are not in git: Japanese dictionary (18 MB), scorer (13 MB), dictionaries for typed text (10 MB)
npm run serve          # http://localhost:8080  (needs http, not file://)
```

| Command | What it does |
| --- | --- |
| `npm test` | Unit and parity tests. |
| `npm run test:browser` | Drives the page in headless Chrome (set `CHROME_PATH` if it is not found). |
| `npm run vendor` | Copies the libraries from `node_modules` to `public/vendor/`. |
| `npm run build:targets` | Rebuilds the scoring targets of the lessons and phrase lists (needs the Python package `pronunciada`). |
| `npm run build:guide` | `userGuide/phoneme_mapping/*.md` + `../vietify` decisions → `public/guide/`. |
| `npm run lint:guide` | Lists the sounds of the decision examples and the corpus that no record covers. |
| `npm run build:wasm` | Rebuilds the eSpeak engine (emsdk, autotools, espeak-ng 1.51 data). |
| `npm run pack:assets` | Makes the release files that `vendor:assets` downloads. |

A push to `main` deploys `public/` to GitHub Pages.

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

Contributions, bug fixes and new ideas are welcome. Open an issue or a pull request. A change to a spelling rule starts in the Python [Vietify](https://github.com/fonospeak/vietify), because both versions must give the same output. The respelling for English speakers has no Python version: change `public/js/anglify/`, its page in `userGuide/anglify/` and `test/anglify.test.js` together.

---

## 📜 License

Fono is **GPL-3.0-or-later** (it bundles eSpeak NG and ports Vietify, both GPL). See [`LICENSE`](LICENSE). The components and data below keep their own licenses; full notices are in [`public/NOTICE.txt`](public/NOTICE.txt).

## 🙏 Credits

Fono stands on the work of many open projects. Thank you!

**🗺️ Sound map**

| Project | What Fono uses it for | License |
| --- | --- | --- |
| [Vietify](https://github.com/fonospeak/vietify) | The conversion rules and parsers, ported to JavaScript | GPL-3.0-or-later |
| [ipa-to-vie](https://github.com/vuadu/ipa-to-vie) by Rezza Inc. | The original project Vietify is based on | MIT |
| [eSpeak NG](https://github.com/espeak-ng/espeak-ng) 1.51 | Text to IPA, and the fallback voice | GPL-3.0-or-later |
| [Emscripten](https://github.com/emscripten-core/emscripten) | Compiles eSpeak NG to WebAssembly | MIT / UIUC |

**🈶 Chinese and Japanese text**

| Project | What Fono uses it for | License |
| --- | --- | --- |
| [pinyin-pro](https://github.com/zh-lx/pinyin-pro) | Chinese characters to pinyin | MIT |
| [jieba-wasm](https://github.com/fengkx/jieba-wasm), [jieba-rs](https://github.com/messense/jieba-rs), [jieba](https://github.com/fxsjy/jieba) | Finding the words in a Chinese text; word frequencies | MIT |
| [opencc-js](https://github.com/nk2028/opencc-js) | Traditional to Simplified characters | MIT |
| [OpenCC](https://github.com/BYVoid/OpenCC) | The dictionaries in opencc-js | Apache-2.0 |
| [kuromoji.js](https://github.com/takuyaa/kuromoji.js) | Readings of Japanese kanji | Apache-2.0 |
| mecab-ipadic 2.7.0 (Nara Institute of Science and Technology) | The dictionary in kuromoji.js | [NAIST terms](public/vendor/kuromoji@0.1.2/NOTICE.md) |

**🎙️ Scoring**

| Project | What Fono uses it for | License |
| --- | --- | --- |
| [Pronunciada](https://github.com/moglearn/pronunciada) | The on-device scorer, and the text front ends ported to JavaScript | Apache-2.0 |
| [ZIPA](https://github.com/lingjzhu/zipa) (Zhu et al.) | The speech model, in a copy quantized by Pronunciada | CC BY 4.0 |
| [ONNX Runtime](https://github.com/microsoft/onnxruntime) | Runs the model, inside the scorer | MIT |
| [kaldi-native-fbank](https://github.com/csukuangfj/kaldi-native-fbank) | Audio features, inside the scorer | Apache-2.0 |
| [KISS FFT](https://github.com/mborgerding/kissfft) | Part of kaldi-native-fbank | BSD-3-Clause |

**📚 Dictionaries and phrases**

| Source | What Fono uses it for | License |
| --- | --- | --- |
| [CMUdict](https://github.com/cmusphinx/cmudict) (Carnegie Mellon University) | English pronunciations | BSD-2-Clause style |
| [ipa-dict](https://github.com/open-dict-data/ipa-dict) | German and French pronunciations, Spanish word list | MIT |
| [WikiPron](https://github.com/CUNY-CL/wikipron), from [Wiktionary](https://en.wiktionary.org) contributors | Italian, Portuguese and Russian pronunciations | CC BY-SA 4.0 |
| [silero-stress](https://github.com/snakers4/silero-stress) | Corrections of Russian stress | MIT (the corrected data: CC BY-SA 4.0) |
| FLEURS, Common Voice | Inputs of Pronunciada's extra Russian stress data | CC BY 4.0, CC0 |
| [Tatoeba](https://tatoeba.org) contributors | Sentences in the phrase lists | CC BY 2.0 FR |
| [Wikivoyage](https://www.wikivoyage.org) contributors | Phrasebook sentences in the phrase lists | CC BY-SA 4.0 |

The phrases were selected and translated into Vietnamese by AI. The origin of each sentence is in [`practice/lists/`](practice/lists/). The Wikivoyage phrases and their translations stay under CC BY-SA 4.0.

**🎨 Interface**

| Project | What Fono uses it for | License |
| --- | --- | --- |
| [Noto Sans](https://github.com/notofonts/latin-greek-cyrillic) | IPA letters | SIL OFL 1.1 |
| [country-flag-emoji-polyfill](https://github.com/talkjs/country-flag-emoji-polyfill) | Flags on systems that cannot draw them | MIT |
| [Twemoji](https://github.com/twitter/twemoji) | The flag artwork in that polyfill | CC BY 4.0 |

---

<div align="center">

*Made for people who learn languages by ear — and by eye.* 🎧

</div>
