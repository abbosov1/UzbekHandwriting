"""Offline printed OCR and a separate Uzbek TrOCR worker for one handwritten line."""

import io
import os
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

D = Path(__file__).parent / "data"


def pixels(raw):
    image = Image.open(io.BytesIO(raw))
    if image.width * image.height > 12000000:
        raise ValueError("Rasm 12 megapikseldan katta")
    # Preserve the visible ink rather than the hidden RGB channels of transparent PNGs.
    # Browser canvas already composites uploads onto white paper.
    rgba = ImageOps.exif_transpose(image).convert("RGBA")
    paper = Image.new("RGB", rgba.size, "white")
    paper.paste(rgba, mask=rgba.getchannel("A"))
    return paper


def printed(image):
    import tesserocr

    with tesserocr.PyTessBaseAPI(
        path=str(D), lang="uzb+uzb_cyrl+rus+eng", psm=tesserocr.PSM.AUTO
    ) as api:
        api.SetImage(image)
        text = api.GetUTF8Text().strip()
        if not text:
            api.SetPageSegMode(tesserocr.PSM.SINGLE_BLOCK)
            api.SetImage(image)
            text = api.GetUTF8Text().strip()
        return text


def handwritten(image):
    data = io.BytesIO()
    image.save(data, format="PNG")
    sibling = D.parents[1] / "BigSummarizer/.venv/bin/python"
    python = os.getenv("TROCR_PYTHON", sibling if sibling.is_file() else sys.executable)
    r = subprocess.run(
        [str(python), str(Path(__file__).resolve()), "line"],
        input=data.getvalue(),
        capture_output=True,
        timeout=155,
        env={**os.environ, "HF_HUB_OFFLINE": "1", "TRANSFORMERS_VERBOSITY": "error"},
    )
    if r.returncode:
        raise RuntimeError("TrOCR " + r.stderr.decode(errors="replace")[-300:])
    return r.stdout.decode().strip()


def demo():
    im = Image.new("RGB", (1080, 125), "white")
    font = ImageFont.truetype(
        "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Oblique.ttf", 54
    )
    ImageDraw.Draw(im).text((30, 18), "Bugun havo juda yaxshi", fill="black", font=font)
    return im


def train():
    from rapidfuzz.distance import Levenshtein

    sample = demo()
    pred = handwritten(sample)
    printed_pred = printed(sample)
    target = "Bugun havo juda yaxshi"
    return dict(
        metrics=dict(
            printed_cer=round(
                Levenshtein.distance(printed_pred, target) / len(target), 3
            ),
            line_smoke_cer=round(Levenshtein.distance(pred, target) / len(target), 3),
        ),
        input="italic font, synthetic smoke test",
        target=target,
        trocr=pred,
        tesseract=printed_pred,
    )


if __name__ == "__main__" and sys.argv[1:] == ["line"]:
    import numpy as np
    import torch
    from tokenizers import Tokenizer
    from transformers import VisionEncoderDecoderModel

    torch.set_num_threads(3)
    model = VisionEncoderDecoderModel.from_pretrained(
        str(D / "trocr"), local_files_only=True, use_safetensors=True
    ).eval()
    im = pixels(sys.stdin.buffer.read()).resize((384, 384), Image.Resampling.BILINEAR)
    data = torch.from_numpy(
        (np.asarray(im).astype(np.float32) / 127.5 - 1).transpose(2, 0, 1)
    ).unsqueeze(0)
    with torch.inference_mode():
        ids = model.generate(
            data, max_new_tokens=90, num_beams=3, no_repeat_ngram_size=4
        )[0].tolist()
    print(
        Tokenizer.from_file(str(D / "trocr/tokenizer.json")).decode(
            ids, skip_special_tokens=True
        )
    )
