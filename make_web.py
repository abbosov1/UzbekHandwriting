"""Build in a clean clone. Reuse Tesseract.js, tessdata and WASM from the document app."""

from experiment import ASSETS, materialize
import serve_web, shutil
from pathlib import Path

for key in ASSETS:
    if key.startswith("data/trocr/"):
        materialize(key, check=True)
shutil.copyfile("data/trocr/tokenizer.json", "webapp/text.json")
for key in serve_web.ASSETS:
    if key.endswith(".onnx"):
        continue
    if key != "text.json":
        serve_web.ASSETS[key]["url"] = (
            "https://huggingface.co/spaces/abbosov/bigsummarizer/resolve/main/" + key
        )
    serve_web.materialize(key, check=True)
