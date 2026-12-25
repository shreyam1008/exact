"""Compare the 14 color glyphs to the ordinary Android rendering, allowing translation."""
from pathlib import Path
from PIL import Image

# Coordinates in the unscaled Android crops. Some rows contain several emoji.
# The camera has a small colored lens. Letter strokes and background have a
# channel spread below the cutoff.
rows = [
    ("📍", []), ("🌱", []), ("🌊", []), ("📷", []), ("🌱", []), ("🌱", []),
    ("🌱🌱", [380]), ("🌱🌊📍", [205, 352]), ("🚀🎨📱", [384, 482]),
]

def signatures(image):
    result = []
    for i, (labels, cuts) in enumerate(rows):
        top = 143 + 118 * i
        for label, x0, x1 in zip(labels, [0] + cuts, cuts + [image.width], strict=True):
            region = image.crop((x0, top, x1, top + 110))
            pixels = region.load()
            ink = [(x, y, pixels[x, y]) for x in range(region.width) for y in range(region.height)
                   if max(pixels[x, y]) - min(pixels[x, y]) > 55]
            if ink:
                left = min(x for x, _, _ in ink)
                high = min(y for _, y, _ in ink)
                ink = [(x - left, y - high, rgb) for x, y, rgb in ink]
            result.append((label, ink))
    return result

if __name__ == "__main__":
    root = Path(__file__).resolve().parent
    ref = signatures(Image.open(root / "ordinary.png").convert("RGB"))
    assert len(ref) == 14 and all(ink for _, ink in ref)
    for name, expected in [("before", 4), ("after", 14)]:
        actual = signatures(Image.open(root / (name + ".png")).convert("RGB"))
        matches = [a == b for a, b in zip(ref, actual, strict=True)]
        print(name, f"{sum(matches)}/14", "".join(a[0] if ok else "×" for a, ok in zip(actual, matches)))
        assert sum(matches) == expected
