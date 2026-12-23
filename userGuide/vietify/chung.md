# Cách Vietify hoạt động {#chung}

Bạn đưa vào một đoạn văn (hoặc phiên âm IPA), Vietify viết lại **cách đọc** của nó bằng kiểu đánh vần của tiếng Việt để bạn dễ hình dung. Không có chức năng dịch.

Mỗi ngoại ngữ có một guide riêng, giải thích các âm đặc trưng của nó được vietify ra sao và vì sao. Rê chuột lên một âm trong kết quả để hiện ra giải thích link tới các guide này.

## GEN-001 · Hai chế độ: Sát âm và Thuần Việt {#gen-001}

**Tóm tắt:** **Sát âm** giữ lại nhiều âm gốc hơn, kể cả những âm tiếng Việt không có. **Thuần Việt** đổi hết sang âm Việt gần nhất.

- **Sát âm** (*close*): cố giữ nguyên nhiều âm gốc. Âm nào tiếng Việt không có thì viết bằng ký hiệu IPA hoặc ký tự có dấu phụ (`ʁ`, `ü`, `k'`).
- **Thuần Việt** (*native*): âm nào tiếng Việt không có thì thay bằng âm gần nhất/ bỏ; phụ âm nào đứng một mình thì thêm `ơ` cho thành tiếng

## GEN-010 · Âm khớp và âm thích nghi {#gen-010}

**Tóm tắt:** **Khớp**: tiếng Việt sở hữu sẵn âm này, hai chế độ viết giống nhau. **Thích nghi**: tiếng Việt không có, phải ước chừng, nên hai chế độ có thể viết khác nhau.

Cùng một âm có thể khớp ở chỗ này mà phải đổi ở chỗ khác. Ví dụ `l` đứng đầu thì khớp, còn `l` đứng cuối thì phải đổi sang `lơ` hoặc `n`, bởi tiếng Việt không cho phép kết thúc một tiếng bằng `l`.

## GEN-004 · Một âm tiết gồm những gì {#gen-004}

**Tóm tắt:** một âm tiết tiếng Việt gồm: (âm đầu) (`o/u` âm lót) nguyên âm (âm cuối). Nhiều nhất một phụ âm ở đầu và một phụ âm ở cuối.

Vietify cắt phiên âm thành từng âm tiết như vậy rồi mới viết. Khi bạn rê chuột, mỗi phần (âm đầu, phần nguyên âm, âm cuối) sáng lên riêng.

## GEN-006 · Sửa âm tiết tiếng Việt không có {#gen-006}

**Tóm tắt:** gặp âm tiết tiếng Việt không có (vần đã có `i/u` ở cuối lại thêm phụ âm cuối, hoặc âm cuối lạ), Vietify tách phần thừa ra hoặc bỏ đi. Phần bị bỏ chỉ còn thấy ở dòng IPA.

Ví dụ: tiếng Việt có *ai*, *ao* nhưng không có *ait*, nên phụ âm cuối được tách thành tiếng riêng. Chữ `r` cuối không đọc, như trong *car*, thì Thuần Việt không viết.

## GEN-008 · Ký hiệu Vietify chưa biết {#gen-008}

**Tóm tắt:** gặp ký tự IPA chưa biết, Vietify bỏ qua nó và thông báo cho bạn; phần còn lại của câu vẫn được viết bình thường.

## VI-004 · Chữ `ơ` thêm vào {#vi-004}

**Tóm tắt:** ở Thuần Việt, phụ âm nào không đi kèm nguyên âm thì được thêm `ơ` cho thành một tiếng riêng. Sát âm để phụ âm đứng một mình.

Ví dụ: *stop* → Thuần Việt `xơ-top`, Sát âm `x-top`. Chữ `ơ` này do Vietify thêm vào cho dễ đọc, nên ở dòng IPA không có âm nào tương ứng.

## VI-005 · Chữ ngoài bảng chữ cái tiếng Việt {#vi-005}

**Tóm tắt:** Vietify dùng thêm `z w f j` và `sh zh ts`, vì người Việt đã quen các chữ này và để phân biệt vài âm tiết không có ở tiếng Việt. Sát âm dùng thêm ký hiệu IPA và chữ có dấu phụ.

## VI-003 · Thanh điệu {#vi-003}

**Tóm tắt:** ngôn ngữ không có thanh điệu thì Vietify không đánh dấu thanh. Chỉ tiếng Trung giữ thanh, ghi bằng dấu thanh tiếng Việt.

Trọng âm (tiếng được nhấn mạnh) không bao giờ thành dấu thanh. Với tiếng Anh, Đức, Tây Ban Nha và Nga, tiếng được nhấn viết bằng chữ in hoa (GEN-022).

## GEN-022 · Trọng âm: tiếng viết HOA {#gen-022}

