"""From the Exact checkout: python3 /path/to/catalog.py. No Android device needed."""
import json
import subprocess as sp
import tempfile
from pathlib import Path

args = ["cargo", "test", "--locked", "-p", "exact-text-android", "--test", "shaper_parity",
        "--no-run", "--message-format=json"]
artifacts = [json.loads(line) for line in sp.check_output(args, text=True).splitlines()]
deps = {item["target"]["name"]: item["filenames"][0] for item in artifacts
        if item["reason"] == "compiler-artifact" and item["filenames"][0].endswith(".rlib")}
with tempfile.TemporaryDirectory() as tmp:
    exe = Path(tmp) / "catalog"
    cmd = ["rustc", "--edition=2021", "--test", Path(__file__).with_suffix(".rs"), "-o", exe]
    for folder in sorted({Path(lib).parent for lib in deps.values()}):
        cmd.extend(["-L", "dependency=" + str(folder)])
    for name in ["exact_layout", "exact_text_android"]:
        cmd.extend(["--extern", name + "=" + deps[name]])
    sp.run(cmd, check=True)
    sp.run([exe], check=True)
