"""Pixel-level regression tests; these are not handwriting inference or CER."""
import io
import unittest

from PIL import Image, ImageOps
from handwriting import pixels


def encoded(image, format="PNG"):
    out = io.BytesIO()
    image.save(out, format=format)
    return out.getvalue()


class InputPixels(unittest.TestCase):
    def test_transparent_black_background_regression(self):
        image = Image.new("RGBA", (4, 2), (0, 0, 0, 0))
        image.putpixel((1, 0), (0, 0, 0, 255))
        image.putpixel((2, 0), (0, 0, 0, 128))
        raw = encoded(image)
        old = Image.open(io.BytesIO(raw)).convert("RGB")
        fixed = pixels(raw)
        self.assertEqual(old.getpixel((0, 0)), old.getpixel((1, 0)))
        self.assertEqual(fixed.mode, "RGB")
        self.assertEqual(fixed.getpixel((0, 0)), (255, 255, 255))
        self.assertEqual(fixed.getpixel((1, 0)), (0, 0, 0))
        self.assertEqual(fixed.getpixel((2, 0)), (127, 127, 127))

    def test_palette_transparency(self):
        image = Image.new("P", (2, 1))
        image.putpalette([0, 0, 0, 0, 0, 0] + [0] * (768 - 6))
        image.info["transparency"] = 0
        image.putpixel((1, 0), 1)
        self.assertEqual(list(pixels(encoded(image)).getdata()), [(255, 255, 255), (0, 0, 0)])

    def test_opaque_rgb_unchanged(self):
        image = Image.new("RGB", (5, 3), (210, 200, 190))
        image.putpixel((0, 0), (30, 50, 60))
        self.assertEqual(pixels(encoded(image)).tobytes(), image.tobytes())

    def test_exif_orientation_preserved(self):
        image = Image.new("RGB", (3, 2), (210, 200, 190))
        image.putpixel((0, 0), (30, 50, 60))
        exif = Image.Exif()
        exif[274] = 6
        out = io.BytesIO()
        image.save(out, format="JPEG", exif=exif)
        raw = out.getvalue()
        decoded = Image.open(io.BytesIO(raw))
        self.assertEqual(decoded.getexif().get(274), 6)
        expected = ImageOps.exif_transpose(decoded).convert("RGB")
        actual = pixels(raw)
        self.assertEqual(actual.size, (2, 3))
        self.assertEqual(actual.tobytes(), expected.tobytes())


if __name__ == "__main__":
    unittest.main()
