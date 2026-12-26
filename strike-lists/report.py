"""Run in OUT. Each process (Rust) or fresh page (browser) has equal weight."""
import csv
import json
import sys
from collections import defaultdict
from pathlib import Path
from statistics import median


def pair(label, old, new, scale=1):
    a, b = (median(v) / scale for v in (old, new))
    print(f"{label:<28} {a:9.4f} -> {b:9.4f}   {a/b:.2f}x" if b else f"{label:<28} {a:.4f} -> 0")


def rust():
    runs = defaultdict(lambda: ([], []))
    for i in range(1, 7):
        with Path(f"{i}.csv").open() as source:
            for action, kind, n, size, a, b in csv.reader(source):
                x, y = runs[action, kind, n, size]
                x.append(float(a))
                y.append(float(b))
    for label, (x, y) in runs.items():
        assert len(x) == len(y) == 6
        pair(" ".join(label[:3]), x, y, 1_000_000)


def browser(path):
    runs = defaultdict(dict)
    for line in Path(path).read_text().splitlines():
        row = json.loads(line)
        for metric in ("key", "wasm"):
            samples = row["samples"]
            if metric == "wasm":
                values = [v for s in samples for v in s[metric]]
                if not values:
                    continue
            else:
                values = [s[metric] for s in samples]
            assert len(samples) == len(values)
            key = (row["pair"], row["side"])
            batch = runs[row["spec"], metric]
            assert key not in batch
            batch[key] = median(values)
    print(row["engine"], row["version"], path, "ms")
    for (spec, metric), batch in runs.items():
        assert len(batch) % 2 == 0
        pair(f"{spec} {metric}", *([batch[i, side] for i in range(len(batch)//2)] for side in ("base", "ready")))


if __name__ == "__main__":
    rust()
    for path in sys.argv[1:]:
        browser(path)
