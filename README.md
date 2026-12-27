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

Hisob joriy matnga tegishli. Modelni baholash uchun natijani tahrirlashdan oldin tekshiring. Vaznlar o‘zgarmadi.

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
