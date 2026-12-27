"""Alternate fresh reader processes. Pass base and patch build folders, then output.
Optionally pass a Linux plan with editor, mode, reader and a draft state.
"""
from pathlib import Path
import csv
import os
from statistics import median
import subprocess
import sys

base, patch, out = map(Path, sys.argv[1:4])
out.mkdir(parents=True, exist_ok=True)
plan = base / "survey.plan"
assert plan.read_bytes() == (patch / "survey.plan").read_bytes()
cases = [(mode, plan, shape, size)
         for mode in ["plain", "wrap"]
         for shape, size in [("flow", 16384), ("flow", 262144), ("flow", 1048576),
                             ("lf", 1048576), ("unicode", 262144)]]
if len(sys.argv) > 4:
    cases.extend(("wrap", Path(sys.argv[4]), shape, size)
                 for shape, size in [("flow", 16384), ("flow", 262144), ("flow", 1048576),
                                     ("lf", 1048576), ("unicode", 262144), ("word", 1048576)])
rounds = int(os.environ.get("PAIRS", 6))
with (out / "samples.csv").open("w") as data, (out / "medians.csv").open("w") as summary:
    rows = csv.writer(data, lineterminator="\n")
    table = csv.writer(summary, lineterminator="\n")
    rows.writerow("plan,build,feature,run,shape,bytes,band,index,open_ns,frame_ns,offset,maximum,digest".split(","))
    table.writerow("plan,feature,shape,bytes,band,base_us,patch_us".split(","))
    for mode, source, shape, size in cases:
        bands = ("open", "first", "middle", "last")
        times = {build: {b: [] for b in bands} for build in (base, patch)}
        expected = None
        for i in range(rounds):
            for folder in ((patch, base) if i % 2 else (base, patch)):
                args = [folder / mode, source, shape, str(size)]
                frames = list(csv.reader(subprocess.check_output(args, text=True).splitlines()))
                assert len(frames) == 90
                actual = [f[:4] + f[6:] for f in frames]
                if expected is None:
                    expected = actual
                assert actual == expected, (source, mode, shape, size, i)
                for f in frames:
                    rows.writerow([source.stem, "base" if folder == base else "patch", mode, i, *f])
                t = times[folder]
                t["open"].append(int(frames[0][4]))
                for band in bands[1:]:
                    t[band].append(median(int(f[5]) for f in frames if f[2] == band))
        for band in bands:
            a, b = (median(times[k][band]) / 1000 for k in (base, patch))
            table.writerow([source.stem, mode, shape, frames[0][1], band, f"{a:.3f}", f"{b:.3f}"])
            print(source.stem, mode, shape, size, band, f"{a:.2f} -> {b:.2f} us", flush=True)
