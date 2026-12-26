"""python3 ink.py upright start.png start.json (requires Pillow). See README for the row format."""
import csv
import json
import re
import sys
import zlib
from pathlib import Path

from PIL import Image, ImageOps


def labels(png, bounds):
    screen = Image.open(png).convert("RGB")
    rows = json.loads(Path(bounds).read_text())
    for node in rows:
        x1, y1, x2, y2 = map(int, re.findall(r"\d+", node["bounds"]))
        rect = screen.crop((x1, y1, x2, y2))
        channel = rect.getchannel("R")
        box = ImageOps.invert(channel).getbbox()
        if box is None:
            raise AssertionError(f"empty label {node['text']}")
        yield node["text"], rect.crop(box)


def measure(image):
    pixels = image.getchannel("R").tobytes()
    return [*image.size, sum(255-v for v in pixels), zlib.crc32(pixels)]


if __name__ == "__main__":
    style, png, rows = sys.argv[1:]
    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow(["style","weight","width","height","ink","crc"])
    weights = [im for text, im in labels(png,rows) if text == "North pier"]
    assert len(weights)==9
    for n, image in enumerate(weights, 1):
        writer.writerow([style, n*100, *measure(image)])
