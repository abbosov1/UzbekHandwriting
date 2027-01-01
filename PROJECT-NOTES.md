# Loyiha yangiliklari

## 2027-01-01 · Lokal va brauzer CER dalillarini ajratish

[Python](https://github.com/abbosov1/UzbekHandwriting/blob/4df3df301633271edb7c4be838ab53d0942bcd42/handwriting.py#L98-L105) butun tasvirni 384×384 ga o‘zgartirib, 3 beam va 90 token ishlatadi; [brauzer](https://github.com/abbosov1/UzbekHandwriting/blob/4df3df301633271edb7c4be838ab53d0942bcd42/webapp/decode-line.mjs) crop qilingan tasvir va INT8 bilan greedy 72 qadamda ishlaydi, takror qoidasi ham boshqa. [Artefakt manifesti](https://github.com/abbosov1/UzbekHandwriting/blob/4df3df301633271edb7c4be838ab53d0942bcd42/web-assets.json) lokal va Pages encoder hashlarini alohida beradi. [README](README.md)da bitta upstream revision aralash natijalarni ajratmasligi, alohida external manifest va paired reference baholash talablari ko‘rsatildi. Yangi OCR inferensiyasi yoki CER o‘lchovi yo‘q; schema, kod, model va Pages o‘zgarmadi; lokal HTML nashri kutilmoqda.

## 2026-12-26 · CER bo‘yicha xatolarni ajratish

“Aniqlikni tekshirish” bo‘limida to‘g‘ri matnga `o‘t`, natijaga `ot` kiriting. CER hisobida tushib qolgan, ortiqcha va almashtirilgan belgilar alohida sanaladi. Tenglashtirish yoqilganda so‘z ichidagi turli apostroflar bir xil hisoblanadi, apostrofning tushib qolishi esa xato. Bo‘sh natija 100% xato beradi.

Tekshirish uchun `node --test test_quality.mjs` buyrug‘ini bajaring. Hisob joriy matnga tegishli. Modelni baholash uchun natijani tahrirlashdan oldin tekshiring. Vaznlar o‘zgarmadi.

## 2026-12-22 · Amaliy sinov

Bitta satrni o‘qiting. Tahrirlashdan oldin to‘g‘ri matnni kiriting va belgi xatosini (CER) tekshiring. Dastlabki yuklash uchun oddiy Chrome oynasini oldindan oching.

Brauzerda 320, 390 va 1 300 px kengliklarda sinov o‘tdi. Model qayta o‘qitilmadi.
