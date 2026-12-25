"""python3 ink.py screen.png screen.xml   (requires Pillow)"""
import re
import sys
import xml.etree.ElementTree as ET
from PIL import Image, ImageChops


def changed_pixels(before, after):
    r, g, b = ImageChops.difference(before, after).split()
    mask = ImageChops.lighter(r, ImageChops.lighter(g, b))
    return sum(mask.histogram()[1:])


def box(bounds, top=0):
    x0, y0, x1, y1 = map(int, re.findall(r"\d+", bounds))
    return x0, y0 - top, x1, y1 - top


def ink(screen, bounds, top=0):
    crop = screen.crop(box(bounds, top))
    background = Image.new("RGB", crop.size, crop.getpixel((0, 0)))
    return changed_pixels(crop, background)


if __name__ == "__main__":
    screen = Image.open(sys.argv[1]).convert("RGB")
    tree = ET.parse(sys.argv[2])
    for node in tree.iter("node"):
        if node.get("package") == "dev.exact.reading" and node.get("class") == "android.widget.TextView":
            print(node.get("text"), node.get("bounds"), ink(screen, node.get("bounds")), sep="\t")
