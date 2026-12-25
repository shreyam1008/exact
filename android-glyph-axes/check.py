"""Recompute the counts from the two unscaled Android screenshots."""
import hashlib
import json
from pathlib import Path
from PIL import Image
from ink import box, changed_pixels, ink

here = Path(__file__).resolve().parent
rows = json.loads((here / "observations.json").read_text())["static"]["start"]
images = [Image.open(here / name).convert("RGB") for name in ("before.png", "after.png")]
assert [hashlib.sha256(im.tobytes()).hexdigest()[:12] for im in images] == rows["cropDigest"]
assert changed_pixels(*images) == rows["differentPixels"]
for row in rows["ink"]:
    # The screenshots start 132 pixels below the top of the display.
    bounds = row["bounds"]
    counts = [ink(im, bounds, top=132) for im in images]
    changed = changed_pixels(*(im.crop(box(bounds, top=132)) for im in images))
    assert counts == row["pixels"] and changed == row["differentPixels"]
    print(row["label"], bounds, *counts, changed, sep="\t")
