"""Print the paired Rust and browser summaries from replay.sh's output directory."""
import csv
import json
import statistics
import sys
from pathlib import Path

def csv_rows(file):
    return list(csv.reader(Path(file).read_text().splitlines()))

def rust():
    sets = [csv_rows(f'{n}.csv') for n in range(1, 7)]
    print('method case bytes base_us ready_us ratio base_allocs ready_allocs base_bytes ready_bytes')
    for *items, counts in zip(*sets, csv_rows('allocations.csv'), strict=True):
        assert all(row[:3] == counts[:3] for row in items)
        a, b = [statistics.median(float(row[i]) for row in items) for i in [3, 4]]
        print(*counts[:3], f'{a:.3f} {b:.3f} {a/b:.2f}x', *counts[3:])

def web(engine):
    data = [json.loads(row) for row in Path(f'{engine}.jsonl').read_text().splitlines()]
    assert len(data) == 72
    print(engine, data[0]['version'], 'case beforeinput_ms tokens_ms')
    for spec in dict.fromkeys(row['spec'] for row in data):
        readings = []
        for side in ['base', 'ready']:
            samples = [r for r in data if r['spec'] == spec and r['side'] == side]
            assert sorted(r['pair'] for r in samples) == list(range(6))
            assert all(len(r['readings']) == 6 for r in samples)
            readings.append([statistics.median(statistics.mean(t[i] for t in r['readings'])
                                               for r in samples) for i in (0, 1)])
        print(spec, *(f'{a:.2f}->{b:.2f}' for a, b in zip(*readings)))

for key in sys.argv[1:] or ('rust', 'chromium', 'firefox', 'webkit'):
    if key == 'rust':
        rust()
    else:
        web(key)
