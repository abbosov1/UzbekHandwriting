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
