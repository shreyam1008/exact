"""Report the two medians, retaining all runs, including slower cases."""
import csv
import json
import sys
from collections import defaultdict
from statistics import mean, median

sides = ("base", "change")


def read_csv(path):
    with open(path) as f:
        return {case: (int(size), int(x), int(y)) for case, size, x, y in csv.reader(f)}


def native():
    calls = [read_csv(f"{side}/allocations.csv") for side in sides]
    runs = [[read_csv(f"{side}/{i}.csv") for i in range(6)] for side in sides]
    print(f"{'case':24} {'bytes':>8}  {'µs per call':>17}  {'allocations':>16}  {'requested bytes':>20}")
    for name, (size, _, _) in calls[0].items():
        assert calls[1][name][0] == size
        times = [median(run[name][1] for run in group) / 1000 for group in runs]
        before, after = [side[name] for side in calls]
        print(f"{name:24} {size:8}  {times[0]:8.2f} {times[1]:8.2f}  "
              f"{before[1]:8} {after[1]:7}  {before[2]:10} {after[2]:9}")


def browser(path):
    runs = defaultdict(dict)
    with open(path) as f:
        for line in f:
            row = json.loads(line)
            name = row["spec"]
            editing = name.endswith((":enter", ":bold"))
            times = [s["key"] if editing else s["events"][0][1] for s in row["samples"]]
            runs[name, row["side"]][row["pair"]] = mean(times)
    print(f"{'case':24} {'ms per event':>17}")
    for name, side in runs:
        if side == "base":
            groups = [runs[name, tag] for tag in sides]
            assert groups[0].keys() == groups[1].keys()
            print(f"{name:24} " + " ".join(f"{median(g.values()):8.3f}" for g in groups))


if __name__ == "__main__":
    if len(sys.argv) > 1:
        browser(sys.argv[1])
    else:
        native()
