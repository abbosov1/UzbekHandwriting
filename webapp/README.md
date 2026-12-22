---
title: Uzbek Handwriting
emoji: ✏️
colorFrom: blue
colorTo: green
sdk: static
app_file: index.html
pinned: false
---

Browser demo by Abbosov Muhammadjon. See [source, data and limitations](https://github.com/abbosov1/UzbekHandwriting).

This demo includes INT8 ONNX exports of [Uzbek TrOCR](https://huggingface.co/abduazizovanozima7/uzbek-trocr-line-v1) by abduazizovanozima7, derived from Microsoft TrOCR, MIT. The output can differ from the PyTorch version due to quantization and greedy decoding. The italic-font example is a smoke test. [Tesseract traineddata](https://github.com/tesseract-ocr/tessdata_fast) is provided under Apache 2.0.
