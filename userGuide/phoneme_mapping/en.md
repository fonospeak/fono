# Tiếng Anh {#en}

Vietify lấy phiên âm IPA của tiếng Anh từ eSpeak NG (mặc định là giọng Mỹ `en-us`, có thêm giọng Anh `en-gb`) rồi viết lại bằng chữ quốc ngữ. Có hai chế độ: **Sát âm** (giữ lại nhiều âm gốc hơn, kể cả chữ tiếng Việt không có) và **Thuần Việt** (đổi hết sang âm Việt, thêm `ơ` khi cần). Xem thêm [Cách Vietify hoạt động](chung.html).

Vietify viết HOA tiếng được nhấn (*banana* là `ba-NA-nơ`, xem [EN-122](#en-122)), dòng IPA có hiện dấu nhấn `ˈ`. Vietify không ghi độ dài của nguyên âm. Nếu câu tiếng Anh có chen từ tiếng Pháp, bạn đặt từ đó trong `<fr>…</fr>` để Vietify đọc theo kiểu Pháp.

## Bảng tra nhanh {#en-table}

Cách viết thường gặp của từng âm (có thể khác đi tuỳ vị trí, xem từng mục bên dưới).

<!-- table -->

## EN-001 · Phụ âm đầu tiếng Việt có sẵn {#en-001}

**Tóm tắt:** Âm p b t d k f v s h m n l tiếng Việt đều có: viết `p b t đ c/k/qu ph v x h m n l`. `tʃ` đọc như `ch` trong *chả*.

Có ba chữ khác với tiếng Anh: `d` viết `đ`, `f` viết `ph`, `s` viết `x`. `b` và `đ` tiếng Việt đọc hơi khác `b` `d` tiếng Anh, nhưng tai nghe gần như nhau, nên Vietify coi là một.

## EN-002 · Âm w và j {#en-002}

**Tóm tắt:** `w` giống `o/u` trong *hoa*, *thuý*: `wa` viết `oa`, `wi` viết `uy`. `j` trước nguyên âm đọc như `i` (nếu là âm đầu thì viết là `y`).

## EN-003 · Nguyên âm tiếng Việt có sẵn {#en-003}

**Tóm tắt:** i u ɛ ɔ a ə ɪ ʊ viết `i u e o a ơ i u`. Hai chế độ viết giống nhau.

`ɪ` và `ʊ` là `i` và `u` đọc lỏng miệng hơn; `ə` ngắn hơn `ơ` nhưng `ơ` là gần nhất. Trước `k` và `ŋ`, `ɛ` viết `ach`, `anh` (như trong *bánh*).

## EN-004 · Nguyên âm đôi tiếng Việt có sẵn {#en-004}

**Tóm tắt:** `aɪ` viết `ai`, `ɔɪ` viết `oi`, `aʊ` viết `ao`, đọc như `ai`, `oi`, `ao` tiếng Việt.

## EN-005 · Âm cuối tiếng Việt có sẵn {#en-005}

**Tóm tắt:** p t k m n ŋ tʃ ở cuối tiếng viết `p t c m n ng ch`; sau `i`, `ê` thì `ng` thành `nh`, `c` thành `ch`.

## EN-101 · Âm th: θ ð {#en-101}

**Tóm tắt:** θ (*think*) nghe gần `th`, `t` hoặc `x`; ð (*this*) gần `đ`, `d` hoặc `z`. Sát âm giữ `θ ð`, Thuần Việt viết `th`, `đ`.

**Cách đọc:** thè đầu lưỡi ra giữa hai hàm răng rồi thổi hơi qua. ð cũng vậy nhưng cổ rung (đặt tay lên cổ sẽ thấy). `th` tiếng Việt chỉ bật hơi ra chứ không thổi hơi qua kẽ răng, nên chỉ gần đúng.

**Người Việt hay đọc sai:** {âm} {pair: θ>tʰ,s; ð>z,j,ɗ} θ thành `th` hoặc `x` (*think* thành "thinh", "xinh"), ð thành `d` hoặc `đ` (*this* thành "dít"). **Sửa:** soi gương, phải thấy đầu lưỡi thò ra giữa hai hàm răng.

## EN-102 · Âm sh, zh và j: ʃ ʒ dʒ {#en-102}

**Tóm tắt:** ʃ (*ship*) giống `s` trong giọng miền Nam; ʒ (*vision*) và dʒ (*judge*) gần `gi`, `z` hoặc `ch`. ʃ viết `sh`; ʒ, dʒ Sát âm giữ ký hiệu gốc, Thuần Việt viết `gi` (cuối từ thì viết `ch`).

**Cách đọc:** ʃ: chu môi ra, lưỡi lùi vào trong một chút rồi thổi hơi, như khi bạn "suỵt" bảo người khác im lặng. ʒ cũng vậy nhưng cổ rung. dʒ: đầu lưỡi chạm chân răng trên rồi bật ra thành ʒ, cổ rung.

**Người Việt hay đọc sai:** {âm} {pair: ʃ>s; dʒ>z,j} ʃ thành `x` (*she* nghe như *see*); dʒ thành `gi` hoặc `z` kiểu miền Bắc (*job* thành "zóp"). **Sửa:** nhớ chu môi khi đọc ʃ; với dʒ, chạm lưỡi rồi mới bật ra.

## EN-103 · Âm r tiếng Anh {#en-103}

**Tóm tắt:** ɹ đầu tiếng viết `r` ở cả hai chế độ. Người miền Nam đọc `r` gần với ɹ, người miền Bắc lại đọc thành `z`.

**Cách đọc:** cong đầu lưỡi lên về phía sau, không chạm vào đâu, môi hơi tròn. Đừng rung lưỡi (r rung là của tiếng Tây Ban Nha, tiếng Nga).

**Người Việt hay đọc sai:** {âm} {pair: ɹ>z} đọc `r` như `z` (*right* thành "zai") . **Sửa:** cong lưỡi lại, không để lưỡi chạm răng hay vòm miệng.

## EN-104 · Âm ʌ (như trong *cut*) {#en-104}

**Tóm tắt:** ʌ (*cut*, *up*) nghe giữa `â` và `ơ`: viết `â`; riêng tiếng chỉ có mình nguyên âm này (*uh*) thì viết `ơ`.

**Người Việt hay đọc sai:** {âm} {pair: ʌ>u} đọc chữ `u` trong *cut*, *but* theo mặt chữ thành `u` (*but* thành "bút"). **Sửa:** ʌ là âm giữa `â` và `ơ`, miệng mở vừa: *but* gần "bất", *cut* gần "cất".

## EN-105 · Nguyên âm đôi tiếng Việt không có {#en-105}

**Tóm tắt:** `eɪ` viết `ây`, `oʊ`/`əʊ` viết `âu`, `ɪə` viết `ia` (`iê` khi có âm cuối). `eə` (giọng Anh) tách thành hai tiếng `ê-ơ`.

**Người Việt hay đọc sai:** {âm} đọc thành một nguyên âm, thay vì rõ nguyên âm đôi: *cake* thành "kếch", *go* thành "gô". **Sửa:** cuối âm phải lướt sang `i` (với eɪ) hoặc tròn môi sang `u` (với oʊ).

## EN-106 · Nguyên âm mở miệng rộng: æ ɑ ɐ ɒ {#en-106}

**Tóm tắt:** æ (*cat*) nằm giữa `a` và `e`: Sát âm viết `ae`, Thuần Việt viết `a`. ɑ, ɐ viết `a`; ɒ (giọng Anh) viết `o`.

**Cách đọc:** æ: há miệng rộng như đọc `a` nhưng kéo môi sang hai bên như đọc `e`.

**Người Việt hay đọc sai:** {âm} {pair: æ>a,e} æ thành `a` hoặc `e`, nên *bad* và *bed* nghe giống nhau. **Sửa:** hạ hàm xuống thấp hơn khi đọc `e`.

## EN-110 · Âm cuối tiếng Việt không có {#en-110}

**Tóm tắt:** tiếng Việt chỉ kết thúc bằng `p t c ch m n ng nh`. Sát âm giữ nguyên phụ âm cuối; Thuần Việt đổi: `b d ɡ` thành `p t c`, `f v` thành `p`, `s z` thành `t`, `dʒ` thành `ch`.

**Người Việt hay đọc sai:** {âm} bỏ luôn âm cuối, nhất là `s` (*cats* thành "cát"), hoặc nuốt âm cuối như trong tiếng Việt. **Sửa:** đọc rõ âm cuối, nhẹ thôi nhưng phải nghe thấy, nhất là `s` của số nhiều.

## EN-111 · Chữ r sau nguyên âm {#en-111}

**Tóm tắt:** r sau nguyên âm (*car*) chỉ làm nguyên âm đọc hơi cong lưỡi. Sát âm giữ `r` ở cuối tiếng; Thuần Việt không viết (*car* thành `ca`).

Tiếng Việt cũng từng vay từ tiếng Pháp như vậy (*ga* từ *gare*). Giọng Anh không đọc chữ r này.

**Người Việt hay đọc sai:** {chữ} đọc rõ chữ r sau nguyên âm thành một tiếng "rơ" (*car* thành "ca-rơ"). **Sửa:** giọng Mỹ chỉ cong lưỡi lên ở cuối nguyên âm, không thêm tiếng; giọng Anh bỏ hẳn: *car* gần "ca".

## EN-112 · Nhiều phụ âm đi liền nhau {#en-112}

**Tóm tắt:** tiếng Việt chỉ có một phụ âm đầu và một phụ âm cuối. Phụ âm thừa thành tiếng riêng: Sát âm để đứng một mình, Thuần Việt thêm `ơ`. Riêng `tɹ` viết `tr`.

**Người Việt hay đọc sai:** {âm} chen `ơ` vào giữa các phụ âm: *street* thành "xơ-tơ-rít". **Sửa:** đọc liền các phụ âm trong một hơi. Chữ `ơ` của Thuần Việt chỉ để dễ đọc, bạn đọc thật nhẹ và nhanh nhé.

## EN-113 · Âm ɾ và phụ âm đứng thành tiếng {#en-113}

**Tóm tắt:** ɾ (`t`, `d` giữa hai nguyên âm kiểu Mỹ, như *water*) viết là `đ`. `l n m` tự đứng thành tiếng thì viết thêm `ơ` + phụ âm.

**Người Việt hay đọc sai:** {âm} {pair: ɾ>t} đọc `t` giữa hai nguyên âm kiểu Mỹ thành `t` bật rõ (*water* thành "uô-tơ"). **Sửa:** giọng Mỹ chạm đầu lưỡi thật nhanh lên lợi, nghe gần `đ`: *water* gần "uo-đơ".

## EN-114 · Bật hơi, trọng âm, độ dài {#en-114}

**Tóm tắt:** `t` bật hơi ở đầu tiếng được nhấn và phiên âm là `th` (*tin* thành `thin`, còn *stop* vẫn là `t`). Tiếng được nhấn viết HOA (EN-122); độ dài nguyên âm không được ghi.

Tiếng Việt có đúng âm [tʰ] này, nên `th` là chữ đúng nhất.

**Người Việt hay đọc sai:** {âm} {pair: pʰ>p; tʰ>t; kʰ>k} đọc `p t k` đầu tiếng được nhấn không bật hơi, nên *pin* nghe như *bin*. **Sửa:** đặt tay trước miệng, đọc *pin*, *tin*, *kin* phải thấy hơi phả ra; `t` bật hơi chính là `th` tiếng Việt.

## EN-115 · Vần có `i/u` cuối không đi với phụ âm cuối {#en-115}

**Tóm tắt:** vần đã kết thúc bằng `i` hay `u` (như *ai*, *ao*) thì không thêm phụ âm cuối được. Phụ âm cuối tách thành tiếng riêng.

**Người Việt hay đọc sai:** {âm} nuốt phụ âm cuối sau vần `ai`, `ao` (*time* thành "thai", *house* thành "hao"). **Sửa:** vẫn đóng phụ âm cuối sau nguyên âm đôi: *time* phải ngậm môi ở `m`, *house* phải có tiếng `x` nhẹ.

## EN-116 · Chữ l ở cuối {#en-116}

**Tóm tắt:** tiếng Việt không có `l` cuối. Gần nhất là `n` cuối (nhiều người nghe như vậy), hoặc kéo thành `u/o`. Sát âm giữ `l`, Thuần Việt viết thêm `lơ`.

**Cách đọc:** đầu lưỡi chạm chân răng trên, hơi thoát ra hai bên lưỡi. l cuối từ (như *bell*) đọc trầm, nghe như có chút `ư` lẫn vào.

**Người Việt hay đọc sai:** {âm} {pair: l>n} l cuối thành `n` (*bell* thành "ben") hoặc bị bỏ luôn (*call* thành "co"). **Sửa:** cuối từ, đưa đầu lưỡi lên chạm chân răng trên và giữ ở đó.

## EN-117 · Nguyên âm đôi trước âm ơ {#en-117}

**Tóm tắt:** nguyên âm đôi đứng ngay trước một nguyên âm khác vẫn giữ nguyên phần cuối (*fire* thành `phai-ơ`), không bị cắt đôi.

**Người Việt hay đọc sai:** {âm} bỏ mất phần cuối của nguyên âm đôi (*fire* thành "pha", *our* thành "a"). **Sửa:** đọc đủ nguyên âm đôi rồi lướt sang `ơ`: *fire* gần "phai-ơ", *our* gần "ao-ơ".

## EN-118 · Từ tiếng Pháp trong câu tiếng Anh {#en-118}

**Tóm tắt:** đặt từ tiếng Pháp trong `<fr>…</fr>` để Vietify viết theo quy tắc tiếng Pháp (kể cả nối âm).

**Người Việt hay đọc sai:** {chữ} đọc từ tiếng Pháp trong câu tiếng Anh theo kiểu Anh (*déjà vu* thành "đê-gia vu"). **Sửa:** từ mượn tiếng Pháp vẫn đọc gần kiểu Pháp; viết trong `<fr>…</fr>` để Vietify đọc theo tiếng Pháp.

## EN-121 · Phụ âm + w/j trước nguyên âm {#en-121}

**Tóm tắt:** phụ âm + `j`/`w` + nguyên âm, nếu đứng ngay trước một nguyên âm khác, vẫn đi chung một tiếng (*continuation* thành `cân-thi-niu-ây-shân`); phụ âm không bị tách ra.

**Người Việt hay đọc sai:** {âm} tách phụ âm khỏi `y`/`w` thành hai tiếng (*continuation* thành "con-ti-nu-ây-sân"). **Sửa:** đọc phụ âm dính liền với `y`/`w` trong một nhịp: *-nuation* gần "niu-ây-shân".

## EN-122 · Trọng âm: tiếng viết HOA {#en-122}

**Tóm tắt:** tiếng được nhấn viết HOA (*banana* là `ba-NA-nơ`); dòng IPA đánh dấu `ˈ` ngay trước nguyên âm của tiếng đó. Từ chỉ có một nguyên âm thì không viết hoa.

**Cách đọc:** tiếng Anh dồn sức vào tiếng được nhấn: đọc tiếng đó to hơn, dài hơn, giọng hơi cao lên rồi hạ xuống. Các tiếng không nhấn đọc nhanh và nhẹ, nguyên âm co lại thành `ơ` thật ngắn (chữ `ơ` cuối trong `ba-NA-nơ`). Vì vậy câu tiếng Anh có nhịp mạnh, nhẹ xen nhau, không đều như tiếng Việt. Đổi chỗ nhấn có thể đổi nghĩa: *REcord* (danh từ, bản ghi) và *reCORD* (động từ, ghi lại). Từ dài có thể có thêm một chỗ nhấn phụ (*photograph*); Vietify chỉ viết hoa chỗ nhấn chính: `PHÂU-đơc-rap`. Các từ nhỏ như *the*, *to*, *a* thường không được nhấn.

**Người Việt hay đọc sai:** {âm} đọc tiếng viết HOA bằng dấu sắc, hoặc đọc mọi tiếng to rõ như nhau (*banana* thành "ba-na-na"). **Sửa:** tiếng HOA không phải dấu thanh, chỉ đọc to và dài hơn; các tiếng còn lại đọc lướt, `ơ` thật ngắn.
