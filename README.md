# Uzbek Handwriting

[Intervyu sahifasi](https://abbosov-ml-portfolio.static.hf.space/lab.html#handwriting) · [Web ilova](https://abbosov1.github.io/UzbekHandwriting/) · [Kod](handwriting.py)

TrOCR bir satrli qo‘lyozma, Tesseract bosma matn uchun ishlatiladi. TrOCR lokal safetensors vaznlarini Python muhitida ochadi. Demo kursiv shriftda, yozuvchi bo‘yicha ajratilgan mustaqil qo‘lyozma sinovi mavjud emas. O‘zbekcha TrOCR manbasi abduazizovanozima7.

## 2026-yil 22-dekabr

| Ko‘rsatkich | Qiymat |
|---|---:|
| printed_cer | 0 |
| line_smoke_cer | 0 |

## Ishga tushirish

[Web demo](https://abbosov1.github.io/UzbekHandwriting/) · [Terminal qo‘llanmasi](WEB.md) · [Model va datasetlar](sources.json)

Write a line, capture a photo or upload a scan. Recognize Uzbek handwriting and printed text in your browser.

```bash
./start-web.sh
```

## Python tajribasi

Linux va Python 3.12. Katta fayllar birinchi ishga tushishda yuklanadi. Natija `runs/report.json` ichiga yoziladi. Qo‘lyozma namunasi uchun DejaVu Sans Mono Oblique shrifti kerak.

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m pip install torch==2.15.0 --index-url https://download.pytorch.org/whl/cpu
python -m pip install transformers==5.27.1
python experiment.py
```

## Manbalar

- [data/eng.traineddata](https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main/eng.traineddata)
- [data/rus.traineddata](https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main/rus.traineddata)
- [data/trocr/config.json](https://huggingface.co/abduazizovanozima7/uzbek-trocr-line-v1/resolve/main/config.json)
- [data/trocr/generation_config.json](https://huggingface.co/abduazizovanozima7/uzbek-trocr-line-v1/resolve/main/generation_config.json)
- [data/trocr/model.safetensors](https://huggingface.co/abduazizovanozima7/uzbek-trocr-line-v1/resolve/main/model.safetensors)
- [data/trocr/processor_config.json](https://huggingface.co/abduazizovanozima7/uzbek-trocr-line-v1/resolve/main/processor_config.json)
- [data/trocr/tokenizer.json](https://huggingface.co/abduazizovanozima7/uzbek-trocr-line-v1/resolve/main/tokenizer.json)
- [data/trocr/tokenizer_config.json](https://huggingface.co/abduazizovanozima7/uzbek-trocr-line-v1/resolve/main/tokenizer_config.json)
- [data/uzb.traineddata](https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main/uzb.traineddata)
- [data/uzb_cyrl.traineddata](https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main/uzb_cyrl.traineddata)

## CER bo‘yicha xatolarni ajratish

“Aniqlikni tekshirish” bo‘limida to‘g‘ri matnga `o‘t`, natijaga `ot` kiriting. CER hisobida tushib qolgan, ortiqcha va almashtirilgan belgilar alohida sanaladi. Tenglashtirish yoqilganda so‘z ichidagi turli apostroflar bir xil hisoblanadi, apostrofning tushib qolishi esa xato. Bo‘sh natija 100% xato beradi.

Panel natijada tanlangan rejimni (normalizatsiyalangan yoki qat’iy CER) ko‘rsatadi. Normalizatsiya `−4,5%` va `4,5`, yoki `14:05` va `14 05` ni teng deb hisoblashi mumkin. Bunday belgilar muhim bo‘lganda katakni olib tashlab, qat’iy CER ni qayta hisoblang va asl rasm bilan solishtiring. Qat’iy rejim ham NFC va chet bo‘shliqlarini tenglashtiradi; har bir format farqi ma’no xatosi degani emas.

Hisob joriy rasmga tegishli. Yangi rasm yuklansa, surat olinsa yoki yozuv maydoni o‘zgarsa, avvalgi to‘g‘ri matn ko‘rinib turadi, lekin CER hisoblashdan oldin uni tahrirlash yoki «Shu matn yangi rasmga mos» tugmasi bilan tasdiqlash kerak. Bir rasmda modelni yoki CER rejimini almashtirganda va rasm ochilmay, avvalgi tasvir o‘zgarmasa, to‘g‘ri matnni qayta tasdiqlash shart emas. Bu rasm va reference mosligini himoyalaydi; OCR algoritmi, CER hisobi va vaznlar o‘zgarmadi.

```bash
node --test test_quality.mjs
```

### Mustaqil qo‘lyozma baholash

CER paneli tahrirlangan matnni emas, joriy rasm va tanlangan modelning asl OCR javobini o‘lchaydi. Rasm yoki model o‘zgarsa, eski baho bekor qilinadi. Masalan, asl `ot` qo‘lda `o‘t` deb tuzatilganda ham OCR xatosi saqlanadi.

```sh
node evaluate_handwriting.mjs manifest.json
```

JSON massivida noyob `id`, taxallusli `writer_id`, `split` (train/validation/test) kerak. Test uchun `kind: "handwritten"`, tekshirilgan `reference`, tahrirlanmagan `prediction`, `reference_verified: true`, `license_or_consent` yozuvi kerak. Yozuvchilar splitlar o‘rtasida kesishsa, takroriy ID yoki sintetik test bo‘lsa dastur to‘xtaydi. Mikro CER va yozuvchi bo‘yicha median CER chiqariladi. Rozilik va reference ma’lumoti manifest taqdim etuvchisi tomonidan tasdiqlanadi; upstream model trening ma’lumotlari bilan kesishish yo‘qligi mustaqil tasdiqlanmaydi.

[TrOCR model kartasi](https://huggingface.co/abduazizovanozima7/uzbek-trocr-line-v1) MIT litsenziyasi va o‘z qo‘lyozma datasetida o‘qitilganini bildiradi. Bu korpus mustaqil test hisoblanmadi. Yozuvchi ajratilishi va rozilik/litsenziyasi tasdiqlangan yangi korpus bo‘lmagani uchun model aniqligi bo‘yicha yangi da’vo yoki vaznlar o‘zgarishi yo‘q.

### 2026-yil 27-dekabr: tasvir kiritish va yangi dataset tekshiruvi

Python OCR kirishida shaffof PNG rasmlar oq fonda birlashtiriladi, brauzer kabi. Avval yashirin RGB kanali qora bo‘lgan shaffof fon qora siyoh bilan bir xil bo‘lib qolardi. Piksel sinovlari shaffof fon, yarim shaffof siyoh, palitra shaffofligi, RGB va EXIF yo‘nalishini tekshiradi:

```sh
python -m unittest -v test_input_pixels.py
```

Bu model aniqligi sinovi emas. O‘zbek lotin/kirill qo‘lyozmasi uchun yangi, qonuniy va manba/yozuvchi bo‘yicha alohida test qidirildi:

- [TrOCR model kartasi](https://huggingface.co/abduazizovanozima7/uzbek-trocr-line-v1) o‘zining 10 368 satrli o‘quv korpusini va GPT-4o OCR yorliqlarini bildiradi; datasetga kirish, yozuvchi ajratilishi va yorliqlarni mustaqil tekshirish tasdiqlanmadi. O‘quv korpusi mustaqil test sifatida ishlatilmadi.
- [Turkic OCR generated data](https://huggingface.co/datasets/treoa/turkic-ocr-generated-data) CC BY-SA 4.0; simulyatsiya qilingan qo‘lyozma real qo‘lyozma benchmarki sifatida ishlatilmadi.
- [Uzbek Latin handwritten character recognition maqolasi](https://devos.uz/article.php?id=5717) 155 yozuvchidan 27 300 belgi namunasini bildiradi. Yuklanadigan, aniq litsenziyali satr korpusi va yozuvchi bo‘yicha manifest tasdiqlanmadi; alohida belgi aniqligi satr CER/WER bilan teng emas.

Mustaqil haqiqiy qo‘lyozma CER/WER hali o‘lchanmagan; vaznlar o‘zgarmadi. Keyingi sinov uchun roziligi yoki aniq qayta foydalanish litsenziyasi bor, taxallusli yozuvchi identifikatori, tekshirilgan satr transkripsiyasi va manbasi ko‘rsatilgan lotin va kirill namunalar kerak. Ruscha yoki bosma matn natijalarini o‘zbek qo‘lyozmasi aniqligi sifatida keltirmaslik kerak.

### 2026-yil 28-dekabr: rasmni asinxron yuklash

Yangi rasm tanlanganda avvalgi OCR matni va CER bekor qilinadi; rasm dekodlanguncha OCR boshlanmaydi. Yangi yuklash, tozalash, chizish, ortga qaytish yoki kamera surati eski dekodlash natijasi bilan almashtirilmaydi. Joriy rasm ochilmasa xato ko‘rsatiladi va shu faylni qayta tanlash mumkin. Avvalgi OCR so‘rovi kech tugasa, uning matni yoki xatosi yangi rasmga ko‘chmaydi.

```sh
node --test test_quality.mjs test_upload_race.mjs
```

Asl ilovaning hodisa ishlovchilari, haqiqiy CER yordamchisi va sun’iy kechiktirilgan rasm dekoderi/OCR bilan 8 ta regressiya sinovi bajarildi. Boshlang‘ich versiyada 7 tasi muvaffaqiyatsiz, yangilanganida 8 tasi o‘tdi. Bu haqiqiy brauzer yoki model aniqligi sinovi emas; model vaznlari, tayyorlash algoritmi va dataset o‘zgarmadi.

### 2026-yil 28-dekabr: TrOCR satri tugallanishini ochiq ko‘rsatish

Brauzer 72 ta dekoder qadamidan keyin tugash tokeni (`2`) kelmasa, natija tahrirlash uchun saqlanadi, lekin satr to‘liq bo‘lmasligi haqida alohida ogohlantirish chiqadi. Takrorlanishni cheklash qoidasi eng yuqori ball olgan tokenni almashtirsa, takroriy so‘zlarni asl rasm bilan tekshirish eslatiladi. Tugash tokeni kelishi matnning to‘g‘riligini kafolatlamaydi. Ogohlantirish nusxalashdan keyin ham qoladi, yangi rasm/model yoki yangi OCR sinovida tozalanadi. Bosma OCR va CER hisoblash o‘zgarmadi.

Aniq brauzer tokenizatori bilan yozma sintetik misol: `Men kitob o‘qiyman, men kitob o‘qiyman.` (20 token) ichida 6 ta takrorlangan uch tokenli ketma-ketlik bor; `Bugun havo juda yaxshi` (9 token) ichida bunday ketma-ketlik yo‘q. Modelning eng yuqori logitini sun’iy boshqaruvchi sinov mavjud cheklov to‘g‘ri takrorlanishni ham almashtirishi mumkinligini ko‘rsatdi. Cheklovni to‘rt martalik takrorlanishda to‘xtatuvchi muqobil usul bilan almashtirish qisqa qonuniy takrorni saqladi, ammo uzun qonuniy takrorni noto‘g‘ri to‘xtatdi. Shu sababli dekoder tanlovi, 72 qadam chegarasi va vaznlar o‘zgartirilmadi; faqat natijaning holati ko‘rsatildi.

```sh
node --test test_quality.mjs test_upload_race.mjs
```

Sun’iy logitlar va ilovaning haqiqiy hodisa ishlovchilari (soxta DOM/ONNX bilan) tekshirildi: yakuniy qonuniy qadamdagi EOS, tugash tokenisiz chegara, takroriy token, bir xil ikki tokenli prefiksdan keyingi boshqa token, bo‘sh natija, eski ishlovning bekor qilinishi va bosma OCR nazoratlari. Bu qo‘lyozma aniqligi sinovi emas; haqiqiy qo‘lyozmada CER/WER o‘zgarishi haqida yangi da’vo yo‘q.

### 2026-yil 29-dekabr: chizish va OCR natijasining rasmga mosligi

Chizish davomida (qalam/barmoq bosilib turganda) OCR boshlanmaydi. Avval chizishni tugatish kerak; shundan keyin tanish, tahrirlanadigan matn va asl OCR asosidagi CER odatdagidek ishlaydi. Chizishni faqat boshlangan ko‘rsatkich boshqaradi: boshqa barmoq tasvirni o‘zgartirmaydi yoki birinchi barmoqning chizishini to‘xtatmaydi. Tozalash, ortga qaytish va yangi rasm tanlash oldingi faol chizishni ham bekor qiladi.

Mustaqil Chromium sinovi haqiqiy canvas, sichqoncha, klaviatura va bir nechta touch hodisasidan foydalanadi; OCR chaqiruvi nazorat qilinadigan sun’iy javob bilan almashtirilgan. Eski versiyada chizish davomida OCR chaqirilgach rasm piksellari o‘zgarsa ham eski matn va CER qabul qilingan. Yangi versiya chizish tugamaguncha OCR boshlamaydi, o‘zgargan rasm uchun avvalgi OCR natijasi/CER qayta tiklanmaydi. Bu haqiqiy OCR aniqligi sinovi emas; model, preprocessing, CER formulasi yoki dataset o‘zgarmagan.

### Tashqi (frozen model) qo‘lyozma sinovi

Eski buyruq va `evaluateWriterSplit(rows, normalize=false)` API o‘zgarishsiz: train va test qatorlari talab qilinadi; CLI NFC va chet bo‘shliqlarini hisobga oluvchi mavjud qat’iy CER rejimidan foydalanadi. Har qanday rejimda `id` va `writer_id` katta-kichik harfga sezgir, 1–128 belgili taxallus: birinchi belgi ASCII harf yoki raqam, qolganlari ASCII harf, raqam, nuqta, pastki chiziq yoki tire. Identifikatorlar tuzatilmaydi: bo‘shliq, yashirin belgilar va takrorlar rad etiladi. Haqiqiy yozuvchi identifikatori bir xil saqlanishi kerak.

Upstream modelning o‘quv manifesti bo‘lmasa soxta train qatori kiritmang. Tashqi test uchun alohida buyruq:

```sh
node evaluate_handwriting.mjs --external private-manifest.json
```

JSON obyekt: `mode: "external"`, `source_record` (yig‘ish manbasi yoki xususiy rozilik/litsenziya yozuviga havola), `model_revision` (aniq 40 yoki 64 belgili kichik harfli hex commit yoki artefakt hash), `collection_independence_attested` (mahalliy model ishlab chiqishdan alohida yig‘ilgan bo‘lsa true, noma’lum bo‘lsa false) va `rows` massivi. Har qator eski test maydonlarini, `split: "test"`, `prediction_unedited: true` va `script: "latin"|"cyrillic"|"mixed"|"other"` talab qiladi. Bo‘sh OCR javobi xato sifatida saqlanadi, tushirib qoldirilmaydi.

Faqat umumiy va yozuv bo‘yicha guruhlangan hisoblar chiqadi: bir xil tahrirlanmagan bashoratning `strict` va `browser_normalized` CER (mikro, yozuvchi medianasi, satr/yozuvchi soni). Manba yozuvi, taxalluslar va matnlar chop etilmaydi. Tutuq/apostrof shakli normalizatsiyada tenglashishi mumkin, yo‘qolishi esa xato. Manba, yozuv turi, huquqlar, reference va tahrirlanmagan bashorat manifest egasining attestatsiyasi; dastur ularni mustaqil tekshirmaydi. Upstream trening bilan kesishish doimo noma’lum, tashqi test avtomatik ravishda mustaqil benchmark degani emas. JSON shaxsiy saqlansin.

Kichik pilot (namunalar mavjud bo‘lsagina): 4–6 rozilik bergan katta yoshli yozuvchi, har biri tabiiy ishlatadigan lotin/kirill yozuvida 4 original satr; ikkala yozuvni ishlatganda jami 32–48 satr. Har satrga yagona crop, shaxsiy ism/imzo yo‘q, model versiyasi va promptlar oldindan belgilansin, haqiqiy yozilgan matn tekshirilsin; tasvir dublikatlari alohida tekshirilsin. Bir yozuvni ishlatganlar alohida guruh, taqqoslash juft deb ko‘rsatilmaydi. Bu rejimning sintetik testlari haqiqiy OCR aniqligi yoki yangi dataset natijasi emas.

### 2027-yil 1-yanvar · TrOCR baholashda ishlov yo‘lini ajratish

Bitta upstream checkpoint turli ishga tushirish yo‘llarining bir xil natijasini kafolatlamaydi. [Python ishchi kodi](https://github.com/abbosov1/UzbekHandwriting/blob/4df3df301633271edb7c4be838ab53d0942bcd42/handwriting.py#L98-L105) va [brauzer tasvir tayyorlashi](https://github.com/abbosov1/UzbekHandwriting/blob/4df3df301633271edb7c4be838ab53d0942bcd42/webapp/app.js#L215-L226), [dekoder kodi](https://github.com/abbosov1/UzbekHandwriting/blob/4df3df301633271edb7c4be838ab53d0942bcd42/webapp/decode-line.mjs) quyidagi farqlarni aniq ko‘rsatadi:

| Sozlama | Lokal Python | Brauzer ONNX |
|---|---|---|
| Tasvir | Butun tasvirni oq fonga keltirib, BILINEAR bilan 384×384 ga cho‘zish | RGB yig‘indisi <495 bo‘lgan piksellar chegarasini topib, oq 384×384 fonda (12,94) dan 360×196 ga chizish |
| Dekoder | PyTorch `generate`, 3 beam, `max_new_tokens=90`, `no_repeat_ngram_size=4` | INT8 vaznlar, greedy, 72 qadam, 3-tokenli takrorni cheklash; EOS kelmasa tugallanmaganlik ogohlantirishi |

[Asl model manbalari](https://github.com/abbosov1/UzbekHandwriting/blob/4df3df301633271edb7c4be838ab53d0942bcd42/sources.json) lokal safetensors SHA-256 `7d1c833b5ff6c40706253cc3f0efaa3f44c096b04a69ac76c34ed24521129813` va tokenizer SHA-256 `2bb1a22cfbe25b8e5a232b7fc4d7fc5073923b45724a5f813b00811bb6620f66` ni beradi. [Brauzer artefaktlar manifesti](https://github.com/abbosov1/UzbekHandwriting/blob/4df3df301633271edb7c4be838ab53d0942bcd42/web-assets.json) lokal ONNX encoder SHA-256 `f0f9b81ea4875e99f6e9249a11787590b427e54f905ab0701b4ae8a6980a192c`, Pages encoder SHA-256 `a80cd5dd358fe8a545bcc1e3340ea8a8cab087a4557593dbeb6ea68e02fa321c` va decoder SHA-256 `ee790c9fde2bb67b8effba0b53db20d5c0cd79957539473447b79899fa9af70b` ni alohida qayd etadi. Bular deklaratsiyadagi hashlar; audit model fayllarini yuklab, ijro natijasini tekshirmadi. [Web izohi](webapp/README.md) quantization va greedy sabab farq bo‘lishi mumkinligini oldindan bildiradi.

[External CER hisoblagichi](https://github.com/abbosov1/UzbekHandwriting/blob/4df3df301633271edb7c4be838ab53d0942bcd42/evaluate_handwriting.mjs#L59-L78) bitta `model_revision` va caller-attested tahrirlanmagan bashoratlarni qabul qiladi. U qaysi runtime, tasvir tayyorlash, dekoder yoki artefakt har bir javobni berganini tekshirmaydi. Shu sabab bitta upstream revision bilan aralash backend natijalarining umumiy CER qiymati tanlangan deploy uchun aniq dalil bo‘lmaydi.

Mustaqil, yozuvchi-guruhlari ajratilgan va tekshirilgan reference satrlari oldindan muzlatilganda har bir aniq ishlov yo‘li uchun alohida external manifest saqlang: source commit, runtime versiyasi, asl safetensors yoki tegishli encoder+decoder hash, tokenizer hash, crop/resize, dekoder sozlamalari va tugallanish/xato holatini run provenance yozuvida qayd eting. Bitta satrning turli yo‘l natijalari bir xil tekshirilgan reference bilan juft solishtirilsin; bo‘sh javoblar saqlansin, muvaffaqiyatsiz/kutilganidan tugallanmagan chaqiruvlar yashirilmasin. Strict va normalizatsiyalangan CER, yozuvchi/yozuv bo‘yicha denominatorlar va muvaffaqiyatsiz chaqiruvlar har yo‘l uchun alohida berilsin. Yangi schema, code, model yoki Pages o‘zgarmadi; ishlov farqi qaysi yo‘l aniqroq ekanini isbotlamaydi. Yangi mustaqil qo‘lyozma natijasi yo‘q.


### Ixtiyoriy pipeline-provenance external rejimi (v1)

```sh
node evaluate_handwriting.mjs --external-pipeline private-pipeline-manifest.json
```

Eski external obyektning barcha majburiy maydonlari saqlanadi, faqat `mode: "external-pipeline-v1"` bo‘ladi. Obyektga va **har bir test qatoriga** aynan bir xil quyidagi ikki maydonni kiriting:

- `pipeline_backend`: aniq `"python-pytorch"`, `"browser-onnx-local"` yoki `"browser-onnx-pages"`.
- `pipeline_receipt_sha256`: shu aniq ishlov yo‘li uchun mavjud, inference producer qayd qilgan o‘zgarmas provenance hujjatining SHA-256 qiymati (64 kichik harfli hex belgisi, bo‘shliqsiz). Hujjatda ishlatilgan source, runtime, artefakt/tokenizer hashlari, preprocessing va dekoder sozlamalari bo‘lsin. Har bir javob ishlab chiqarilgan paytda shu yo‘lga bog‘lanishi kerak. Haqiqiy hujjat yoki bog‘lanish bo‘lmasa, hash yoki backend o‘ylab topmang.

Masalan, Python va Pages javoblari bir xil upstream model revisionga ega bo‘lsa ham ularni bir pipeline manifestda jamlab bo‘lmaydi. Bir backendda ikki turli receipt SHA-256 ham rad etiladi. Yo‘q, noto‘g‘ri yoki mos kelmaydigan deklaratsiyada hisoblanmaydi. Xuddi shu qoidalar `evaluateExternalPipeline(manifest)` API uchun ishlaydi. Natija avvalgi strict, browser-normalized, micro, writer-median va per-script CER hisoblarini, faqat pipeline backend, opaque digest va `pipeline_provenance` izohini beradi; hujjat manzili, pseudonym, reference, prediction va receipt hujjati chop etilmaydi. Tekshiruv **caller-attested** deklaratsiyalar mosligini nazorat qiladi; fayllarni yoki haqiqiy ijroni mustaqil tekshirmaydi, trening overlap noma’lum qoladi. Bir xil hash modelning aniqligini isbotlamaydi.

Eski `--external` va writer-split CLI buyruqlarining va mavjud API'larning sonli hisobi hamda JSON stdout shakli saqlanadi. Eski CLI stderr orqali pipeline identity noma’lum va ishlov yo‘llari aralash bo‘lishi mumkinligi haqida ogohlantiradi. Eski API'dan olingan natijalar ham pipeline-attested emas. `pipeline_backend`, `pipeline_receipt_sha256` yoki eski noaniq `pipeline_receipt` maydoni berilib, eski rejim tanlansa xato va yangi rejimga o‘tish ko‘rsatmasi chiqadi; yangi rejimda faqat ikkita aniq maydondan foydalaning. Bu ixtiyoriy, model inference yoki model sifatini o‘lchashning yangi usuli emas; oldingi CER algoritmi, model/artefakt, dataset va web demo o‘zgarmaydi.

```sh
node --test test_quality.mjs
```
Fikriy yozuv/receipt fixturelari yangi API va haqiqiy CLI orqali bir xil sonli natijani, aralash backend/hash va noto‘g‘ri deklaratsiyaning rad etilishini, eski stdout/warning va maxfiy satrlar chiqmasligini tekshiradi. Bu haqiqiy model identifikatsiyasi yoki OCR aniqligi dalili emas.


### Ixtiyoriy muzlatilgan cohort va yakuniy holat tekshiruvi (v1)

```sh
node evaluate_handwriting.mjs --external-cohort private-cohort.json private-run.json
```

Inference boshlanishidan **oldin** alohida xususiy UTF-8 JSON receipt yarating: `mode: "cohort-v1"`, `scoring_policy: "completed-only-and-missing-as-empty-v1"`, `private_nonce` (kriptografik tasodifiy 32 baytning 64 kichik harfli hex ko‘rinishi; xususiy qoladi), `lines` (har biri `id`, `writer_id`, `script`, `reference` maydonlari). Receiptni o‘zgartirmasdan saqlang; turli pipeline sinovlarida aynan shu fayl ishlatilsin. Run manifest avvalgi pipeline-v1 maydonlari bilan, lekin `mode: "external-cohort-v1"`; manifest va har bir satrda `cohort_receipt_sha256` (aynan receipt fayli baytlarining SHA-256). Har satrda bitta `attempt_status`:

- `completed`: bo‘sh bo‘lmagan asl prediction.
- `completed-empty`: asl javob bo‘sh yoki faqat chet bo‘shliqlar.
- `partial-cap`: cheklovda to‘xtagan, qaytgan asl prediction (bo‘sh bo‘lishi mumkin).
- `timeout`, `failed`, `not-attempted`: prediction va prediction_unedited maydonlari umuman bo‘lmaydi.

Qaytgan uchta holatda `prediction_unedited: true` va string `prediction` majburiy. Har bir kutilgan ID aynan bir marta yakuniy holatga ega bo‘lishi, yozuvchi, yozuv va reference receiptga aynan mos bo‘lishi kerak. Yo‘q, begona, takrorlangan yoki qarama-qarshi satrlar rad etiladi; timeoutga eski prediction qo‘shib bo‘lmaydi. Biror ID qayta sinalsa, oldindan belgilangan yakuniy natija tanlash qoidasi bo‘yicha bitta terminal yozuv qoldiriladi. Dastur retry tarixini yoki receipt inference oldidan tayyorlanganini mustaqil tekshirmaydi.

`completed_only` faqat completed va completed-empty satrlarni qamrab oladi (bunday satr yo‘q bo‘lsa null). `end_to_end_missing_as_empty` oldindan e’lon qilingan diagnostika: partial-cap asl qaytgan matn bilan, qolgan uchta qaytmagan holat bo‘sh prediction bilan hisoblanadi. Ikkalasida strict va browser-normalized CER, writer-median va script hisoblari saqlanadi; completion coverage va holat sonlari alohida. Bu end-to-end policy boshqa penalty siyosatiga teng emas. Receipt digest bir xil bo‘lsa aynan bir xil deklaratsiyalangan cohort va scoring policy ishlatilganini bildiradi; bajarilish, real ma’lumot, haqiqiy mustaqillik yoki model aniqligi isboti emas. Faqat umumiy hisob va digestlar chiqadi, xususiy nonce, ID, reference, prediction va huquq matnlari chiqmaydi. Eski CLI/API shakllari o‘zgarmagan; ular cohort to‘liqligini tekshirmaydi. Yangi qo‘lyozma, model yoki web demo o‘zgarishi yo‘q.

`node --test test_quality.mjs` sintetik 3/2 satrli misol, holatlar, maxfiylik va haqiqiy CLI tekshiruvini bajaradi.
