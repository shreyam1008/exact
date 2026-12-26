"""Remeasure the six Android screen crops in the evidence directory with Pillow."""
import csv
from pathlib import Path

from PIL import ImageOps

from ink import labels, measure


def csv_rows(name):
    with Path(name).open() as src:
        return list(csv.DictReader(src))


def identical(a, b):
    return a.size == b.size and a.tobytes() == b.tobytes()


def first_line_width(im):
    # labels() trimmed the margins, so the first white row separates the lines.
    ink = ImageOps.invert(im.getchannel("R"))
    gap = ink.getprojection()[1].index(0)
    left, _, right, _ = ink.crop((0, 0, ink.width, gap)).getbbox()
    return right - left


expected = csv_rows("labels.csv")
framework = csv_rows("framework.csv")
assert len(expected) == 66 and len(framework) == 18
for style in ("upright", "italic"):
    screens = {}
    for side in ("before", "after", "ordinary"):
        stem = side if style == "upright" else side + "-italic"
        crops = [im for text, im in labels(stem + ".png", side + ".json")
                 if text in ("North pier", "Next stop: the riverside market")]
        rows = [r for r in expected if r["style"] == style and r["build"] == side]
        assert len(crops) == len(rows) == 11
        for im, row in zip(crops, rows):
            assert measure(im) == [int(row[k]) for k in ("width", "height", "ink", "crc")]
        screens[side] = crops
    before, after, ordinary = (screens[s] for s in ("before", "after", "ordinary"))
    assert all(identical(before[i], before[3]) for i in (0, 1, 2))
    assert identical(before[5], before[6])
    assert [100 * i for i, (a, b) in enumerate(zip(before[:9], after[:9]), 1)
            if identical(a, b)] == [400, 500, 700, 800, 900]
    for side, total in (("before", 5), ("after", 9)):
        values = [measure(im)[2] for im in screens[side]]
        matches = [ink == measure(im)[2] for ink, im in zip(values, ordinary)]
        assert len(set(values[:9])) == sum(matches[:9]) == total
        assert sum(matches[9:]) == (0 if side == "before" else 2)
        print(style, side, "ink matches:", sum(matches[:9]), "of 9,", sum(matches[9:]), "of 2 wrapped")
    refs = [int(r["ink"]) for r in framework if r["style"] == style]
    assert len(refs) == 9
    errors = [abs(measure(im)[2] / ref - 1) for im, ref in zip(after, refs)]
    print(style, "largest relative ink difference vs drawText:", f"{max(errors):.3%}")
    if style == "upright":
        widths = [first_line_width(im[9]) for im in (before, after, ordinary)]
        assert widths[0] < 500 < widths[1] and abs(widths[1] - widths[2]) < 5
        print("First line at 200 (px), before, after, ordinary:", *widths)