**Tóm tắt:** với tiếng Anh, Đức, Tây Ban Nha và Nga, tiếng được nhấn viết HOA (*computer* là `câm-PIU-đơ`), dòng IPA có dấu `ˈ`. Từ chỉ có một nguyên âm thì không viết hoa.

Tiếng HOA không phải dấu thanh: bạn đọc tiếng đó to hơn và dài hơn, giọng không vút lên như dấu sắc. Mỗi ngôn ngữ nhấn theo một kiểu riêng:

| Ngôn ngữ | Trọng âm nghe thế nào | Vietify ghi |
|---|---|---|
| Anh | nhịp mạnh, nhẹ xen nhau; tiếng không nhấn co lại thành `ơ`; đổi chỗ nhấn có thể đổi nghĩa ([EN-122](en.html#en-122)) | viết HOA |
| Đức | thường ở tiếng đầu của gốc từ; tiền tố *be-*, *ver-* không bao giờ được nhấn ([DE-112](de.html#de-112)) | viết HOA |
| Tây Ban Nha | các tiếng đều nhau, nguyên âm vẫn rõ; tiếng nhấn chỉ to hơn; dấu trên chữ (*á*) chỉ chỗ nhấn ([ES-108](es.html#es-108)) | viết HOA |
| Nga | rơi vào bất kỳ tiếng nào; nguyên âm không nhấn đổi âm (`о` thành `a`) ([RU-108](ru.html#ru-108)) | viết HOA |
| Ý | nguyên âm vẫn rõ; tiếng nhấn to và dài hơn; dấu ở cuối từ (*caffè*) chỉ chỗ nhấn ([IT-104](it.html#it-104)) | viết HOA |
| Bồ Đào Nha | tiếng nhấn to, dài; giọng Bồ Đào Nha đọc rất nhẹ các tiếng khác ([PT-003](pt.html#pt-003)) | viết HOA |
| Hindi | nhẹ và gần như đoán được ([HI-108](hi.html#hi-108)) | không ghi |
| Pháp | nhẹ, ở tiếng cuối của cả cụm từ ([FR-114](fr.html#fr-114)) | không ghi |
| Nhật | không nhấn mạnh mà đổi cao độ: *hashi* giọng cao rồi thấp là "đũa", thấp rồi cao là "cầu" | không ghi |
| Hàn | giọng Seoul không có trọng âm từ; cả cụm có ngữ điệu chung | không ghi |
| Trung | không có trọng âm từ; mỗi tiếng có thanh điệu riêng | ghi thanh bằng dấu thanh tiếng Việt (VI-003) |

**Người Việt hay đọc sai:** {âm} đọc tiếng viết HOA bằng dấu sắc. **Sửa:** giữ giọng ngang, chỉ đọc tiếng đó to hơn và dài hơn.

## GEN-009 · Quy ước chung {#gen-009}

**Tóm tắt:** các tiếng trong một từ nối với nhau bằng `-`, các từ cách nhau bằng dấu cách; dấu câu và số giữ nguyên.

## VI-007 · Viết z, r và j ở đầu tiếng {#vi-007}

**Tóm tắt:** âm `z` viết `z`; mọi kiểu r (ɹ, ɾ, r) đều viết `r`; âm `j` ở đầu tiếng viết `y`. Không có chữ nào hợp hơn cho các âm này.

Chữ `d` người Bắc đọc là [z], tuy nhiên Vietify lựa chọn `z` để phiên âm. Chữ `r` thì miền Bắc đọc như [z], miền Nam đọc gần [ɹ] hoặc [ʐ]; Vietify quyết định phiên âm bằng `r`.

## VI-009 · dʒ ở cuối từ {#vi-009}

**Tóm tắt:** `gi` không đứng cuối tiếng được, nên ở Thuần Việt dʒ cuối từ viết `ch` (*judge* → `giâch`). Sát âm giữ nguyên ký hiệu `dʒ`.

Chữ `gi` người Bắc đọc là [z], người Nam đọc gần [j]. Khi `gi` ghi âm ʒ, dʒ của tiếng nước ngoài thì đừng đọc thành `z`: chạm đầu lưỡi lên chân răng trên rồi mới bật ra, cổ rung.

## VI-013 · Âm bật hơi: `th` là [tʰ] {#vi-013}

**Tóm tắt:** tiếng Việt chỉ có một âm bật hơi (phả hơi mạnh ra) là `th` [tʰ], nên mọi `t` bật hơi đều viết `th`. Các âm bật hơi khác (xuất hiện trong tiếng Trung/Hàn chẳng hạn như k, p, ch) Sát âm đánh dấu bằng dấu nháy `'`.

## VI-019 · Âm ts viết là `ts` {#vi-019}

**Tóm tắt:** âm [ts] viết `ts` ở mọi ngôn ngữ, cả hai chế độ. Ở cuối từ, Thuần Việt viết `t`, vì tiếng Việt không có tiếng nào kết thúc bằng `ts`.
