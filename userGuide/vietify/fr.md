# Tiếng Pháp {#fr}

Vietify lấy phiên âm IPA của tiếng Pháp từ eSpeak NG rồi viết lại bằng chữ quốc ngữ. Có hai chế độ: **Sát âm** (giữ lại nhiều âm gốc hơn, kể cả những âm tiếng Việt không có) và **Thuần Việt** (đổi hết sang âm Việt gần nhất, thêm `ơ` khi cần). Xem thêm [Cách Vietify hoạt động](chung.html).

Trọng âm tiếng Pháp rơi vào tiếng cuối của cả cụm từ, không phải của từng từ, nên Vietify không viết hoa tiếng nào (xem [FR-114](#fr-114)).

Các âm chia làm hai nhóm: **Khớp** (tiếng Việt sở hữu sẵn âm này, hai chế độ viết giống nhau) và **Thích nghi** (tiếng Việt không có, phải ước chừng, nên hai chế độ có thể viết khác nhau).

Tuỳ chọn: `fr.liaison` = `move` (mặc định) hoặc `arrow`; `fr.r` = `devoiced` (mặc định) hoặc `plain`; `fr.english` = `convert` (mặc định) hoặc `keep`.

## Bảng tra nhanh {#fr-table}

Cách viết thường gặp của từng âm (có thể khác đi tuỳ vị trí, xem từng mục bên dưới).

<!-- table -->

## FR-001 · Phụ âm đầu tiếng Việt có sẵn {#fr-001}

**Tóm tắt:** Âm p b t d k g f v s m n l ɲ tiếng Việt đều có: viết là `p b t đ c/k/qu g ph v x m n l nh`. Có bốn chữ khác: `d` viết là `đ`, `f` là `ph`, `s` là `x`, `ɲ` là `nh`.

`b` và `đ` tiếng Việt đọc hơi khác `b` `d` tiếng Pháp, nhưng tai nghe gần như nhau, nên Vietify coi là một. `p t k` tiếng Pháp không bật hơi, giống hệt tiếng Việt.

## FR-002 · Âm w và j {#fr-002}

**Tóm tắt:** `w` giống `o/u` trong *hoa*, *thuý*: `wa` viết là `oa`, `wi` viết là `uy`, sau `k` thì thành `qu`. `j` trước nguyên âm đọc như `i` (nếu là âm đầu thì viết là `y`).

## FR-003 · Nguyên âm tiếng Việt có sẵn {#fr-003}

**Tóm tắt:** i u e ɛ o ɔ a ə viết là `i u ê e ô o a ơ`. Hai chế độ viết giống nhau.

`ə` ngắn và nhẹ hơn `ơ`, nhưng `ơ` là gần nhất.

## FR-004 · Âm cuối tiếng Việt có sẵn {#fr-004}

**Tóm tắt:** p t k m n ŋ ở cuối tiếng viết là `p t c m n ng`, giống tiếng Việt (sau `i`, `ê` thì thành `nh`, `ch`).

## FR-101 · Nguyên âm mũi {#fr-101}

**Tóm tắt:** hơi đi ra cả đằng mũi, cuối âm không có `n` hay `ng` rõ ràng. ɛ̃ nghe gần `anh` hoặc `ăng`, ɑ̃ gần `ăng` hoặc `ong`, ɔ̃ gần `ông`. Vietify phiên âm là `ăng`, `oong`, `ông`.

**Cách đọc:** đọc nguyên âm như bình thường nhưng cho hơi thoát ra mũi, lưỡi không chạm lên vòm miệng (chạm vào là thành `n`, `ng`). Người Việt quen nghe ɛ̃ thành `anh` hoặc `ăng` (*phanh* từ *frein*, *xăng* từ *essence*).

**Người Việt hay đọc sai:** {âm} thêm hẳn `n` hoặc `ng` vào cuối (*bon* thành "bông"). **Sửa:** giữ lưỡi nằm yên, chỉ để hơi ra mũi; bịt mũi lại thì âm phải đổi hẳn.

Vietify lựa chọn: `ɛ̃`, `œ̃` viết là `ăng`; `ɑ̃` là `oong`; `ɔ̃` là `ông`. Sau âm `j` thì tách thành hai tiếng: `i-ăng`.

## FR-102 · Nguyên âm mũi + phụ âm {#fr-102}

**Tóm tắt:** Thuần Việt: phụ âm cuối `n m ng` bị bỏ; phụ âm khác thành tiếng riêng có thêm `ơ`. Sát âm: giữ phụ âm ở cuối.

**Người Việt hay đọc sai:** {âm} đọc nguyên âm mũi thành vần có `n`/`ng` rõ (*monde* thành "mông-đơ" với `ng` đóng hẳn). **Sửa:** để hơi ra mũi, đừng đóng lưỡi hay khép môi ở cuối nguyên âm; phụ âm sau thì bật nhẹ ra.

## FR-103 · Âm r tiếng Pháp (ʁ) {#fr-103}

**Tóm tắt:** r tiếng Pháp phát ra ở cuống lưỡi, không cong đầu lưỡi, nghe gần `kh`, `g` nhẹ hoặc `h` khàn. Sát âm giữ `ʁ`, Thuần Việt viết là `g`/`c`/`gơ`; cạnh âm không rung cổ thì luôn viết là `kh`.

**Cách đọc:** nâng cuống lưỡi lên gần lưỡi gà rồi đẩy hơi qua, như đang súc miệng; có thể rung nhẹ trong họng. Đầu lưỡi nằm yên sau răng dưới. Âm này không giống `r` tiếng Việt (dùng đầu lưỡi).

**Người Việt hay đọc sai:** {âm} đọc thành `r` tiếng Việt hoặc `z` kiểu miền Bắc (*Paris* thành "pa-zi"). **Sửa:** ép đầu lưỡi xuống chân răng dưới, để âm phát ra ở cổ họng.

Vietify viết:

- cạnh `p t k f s ʃ` (*trop*): r gần như thành tiếng thở, nên viết là `kh` ở cả hai chế độ (`fr.r=plain` tắt quy tắc này);
- trước nguyên âm (*rue*): Sát âm `ʁ`, Thuần Việt `g`;
- cuối tiếng (*père*): Sát âm `ʁ`, Thuần Việt `c` (`ch` sau `e`/`i`);
- sau `b d g v z ʒ`: thành tiếng riêng (Sát âm để `ʁ` đứng một mình, Thuần Việt viết là `gơ`).

## FR-104 · Nguyên âm tròn môi y ø œ và âm ɥ {#fr-104}

**Tóm tắt:** y là `i` đọc với môi tròn như `u`; ø là `ê` tròn môi; œ là `e` tròn môi. Nghe gần `uy` hoặc `ơ`. Sát âm giữ `ü ø œ`, Thuần Việt viết là `uy ơ ơ`.

**Cách đọc:** đặt lưỡi như khi đọc `i` (hoặc `ê`, `e`), giữ nguyên lưỡi rồi chu tròn môi như khi đọc `u`.

**Người Việt hay đọc sai:** {âm} y thành `u` hoặc `uy`, nên *tu* nghe như *tout*. ø, œ thành `ơ` hoặc `âu`. **Sửa:** cứ đọc `i` rồi tròn môi lại, đừng để lưỡi lùi về sau.

Âm `ɥ` (*huit*, *nuit*): Sát âm viết là `ü` + nguyên âm, Thuần Việt `uy` + nguyên âm. `yi` viết là `uy` ở cả hai chế độ.

## FR-105 · Âm ʃ và ʒ {#fr-105}

**Tóm tắt:** ʃ như *sh* trong *show*, giống `s` trong giọng miền Nam: viết là `sh`. ʒ như `gi` miền Nam hoặc *s* trong *vision*: Sát âm giữ `ʒ`, Thuần Việt viết là `gi`.

**Người Việt hay đọc sai:** {âm} ʃ thành `x` (*chat* thành "xa"); ʒ thành `d` kiểu miền Bắc. **Sửa:** chu môi ra khi đọc cả hai âm; ʒ thì cổ rung.

## FR-106 · jø viết là ia {#fr-106}

**Tóm tắt:** `jø` (*yeux*) nghe gần `ia`, còn `iơ` thì tiếng Việt không có. Vietify viết là `ia`, nếu là âm đầu thì `ya`.

**Người Việt hay đọc sai:** {chữ} đọc *yeux* theo mặt chữ thành "y-ơ-x" hoặc "dơ". **Sửa:** *yeux* chỉ là một tiếng, đọc gần "ia" với môi tròn.

## FR-110 · Âm cuối tiếng Việt không có {#fr-110}

**Tóm tắt:** tiếng Việt chỉ kết thúc bằng `p t c ch m n ng nh`. Sát âm giữ nguyên phụ âm cuối; Thuần Việt đổi: `s z` thành `t`, `ʁ` thành `c`, `b d ɡ` thành `p t c`, `f v` thành `p`.

**Người Việt hay đọc sai:** {âm} bỏ luôn âm cuối (*rose* thành "rô"). **Sửa:** đọc nhẹ âm cuối ra; tiếng Pháp đọc âm cuối rõ hơn tiếng Việt.

## FR-111 · Nhiều phụ âm đi liền nhau {#fr-111}

**Tóm tắt:** tiếng Việt chỉ có một phụ âm đầu và một phụ âm cuối. Phụ âm thừa thành tiếng riêng: Sát âm để đứng một mình, Thuần Việt thêm `ơ`.

**Người Việt hay đọc sai:** {âm} chen `ơ` vào giữa (*plat* thành "pơ-la"). **Sửa:** đọc liền các phụ âm trong một hơi; chữ `ơ` của Thuần Việt chỉ để dễ đọc, bạn đọc thật nhẹ nhé.

## FR-112 · Nối âm {#fr-112}

**Tóm tắt:** phụ âm cuối vốn không đọc của từ trước sẽ được đọc khi từ sau bắt đầu bằng nguyên âm (*deux amis*). Mặc định Vietify chuyển nó sang đầu từ sau: `đơ za-mi`. Tuỳ chọn `arrow` giữ nó lại kèm mũi tên.

Vietify tìm chỗ nối âm bằng cách so từ đọc riêng với từ đọc trong câu, nên không cần danh sách từ.

**Người Việt hay đọc sai:** {chữ} đọc từng từ tách rời, quên nối âm (*deux amis* thành "đơ a-mi"). **Sửa:** phụ âm cuối vốn câm của từ trước được đọc khi từ sau bắt đầu bằng nguyên âm: *deux amis* là "đơ za-mi".

## FR-113 · j sau nguyên âm {#fr-113}

**Tóm tắt:** `j` sau nguyên âm là âm cuối `i`: `aj` viết là `ai`, `ɛj` là `ây`, `ɔj` là `oi`, `uj` là `ui`, `œj` là `ơi`; sau `i` thì bỏ.

**Người Việt hay đọc sai:** {chữ} đọc chữ `ill`, `il` theo mặt chữ thành `l` (*travail* thành "tra-van"). **Sửa:** `il`, `ill` sau nguyên âm thường đọc là âm `i` lướt: *travail* gần "tra-vai".

## FR-114 · Trọng âm và độ dài {#fr-114}

**Tóm tắt:** trọng âm tiếng Pháp rơi vào tiếng cuối của cả cụm từ, không phải của từng từ, nên Vietify không đánh dấu. Độ dài nguyên âm cũng bỏ qua.

**Cách đọc:** tiếng Pháp đọc các tiếng đều nhau, như tiếng Việt. Chỉ tiếng cuối của một cụm (nhóm từ đọc liền một hơi) được kéo dài ra và giọng hơi lên: *je ne sais pas* nhấn ở "pa", *merci beaucoup* nhấn ở "cu". Một từ đứng trong cụm thì tiếng cuối của nó không còn được nhấn.

**Người Việt hay đọc sai:** {âm} nhấn tiếng đầu như tiếng Anh, hoặc nhấn đều mọi tiếng như tiếng Việt. **Sửa:** tiếng Pháp nhấn nhẹ và kéo dài tiếng cuối của cả cụm: *merci beaucoup* nhấn ở "cu".

## FR-115 · Từ tiếng Anh trong câu tiếng Pháp {#fr-115}

**Tóm tắt:** eSpeak đánh dấu từ tiếng Anh chen trong câu tiếng Pháp; Vietify viết từ đó theo quy tắc tiếng Anh. Chọn `fr.english=keep` để giữ nguyên.

**Người Việt hay đọc sai:** {chữ} đọc từ tiếng Anh trong câu tiếng Pháp theo kiểu Pháp, hoặc ngược lại (*le week-end* thành "uê-kăng"). **Sửa:** từ mượn tiếng Anh vẫn đọc gần kiểu Anh; Vietify tự nhận ra và viết theo quy tắc tiếng Anh.

## FR-116 · ɲ ở cuối {#fr-116}

**Tóm tắt:** `ɲ` cuối từ (*montagne*) thành tiếng riêng: Sát âm viết là `nh`, Thuần Việt `nhơ`. Vietify không viết `-nh` ở cuối, vì `nh` cuối tiếng Việt không đọc là [ɲ].

**Người Việt hay đọc sai:** {âm} đọc `gn` cuối thành `n` hoặc `ng` (*montagne* thành "mông-tan"). **Sửa:** cuối từ, áp mặt lưỡi lên vòm như đọc `nh` rồi thả ra nhẹ: *montagne* gần "mông-ta-nhơ".

## FR-120 · l ở cuối {#fr-120}

**Tóm tắt:** tiếng Việt không có `l` cuối. Gần nhất là `n` cuối (nhiều người nghe như vậy), hoặc kéo thành `u/o`. Sát âm giữ `l`, Thuần Việt viết thêm tiếng `lơ`.

**Cách đọc:** đầu lưỡi chạm chân răng trên, hơi thoát ra hai bên lưỡi, giống `l` ở đầu tiếng nhưng đặt ở cuối. Vietify không chọn `n` vì sẽ lẫn với `n` thật.

**Người Việt hay đọc sai:** {âm} l cuối thành `n` hoặc bị bỏ luôn (*belle* thành "be"). **Sửa:** cuối từ, đưa đầu lưỡi lên chạm chân răng trên.
