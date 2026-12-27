"""Read one or more bench or scroll JSONL files. No third-party packages."""
from collections import defaultdict
from statistics import median
import json
import sys

groups = defaultdict(dict)
for path in sys.argv[1:]:
    for line in open(path, encoding='utf-8'):
        row = json.loads(line)
        key = row['engine'], row.get('spec', 'scroll')
        entry = row['pair'], row['side']
        assert entry not in groups[key]
        groups[key][entry] = row

for (engine, case), pages in sorted(groups.items()):
    pairs = len(pages) // 2
    assert set(pages) == {(i, side) for i in range(pairs) for side in ('base', 'fix')}
    loads = [r['load'][0] for r in pages.values()]
    result = dict(engine=engine, case=case, pairs=pairs, load=[min(loads), max(loads)])
    for side in ['base', 'fix']:
        sample = [pages[i, side] for i in range(pairs)]
        if case == 'scroll':
            result[side] = {'us':1000 * median(median(p['times']) for p in sample)}
            continue
        assert all(len(p['runs']) == 8 and p['warm'] == 2 for p in sample)
        fields = {}
        for col in ('ms', 'frame'):
            values = [median(r[col] for r in p['runs']) for p in sample]
            fields[col] = round(median(values), 4)
            fields[col+'Range'] = [round(min(values), 4), round(max(values), 4)]
        fields['units'] = sorted(set(tuple(r['copies']) for p in sample for r in p['runs']))
        fields['maxGap'] = max(r['gap'] for p in sample for r in p['runs'])
        result[side] = fields
    if case != 'scroll':
        offsets = []
        for i in range(pairs):
            for a, b in zip(pages[i,'base']['runs'], pages[i,'fix']['runs']):
                assert a['width'] == b['width']
                offsets.append(abs(a['top'] - b['top']))
        result['maxDelta'] = max(offsets)
    print(json.dumps(result))
