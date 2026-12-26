"""Run from the SDK. Pass the output directory, label and Git ref."""
import json
import subprocess as sp
import sys
from pathlib import Path

here = Path(__file__).resolve().parent
dest = Path(sys.argv[1]).resolve()
label, ref = sys.argv[2:]
deps = dest / 'deps'
deps.mkdir(parents=True, exist_ok=True)
build = dest / 'commands.jsonl'
if not build.exists():
    with build.open('w') as f:
        sp.run(['cargo','build','--locked','-p','exact-linux','--features','commands',
                '--bin','exact-linux-commands','--message-format=json'], stdout=f, check=True)
paths = set()
for line in build.read_text().splitlines():
    item = json.loads(line)
    paths.update(item.get('linked_paths', []))
    for file in item.get('filenames', []):
        path = Path(file)
        if path.suffix in ('.rlib','.so'):
            if not (deps / path.name).exists():
                (deps / path.name).symlink_to(path)
            if path.name.startswith('libgtk4-'):
                gtk = str(path)

def read(file):
    return sp.check_output(['git','show',ref+':host/linux/src/desktop/'+file],text=True)

def run(*args):
    sp.run(['rustc','--edition=2021','-O','-Cpanic=abort',*args],check=True)

md = dest/'libexact_markdown.rlib'
run('--crate-name','exact_markdown','--crate-type','rlib','markdown/src/lib.rs','-o',md)
src = dest/label
(src/'desktop').mkdir(exist_ok=True, parents=True)
(src/'desktop/markdown.rs').write_text(read('markdown.rs'))
native = read('native/content.rs')
start = native.index('pub(in crate::desktop) fn replace_text')
end = native.index('\n}',start)+2
(src/'desktop/native.rs').write_text('use gtk4::{prelude::*,TextView};\n'+native[start:end]+'\n')
(src/'desktop.rs').write_bytes((here/'bench.rs').read_bytes())
(src/'bench.rs').write_text('mod desktop;\nfn main(){gtk4::init().unwrap(); desktop::run();}\n')
run(src/'bench.rs','--extern','gtk4='+gtk,'--extern','exact_markdown='+str(md),
    '-L','dependency='+str(deps),*['-L'+p for p in sorted(paths)],'-o',src/'bench')
