"""Pass the build directory, core number and optionally 'controls'."""
import csv
import os
import subprocess as sp
import sys
from pathlib import Path

dest = Path(sys.argv[1]).resolve()
cpu = sys.argv[2]
tests = [
    'caret:128', 'caret:256', 'caret:512', 'caret:1024', 'select:512',
    'unicode:512', 'lines:1024', 'blocks:1024', 'plain:1024', 'cross:512', 'type:128',
]
pairs = 4
if sys.argv[3:] == ['controls']:
    tests = ['type:128', 'cross:512', 'type:64', 'type:256', 'plain:1024']
    pairs = 12

out = csv.writer(sys.stdout, lineterminator='\n')
out.writerow(['pair', 'version', 'case', 'repeats', 'sample', 'ns', 'apply_tag', 'remove_tag'])
for pair in range(1, pairs + 1):
    for version in (['before', 'after'] if pair % 2 else ['after', 'before']):
        print(pair, version, os.getloadavg(), file=sys.stderr, flush=True)
        run = sp.run(['xvfb-run', '-a', 'taskset', '-c', cpu, dest / version / 'bench', *tests],
                     env=dict(os.environ, GDK_BACKEND='x11', GSK_RENDERER='cairo', GTK_A11Y='test'),
                     stdout=sp.PIPE, text=True, check=True, timeout=150)
        rows = list(csv.reader(run.stdout.splitlines()))
        assert len(rows) == 9 * len(tests)
        for row in rows:
            if row[0] == 'plain' or version == 'after' and row[0] not in ('type', 'cross'):
                assert row[4:] == ['0', '0'], row
            else:
                assert int(row[4]) == int(row[1]) * 3, row
            out.writerow([pair, version, *row])
        sys.stdout.flush()
