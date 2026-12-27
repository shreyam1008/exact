"""Compare two versions of each_line. Run in the SDK with the patch applied."""
from pathlib import Path
import json
import os
import subprocess as sp
import sys

here = Path(__file__).resolve().parent
out = Path(sys.argv[1]).resolve()
out.mkdir(exist_ok=True, parents=True)
base = sys.argv[2]
path = "host/linux/src/font.rs"
source = Path(path).read_text()
old = sp.check_output(["git", "show", f"{base}:{path}"], text=True)
assert old != source
facts = Path("engine/core-engine/src/terminal_companion/facts.rs").read_text()
assert r"text.split(move |c| breaks && c == '\n')" in facts


def implementation(code, name, count=False):
    code = code[code.index("pub(crate) fn each_line("):code.index("/// The measurement layout")]
    code = code.replace("fn each_line(", "fn " + name + "(")
    if count:
        # For preserved text the hard-line splitter returns each slice unchanged.
        code = code.replace("fn " + name + "(", "fn count_" + name + "(n: &std::cell::Cell<usize>,")
        code = code.replace("ParagraphFacts::lines(text, white_space)",
                            r"text.split(|c| { n.set(n.get()+1); c == '\n' })")
        step = "for (i, c) in part.char_indices() {"
        assert step in code
        code = code.replace(step, step + "n.set(n.get()+1);")
    return code


driver = out / "compare.rs"
driver.write_text("\n".join([
    "use exact_scene::text::WhiteSpace; use exact_core_engine::ParagraphFacts;",
    'const BREAKS_WORDS: bool = cfg!(feature = "bitmap-wrap");',
    source[source.index("mod table {"):source.index("// Scene values")],
    source[source.index("/// Index into"):source.index("pub(crate) fn each_line(")],
    implementation(old, "base"), implementation(source, "patch"),
    implementation(old, "base", True), implementation(source, "patch", True),
    (here / "lines.rs").read_text(),
]))
deps, dirs = {}, set()
cmd = ["cargo", "build", "--features", "bitmap-wrap", "--locked", "--lib", "--release",
       "-p", "exact-linux", "--message-format=json"]
for line in sp.check_output(cmd, text=True).splitlines():
    item = json.loads(line)
    if "out_dir" in item and (Path(item["out_dir"]) / "glyphs.rs").exists():
        os.environ["OUT_DIR"] = item["out_dir"]
    for filename in item.get("filenames", []):
        dirs.add(Path(filename).parent)
        if filename.endswith(".rlib"):
            deps[item["target"]["name"]] = filename
args = ["rustc", "--edition=2021", "-O", "-Cpanic=abort", "-Clto=thin"]
for directory in sorted(dirs):
    args.extend(["-L", f"dependency={directory}"])
for name in ["exact_core_engine", "exact_scene", "exact_text"]:
    args.extend(["--extern", f"{name}={deps[name]}"])
for mode, flags in [("plain", []), ("wrap", ["--cfg", 'feature="bitmap-wrap"'])]:
    sp.run([*args, *flags, driver, "-o", out / mode], check=True)
    sp.run([out / mode], check=True)
