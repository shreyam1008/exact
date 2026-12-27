"""Run at the SDK root, with the same Rust toolchain as Cargo."""
import json
from pathlib import Path
import subprocess as sp
import sys

here = Path(__file__).resolve().parent
out = Path(sys.argv[1]).resolve()
out.mkdir(parents=True, exist_ok=True)
sp.run(["contract", "build", here / "app.contract", "--target", "linux",
        "-o", out / "survey.plan"], check=True)
for mode in ["wrap", "plain"]:
    cmd = ["cargo", "build", "--locked", "--lib", "--release", "-p", "exact-linux",
           "--message-format=json"]
    if mode == "wrap":
        cmd += ["--features", "bitmap-wrap"]
    deps, dirs = {}, set()
    for row in sp.check_output(cmd, text=True).splitlines():
        item = json.loads(row)
        for path in item.get("filenames", []):
            dirs.add(Path(path).parent)
            if path.endswith(".rlib"):
                deps[item["target"]["name"]] = path
    args = ["rustc", "--edition=2021", "-O", "-Clto=thin", "-Cpanic=abort"]
    for directory in sorted(dirs):
        args += ["-L", f"dependency={directory}"]
    for name in ["exact_plan", "exact_linux"]:
        args += ["--extern", f"{name}={deps[name]}"]
    sp.run([*args, here / "reader.rs", "-o", out / mode], check=True)
