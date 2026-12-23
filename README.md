<div align="center">

# 🇻🇳🎙️ Fono

**Trợ lý luyện phát âm cho người Việt: nhìn âm, đọc thử, biết ngay chỗ cần sửa.**

<h1>🇬🇧 🇺🇸 🇫🇷 🇩🇪 🇪🇸 🇲🇽 🇷🇺 🇮🇹 🇵🇹 🇧🇷 🇮🇳 🇨🇳 🇯🇵 🇰🇷</h1>

[![Dùng thử trên web](https://img.shields.io/badge/▶%20Dùng%20thử%20trên%20web-b8332a?style=for-the-badge)](https://fonospeak.github.io/fono/)
[![Chạy ngay trên trình duyệt](https://img.shields.io/badge/chạy-trên%20trình%20duyệt-2d8a4e?style=flat-square)](https://fonospeak.github.io/fono/)
[![Chấm điểm trên thiết bị](https://img.shields.io/badge/chấm%20điểm-trên%20thiết%20bị-7c3aed?style=flat-square)](#-quyền-riêng-tư)
[![Giấy phép](https://img.shields.io/badge/giấy%20phép-GPL--3.0--or--later-blue?style=flat-square)](LICENSE)

**Tiếng Việt** · [English](README.en.md)

</div>

---

**Fono** có ba tab phối hợp với nhau:

| Tab | Chức năng |
| --- | --- |
| 🃏 **Luyện câu** *(thử nghiệm)* | Fono hiện từng câu trong một bộ câu có sẵn hoặc của bạn. Bạn đọc, Fono chấm từng từ và từng âm, rồi chỉ ra một âm cần sửa trước tiên. |
| 🎯 **Luyện âm** *(thử nghiệm)* | Các bài học theo từng âm người Việt hay đọc sai, chấm điểm theo cùng một cách. |
| 🗺️ **Tra âm** | Viết lại văn bản ngoại ngữ theo cách đọc kiểu tiếng Việt và giải thích từng âm ngoại ngữ tương ứng với âm nào trong tiếng Việt. |

> Trước đây Fono có tên là **Vietify-web**. [Vietify](https://github.com/fonospeak/vietify) vẫn là tên của bộ xử lý Python đứng sau tab Tra âm, nên bạn sẽ gặp tên này trong mã nguồn.

---

## 🌐 Ứng dụng web: không cần cài đặt

> **👉 [Mở ứng dụng web](https://fonospeak.github.io/fono/)**
>
> Dùng được trên cả điện thoại và máy tính, có thể thêm vào màn hình chính. Giao diện hỗ trợ 🇻🇳 **Tiếng Việt** và **English**.
>
> Người nói tiếng Anh có thể chọn "English (US)" khi trang hỏi tiếng mẹ đẻ (hoặc đổi ở cuối trang) để xem cách đọc bằng chữ tiếng Anh, ví dụ *gracias* → `GRAH-syahss`. Có đủ các ngôn ngữ trong bảng dưới, kèm hướng dẫn, bài luyện âm và nghĩa tiếng Anh của các danh sách câu.

| Ngôn ngữ | 🗺️ Tra âm | 🎙️ Chấm điểm |
| --- | :---: | :---: |
| 🇬🇧🇺🇸 Tiếng Anh (Anh/Mỹ) | ✅ | ✅ chấm theo giọng Mỹ |
| 🇫🇷 Tiếng Pháp | ✅ | ✅ |
| 🇩🇪 Tiếng Đức | ✅ | ✅ |
| 🇪🇸🇲🇽 Tiếng Tây Ban Nha (Tây Ban Nha/Mỹ Latin) | ✅ | ✅ chấm theo giọng Mỹ Latin |
| 🇷🇺 Tiếng Nga | ✅ | ✅ |
| 🇮🇹 Tiếng Ý | ✅ | ✅ |
| 🇧🇷 Tiếng Bồ Đào Nha (Brazil) | ✅ | ✅ |
| 🇵🇹 Tiếng Bồ Đào Nha (Bồ Đào Nha) | ✅ | – |
| 🇮🇳 Tiếng Hindi (Devanagari) | ✅ | – |
| 🇨🇳 Tiếng Trung phổ thông (chữ Hán hoặc bính âm) | ✅ | ✅ chỉ chữ Hán |
| 🇯🇵 Tiếng Nhật (kanji, kana hoặc Hepburn) | ✅ | ✅ chỉ bài học và bộ câu có sẵn |
| 🇰🇷 Tiếng Hàn (Hangul) | ✅ | ✅ |
| 💯 IPA thô | ✅ | – |

Thấy cách đọc nào sai? [Mở một issue](https://github.com/fonospeak/fono/issues/new) (nút "Báo cách đọc sai" trong ứng dụng sẽ điền sẵn giúp bạn).

---

## 💡 Vì sao có dự án này

Ai học ngoại ngữ cũng tự quy chiếu âm mới về những âm mình đã biết. Fono hệ thống hóa việc đó cho người Việt: hiển thị một từ *nghe như thế nào*, viết theo cách người Việt sẽ đọc, và đánh dấu những chỗ tiếng Việt không có âm tương đương:

```text
Bonjour tout le monde   ──▶   bông-ʒuʁ tul-môngd
```

Sau đó bạn đọc thử, và bộ chấm điểm sẽ chỉ ra âm nào cần luyện. Mục tiêu là để người nghe hiểu được, không phải phát âm "hoàn hảo".

---

## 🚀 Cách sử dụng

### 🎙️ Luyện câu và Luyện âm

Chọn ngôn ngữ bằng lá cờ ở đầu trang, rồi chọn cách luyện:

| Cách luyện | Bạn làm gì |
| --- | --- |
| 🎯 **Bài học** (tab Luyện âm) | Mỗi bài tương ứng với một âm người Việt hay đọc sai, một số bài có phần luyện cặp từ dễ nhầm. |
| 🃏 **Bộ câu** (tab Luyện câu) | Khoảng 13.400 câu kèm nghĩa tiếng Việt trên mười ngôn ngữ. Bấm một nút là bắt đầu, đọc từng câu cho đến khi đạt hoặc bỏ qua. Mở **Tùy chỉnh** để lọc theo trình độ và chọn 5, 10, 20 hoặc tất cả. |
| ➕ **Tự thêm bộ câu** (tab Luyện câu) | Dán câu hoặc mở file văn bản xuất từ Anki. Có thể sao lưu thành file và khôi phục trên thiết bị khác. |
| ✍️ **Văn bản của bạn** | Nhập đoạn văn trong tab Tra âm và nhấn 🎙 để luyện từng câu một. |
| 📅 **Ôn mỗi ngày** (tab Luyện âm) | Âm bạn hay sai sẽ sớm quay lại, âm bạn đọc tốt sẽ giãn dần thời gian ôn. |

Sau mỗi lần đọc, bạn nhận được:

- **điểm trên 100 cho từng từ**; nhấn vào từ để xem từng âm, cùng thanh điệu, trọng âm và âm dài/ngắn nếu ngôn ngữ đó có;
- **một âm cần sửa trước tiên**, kèm thẻ giải thích từ phần hướng dẫn;
- bản ghi giọng bạn và giọng mẫu để nghe so sánh. **Nghe rồi nói theo** còn vẽ cả nhịp điệu của hai bản đọc.

Bạn có thể chọn mức độ chấm: *Dễ*, *Vừa* hoặc *Khó* (dễ hiểu, cẩn thận, gần như người bản ngữ).

> 📦 Lần luyện đầu tiên sẽ hỏi trước khi tải bộ chấm điểm và mô hình giọng nói (khoảng 60 đến 70 MB, tùy ngôn ngữ). Trình duyệt lưu lại nên chỉ phải tải một lần. Nếu luyện văn bản tự nhập, có thể cần thêm từ điển cho ngôn ngữ đó (tối đa khoảng 5,5 MB đối với tiếng Đức).

### 🗺️ Tra âm

#### 1. Nhập văn bản

Gõ hoặc dán văn bản, hoặc kéo thả / chọn một file `.txt` mã hóa UTF-8. Có ba ngôn ngữ có cách nhập riêng:

- 🇨🇳 **Tiếng Trung phổ thông**: chữ Hán (`你好`, được chuyển sang bính âm trước, có nút sửa cách đọc) hoặc bính âm (`ni3 hao3`).
- 🇯🇵 **Tiếng Nhật**: kanji và kana (`日本語を勉強しています`, được chuyển sang romaji Hepburn trước) hoặc romaji Hepburn (`konnichiwa`). Kanji cần từ điển tiếng Nhật khoảng 18 MB, tải một lần sau khi bạn đồng ý; kana thì không cần.
- 🇰🇷 **Tiếng Hàn**: Hangul (`한국말`).

#### 2. Chọn ngôn ngữ và các dòng hiển thị

| Dòng | Nội dung |
| --- | --- |
| 💯 **IPA** | Phiên âm IPA. |
| 🤓 **Sát âm** | Giữ lại nhiều âm gốc hơn, dùng cả các ký tự tiếng Việt không có. |
| 🤪 **Thuần Việt** | Việt hóa mạnh hơn: thay thế các âm tiếng Việt không có, chèn nguyên âm khi cần. |
| 🌏 **Dịch nghĩa** | Bản dịch nghĩa, mặc định tắt. |

Chọn ngôn ngữ bằng lá cờ ở đầu trang. Mở **Tùy chỉnh** để ẩn hoặc đổi thứ tự từng dòng. Một số ngôn ngữ còn có **tùy chọn** riêng trong mục này: nối âm và âm `r` trong tiếng Pháp, từ tiếng Anh xen trong câu tiếng Pháp, biến điệu thanh tiếng Trung, trường âm và cách viết tiếng Nhật, quy tắc biến âm qua dấu cách trong tiếng Hàn. Đây chính là các tham số `-o name=value` của Vietify CLI.

Với tiếng Anh, Đức, Tây Ban Nha, Nga, Ý và Bồ Đào Nha, **âm tiết mang trọng âm được IN HOA** (*computer* → `câm-PIU-đơ`, *término* → `TÊR-mi-nô`), và dòng IPA cũng hiển thị dấu trọng âm.

Khi mở một **file**, nội dung được chuyển đổi từng dòng (gồm IPA, thuần Việt và sát âm cho mỗi dòng) và có thể tải về dưới dạng `.txt`.

#### 3. Chuyển đổi, nghe, so sánh

- **Chuyển đổi** (hoặc <kbd>Ctrl</kbd>+<kbd>Enter</kbd>) hiển thị kết quả. 🔊 **Đọc** phát âm thanh của văn bản gốc. Tiếng Trung và tiếng Nhật cần chữ gốc để đọc: không có giọng đọc cho bính âm hoặc romaji.
- **Từng câu** hiển thị mỗi câu thành một khối riêng:

```text
 GỐC        Bonjour tout le monde.
 IPA        bɔ̃ʒuʁ tulmɔ̃d.
 SÁT ÂM     bông-ʒuʁ tul-môngd.
 THUẦN VIỆT bông-giuc tu-lơ-mông-đơ.
```

- **Chọn từ** ở bất kỳ dòng nào thì các từ tương ứng ở các dòng khác sẽ sáng lên, kể cả khi eSpeak gộp nhiều từ lại thành một.
- **Di chuột (hoặc chạm) vào một âm** để xem âm đó biến thành gì ở mỗi cách viết, thuộc loại *Khớp* hay *Thích nghi*, và lỗi người Việt hay mắc. Thẻ giải thích có liên kết thẳng tới mục tương ứng trong hướng dẫn.
- **Sao chép link** chia sẻ văn bản, ngôn ngữ và các tùy chọn dưới dạng đường dẫn.
- **Hướng dẫn** mở tài liệu hướng dẫn, mỗi ngôn ngữ một trang.

---

## 🔒 Quyền riêng tư

Việc chuyển âm và chấm điểm chạy hoàn toàn trên trình duyệt của bạn. **Bản ghi âm không bao giờ rời khỏi thiết bị**, còn danh sách và tiến độ học cũng chỉ lưu cục bộ. Văn bản bạn nhập chỉ được gửi ra ngoài trong ba trường hợp:

- 🔊 bạn dùng giọng đọc của trình duyệt (trình duyệt có thể gửi văn bản ra ngoài để tạo giọng đọc);
- 🌏 bạn bật dịch nghĩa (mặc định tắt): văn bản được gửi tới Google, hoặc Microsoft khi Google lỗi;
- 🐞 bạn gửi báo lỗi trên GitHub, trong đó có chứa đoạn văn bản bạn đang báo cáo.

---

## 🧭 Cách hoạt động

```text
 🗺️ Tra âm
             ┌────────────┐   ┌──────────────┐   ┌────────────────┐
 văn bản ───▶│ eSpeak NG  │──▶│ chuẩn hóa    │──▶│ tách âm + luật │──▶ sát âm / thuần Việt
             │ (WASM, IPA)│   │ ngoại lệ IPA │   │ theo âm tiết   │
             └────────────┘   └──────────────┘   └────────────────┘

 🎙️ Luyện câu, Luyện âm
             ┌────────────┐   ┌──────────────┐   ┌────────────────┐
 giọng nói ─▶│ ghi âm     │──▶│ Pronunciada  │──▶│ điểm + thẻ     │──▶ âm cần sửa
             │ (16 kHz)   │   │ (WASM, ZIPA) │   │ hướng dẫn      │
             └────────────┘   └──────────────┘   └────────────────┘
                                     ▲
 câu mẫu ───▶ âm kỳ vọng ────────────┘
```

Tiếng Trung, tiếng Nhật và tiếng Hàn không đi qua eSpeak: bính âm, Hepburn và Hangul có bộ phân tích riêng.

Toàn bộ là các file tĩnh thuần túy: không cần server, không bước build, không framework. Phần Tra âm được chuyển thể từng hàm từ phiên bản Python [Vietify](https://github.com/fonospeak/vietify), và bộ kiểm thử chạy lại **hơn 850 kết quả từ bản Python** (đủ mọi ngôn ngữ, cả hai kiểu viết và các tùy chọn) để đảm bảo đầu ra giống hệt nhau.

---

## 🗂 Cấu trúc dự án

| Đường dẫn | Mục đích |
| --- | --- |
| `public/` | Trang web có thể triển khai trực tiếp (HTML, CSS, JS, WASM). |
| `public/js/api.js` | API công khai (`convert`, `convertAll`, trace, batch), tương ứng `vietify/api.py`. |
| `public/js/core/` | Phần dùng chung giữa mọi kiểu đầu vào, tương ứng `vietify/core/`: danh sách ngôn ngữ (sinh từ Python), tùy chọn, ngữ cảnh, pipeline chuyển âm, sửa lỗi, quy tắc chính tả, lỗi, trace. |
| `public/js/engines/` | Các engine đi từ văn bản đến cách đọc: `base` (IPA, văn bản qua eSpeak), `french`, `russian`, `written` (bính âm, Hepburn, Hangul). |
| `public/js/inputs/` | `ipa/`, `pinyin/`, `hepburn/`, `hangul/`: bộ phân tích, slot và front end của từng loại đầu vào. |
| `public/js/rules/` | Bảng luật theo từng chế độ và ngôn ngữ, phần dọn dẹp IPA và các hook; `generated.js` chứa các bảng sinh từ Python. |
| `public/js/anglify/` | Cách ghi âm bằng chữ tiếng Anh cho người nói tiếng Anh (IPA → `HOR-muzz`). Chỉ có bản JavaScript; các quy tắc nằm trong `userGuide/anglify/`. |
| `public/js/espeak/` | Wrapper cho eSpeak WASM (chỉ tải dữ liệu từng ngôn ngữ khi cần) và lớp thay thế `phonemizer`. |
| `public/js/script/` | Bước tiền xử lý cho chữ viết gốc: chữ Hán → bính âm (`opencc-js` cho Phồn thể, `jieba-wasm` để tách từ, `pinyin-pro` để lấy âm đọc), kanji và kana → Hepburn (`kuromoji` chạy trong Web Worker + bảng kana riêng). Thư viện chỉ tải khi dùng lần đầu. |
| `public/js/practice/` | Tab Luyện câu và Luyện âm: ghi âm, chấm điểm, kết quả, bài học, luyện tập, ôn lại, bộ câu và sao lưu. `text/` chuyển văn bản tự nhập thành chuỗi âm kỳ vọng (chuyển thể từ các text front end Python của Pronunciada). |
| `public/js/speech/`, `public/js/translate.js` | Đọc bằng giọng trình duyệt; tính năng dịch nghĩa tùy chọn. |
| `public/js/ui/` | Giao diện: `app.js`, thẻ giải thích khi di chuột (`explain.js`, `explain-ui.js`), chế độ xem từng câu (`align`, `interleave`, `sentences`), `i18n.js`. |
| `public/practice/` | Bài học và bộ câu kèm dữ liệu đích để chấm điểm (sinh từ `practice/`), và `lex/`, các từ điển cho văn bản tự nhập. |
| `public/guide/` | Tài liệu hướng dẫn (`*.html`, `index.json`; sinh từ `userGuide/`). |
| `public/espeak/` | eSpeak NG 1.51 dạng WebAssembly cùng dữ liệu theo từng nhóm ngôn ngữ (`wasm/data-groups.json`). Mỗi lần truy cập chỉ tải engine, bảng cơ sở, tiếng Anh và ngôn ngữ đang dùng; không tải gì cho tiếng Trung, Nhật hay Hàn. |
| `public/vendor/` | Các thư viện chép từ `node_modules` qua `npm run vendor`, đặt trong thư mục kèm số phiên bản (không dùng bundler). |
| `practice/` | Nguồn các bài học (`lessons/*.json`) và bộ câu (`lists/*.tsv`). |
| `userGuide/phoneme_mapping/` | Nguồn hướng dẫn (Markdown tiếng Việt, mỗi ngôn ngữ một trang). |
| `wasm/` | Script build và mã C kết nối cho eSpeak engine. |
| `tools/` | Các công cụ sinh dữ liệu (bảng luật, tập tham chiếu, dữ liệu đích chấm điểm, hướng dẫn), vendoring, kiểm thử trình duyệt. |
| `test/` | Kiểm thử độ khớp với bản Python, chuyển âm, hướng dẫn và logic luyện nói. |

### Chạy trên máy cá nhân

Bạn cần **Node ≥ 22** và Python 3 (để chạy web server nhỏ).

```sh
git clone https://github.com/fonospeak/fono.git
cd fono
npm install
npm run vendor:assets  # tải các file lớn không lưu trong git: từ điển tiếng Nhật (18 MB), bộ chấm điểm (13 MB), từ điển cho văn bản tự nhập (10 MB)
npm run serve          # http://localhost:8080  (cần chạy qua http, không mở trực tiếp file://)
```

| Lệnh | Tác dụng |
| --- | --- |
| `npm test` | Chạy unit test và kiểm thử độ khớp với Python. |
| `npm run test:browser` | Chạy thử giao diện trên headless Chrome (đặt `CHROME_PATH` nếu không tự tìm thấy). |
| `npm run vendor` | Chép thư viện từ `node_modules` vào `public/vendor/`. |
| `npm run build:targets` | Tạo lại dữ liệu đích chấm điểm cho bài học và bộ câu (cần gói Python `pronunciada`). |
| `npm run build:guide` | `userGuide/phoneme_mapping/*.md` + các quyết định từ `../vietify` → `public/guide/`. |
| `npm run lint:guide` | Liệt kê các âm trong ví dụ quyết định và tập tham chiếu chưa có mục hướng dẫn nào bao phủ. |
| `npm run build:wasm` | Build lại eSpeak engine (emsdk, autotools, dữ liệu espeak-ng 1.51). |
| `npm run pack:assets` | Đóng gói các file release để `vendor:assets` tải về. |

Mỗi lần push lên nhánh `main`, `public/` sẽ tự động được triển khai lên GitHub Pages.

**Bộ câu đi kèm trang web.** Thêm file `practice/lists/<name>.tsv` (trang web có một bộ cho mỗi ngôn ngữ: `en.tsv`, `ja.tsv`…) với tên chỉ gồm `a-z`, `0-9` và `-`, không bắt đầu bằng `my-`, không đặt là `new`, mã hóa UTF-8, phần đầu gồm các dòng sau rồi mỗi dòng là `câu<TAB>nghĩa`:

```
#language:en-us
#title:Câu tiếng Anh hằng ngày
#source:Fono
#tags column:3
How are you today?	Hôm nay bạn thế nào?	beginner useful
```

`#language:` là ngôn ngữ hỗ trợ chấm điểm (`en-us`, `en-gb`, `fr`, `de`, `it`, `ru`, `ko`, `es-es`, `es-419`, `pt-br`, `ch`, `ja`); `#source:` không bắt buộc và sẽ hiển thị trên trang bộ câu. `#tags column:3` cũng không bắt buộc: cột thứ ba chứa các thẻ cách nhau bằng dấu cách để người học lọc trước khi luyện. Các thẻ hợp lệ nằm trong `public/js/practice/tags.js` (một cấp độ: `beginner`, `intermediate` hoặc `advanced`, và `useful` khi phù hợp); tên hiển thị là các chuỗi `tag_…` trong `public/js/ui/i18n.js`. Nếu xuất từ Anki: chọn File > Export > Notes in Plain Text (.txt), bỏ chọn "Include HTML and media references", thêm dòng `#language:` và `#title:` lên đầu rồi lưu dưới đuôi `.tsv`; hai cột văn bản đầu là câu và nghĩa (các cột sau như mã câu và tác giả Tatoeba sẽ không hiển thị). Sau đó chạy `PRONUNCIADA_PYTHON=~/.venvs/pronunciada/bin/python npm run build:targets -- --lists` và commit file `.tsv` cùng `public/practice/lists/` (dùng `-- --lists --check` để kiểm tra xem hai bên có khác nhau không). Quá trình build sẽ dừng lại và báo rõ file, dòng bị lỗi. Kho mã và trang web đều công khai: chỉ thêm nội dung bạn có quyền công bố, không chép từ giáo trình hay bộ thẻ của người khác.

**Hướng dẫn.** Mỗi trang ngôn ngữ được viết bằng tiếng Việt trong `userGuide/phoneme_mapping/<lang>.md`: mỗi bản ghi quyết định là một mục `## FR-103 · tiêu đề {#fr-103}` có một dòng `**Tóm tắt:**` (hiển thị trong thẻ giải thích khi di chuột). Phần build tự động bổ sung từ repo Python: ví dụ dưới mỗi mục (lấy từ `Examples` của bản ghi), bảng tóm tắt (lấy từ bảng luật) và các âm mà bản ghi đó giải thích (từ dòng `Covers:`, GEN-019). Sau khi sửa một quyết định: cập nhật bản ghi (và dòng `Covers:`) trong `../vietify/decision/`, sửa mục tương ứng tại đây, rồi chạy `npm run export:rules && npm run export:golden && npm run build:guide && npm test`.

---

## 🤝 Đóng góp

Rất hoan nghênh mọi đóng góp, sửa lỗi và ý tưởng mới. Hãy mở một issue hoặc pull request. Nếu muốn thay đổi quy tắc chuyển âm, cần bắt đầu từ bản Python [Vietify](https://github.com/fonospeak/vietify) vì cả hai phiên bản phải cho cùng một kết quả.

---

## 📜 Giấy phép

Fono sử dụng giấy phép **GPL-3.0-or-later** (do tích hợp eSpeak NG và chuyển thể từ Vietify, cả hai đều dùng GPL). Xem [`LICENSE`](LICENSE). Các thành phần và dữ liệu bên dưới giữ nguyên giấy phép riêng; thông báo đầy đủ nằm trong [`public/NOTICE.txt`](public/NOTICE.txt).

## 🙏 Ghi nhận

Fono được xây dựng dựa trên công sức của nhiều dự án mã nguồn mở. Xin cảm ơn!

**🗺️ Tra âm**

| Dự án | Fono dùng cho việc gì | Giấy phép |
| --- | --- | --- |
| [Vietify](https://github.com/fonospeak/vietify) | Quy tắc chuyển âm và bộ phân tích, chuyển thể sang JavaScript | GPL-3.0-or-later |
| [ipa-to-vie](https://github.com/vuadu/ipa-to-vie) của Rezza Inc. | Dự án gốc làm nền tảng cho Vietify | MIT |
| [eSpeak NG](https://github.com/espeak-ng/espeak-ng) 1.51 | Chuyển văn bản sang IPA và làm giọng đọc dự phòng | GPL-3.0-or-later |
| [Emscripten](https://github.com/emscripten-core/emscripten) | Biên dịch eSpeak NG sang WebAssembly | MIT / UIUC |

**🈶 Văn bản tiếng Trung và tiếng Nhật**

| Dự án | Fono dùng cho việc gì | Giấy phép |
| --- | --- | --- |
| [pinyin-pro](https://github.com/zh-lx/pinyin-pro) | Chuyển chữ Hán sang bính âm | MIT |
| [jieba-wasm](https://github.com/fengkx/jieba-wasm), [jieba-rs](https://github.com/messense/jieba-rs), [jieba](https://github.com/fxsjy/jieba) | Tách từ trong văn bản tiếng Trung; tần suất từ | MIT |
| [opencc-js](https://github.com/nk2028/opencc-js) | Chuyển chữ Phồn thể sang Giản thể | MIT |
| [OpenCC](https://github.com/BYVoid/OpenCC) | Bộ từ điển trong opencc-js | Apache-2.0 |
| [kuromoji.js](https://github.com/takuyaa/kuromoji.js) | Tra cách đọc kanji tiếng Nhật | Apache-2.0 |
| mecab-ipadic 2.7.0 (Nara Institute of Science and Technology) | Từ điển trong kuromoji.js | [Điều khoản NAIST](public/vendor/kuromoji@0.1.2/NOTICE.md) |

**🎙️ Chấm điểm**

| Dự án | Fono dùng cho việc gì | Giấy phép |
| --- | --- | --- |
| [Pronunciada](https://github.com/moglearn/pronunciada) | Bộ chấm điểm trên thiết bị và các text front end chuyển thể sang JavaScript | Apache-2.0 |
| [ZIPA](https://github.com/lingjzhu/zipa) (Zhu et al.) | Mô hình nhận dạng âm thanh (bản lượng tử hóa bởi Pronunciada) | CC BY 4.0 |
| [ONNX Runtime](https://github.com/microsoft/onnxruntime) | Chạy mô hình bên trong bộ chấm điểm | MIT |
| [kaldi-native-fbank](https://github.com/csukuangfj/kaldi-native-fbank) | Trích xuất đặc trưng âm thanh trong bộ chấm điểm | Apache-2.0 |
| [KISS FFT](https://github.com/mborgerding/kissfft) | Một phần của kaldi-native-fbank | BSD-3-Clause |

**📚 Từ điển và bộ câu**

| Nguồn | Fono dùng cho việc gì | Giấy phép |
| --- | --- | --- |
| [CMUdict](https://github.com/cmusphinx/cmudict) (Carnegie Mellon University) | Phát âm tiếng Anh | Kiểu BSD-2-Clause |
| [ipa-dict](https://github.com/open-dict-data/ipa-dict) | Phát âm tiếng Đức và Pháp, danh sách từ tiếng Tây Ban Nha | MIT |
| [WikiPron](https://github.com/CUNY-CL/wikipron), từ cộng đồng [Wiktionary](https://en.wiktionary.org) | Phát âm tiếng Ý, Bồ Đào Nha và Nga | CC BY-SA 4.0 |
| [silero-stress](https://github.com/snakers4/silero-stress) | Hiệu chỉnh trọng âm tiếng Nga | MIT (dữ liệu đã hiệu chỉnh: CC BY-SA 4.0) |
| FLEURS, Common Voice | Dữ liệu đầu vào cho phần trọng âm tiếng Nga bổ sung của Pronunciada | CC BY 4.0, CC0 |
| Cộng đồng [Tatoeba](https://tatoeba.org) | Các câu trong bộ câu | CC BY 2.0 FR |
| Cộng đồng [Wikivoyage](https://www.wikivoyage.org) | Các câu sổ tay du lịch trong bộ câu | CC BY-SA 4.0 |

Các câu trong bộ câu được AI chọn lọc và dịch sang tiếng Việt. Nguồn gốc từng câu nằm trong [`practice/lists/`](practice/lists/). Các câu từ Wikivoyage và bản dịch của chúng tiếp tục thuộc giấy phép CC BY-SA 4.0.

**🎨 Giao diện**

| Dự án | Fono dùng cho việc gì | Giấy phép |
| --- | --- | --- |
| [Noto Sans](https://github.com/notofonts/latin-greek-cyrillic) | Ký tự IPA | SIL OFL 1.1 |
| [country-flag-emoji-polyfill](https://github.com/talkjs/country-flag-emoji-polyfill) | Hiển thị cờ trên hệ thống không hỗ trợ | MIT |
| [Twemoji](https://github.com/twitter/twemoji) | Hình ảnh cờ trong polyfill trên | CC BY 4.0 |

---

<div align="center">

*Làm ra cho những người học ngoại ngữ bằng cả tai — và mắt.* 🎧

</div>
