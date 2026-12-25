// node summary.mjs chromium.jsonl firefox.jsonl webkit.jsonl
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
function median(values) {
  values.sort((a, b) => a - b);
  const i = values.length >> 1;
  return Number(((values[i] + values[values.length - 1 - i]) / 2).toFixed(3));
}
const report = {};
for (const file of process.argv.slice(2)) {
  const rows = readFileSync(file, 'utf8').trim().split('\n').map(s => JSON.parse(s));
  const {engine, version, warm, count} = rows[0];
  assert(rows.every(r => r.engine === engine && r.version === version && r.warm === warm && r.count === count));
  const load = rows.map(r => r.load[0]);
  const cases = {};
  report[engine] = {version, warm, count, load1: [Math.min(...load), Math.max(...load)], cases};
  for (const spec of new Set(rows.map(r => r.spec))) {
    const trials = rows.filter(r => r.spec === spec);
    const base = trials.filter(r => r.side === 'base');
    const patch = trials.filter(r => r.side !== 'base');
    assert.equal(base.length, patch.length);
    const scroll = [];
    for (const [i, a] of base.entries()) {
      const b = patch[i];
      assert.equal(a.pair, b.pair);
      assert.equal(a.at, b.at);
      assert.equal(a.runs.length, count);
      for (const [j, r] of a.runs.entries()) {
        assert.equal(r.width, b.runs[j].width);
        scroll.push(Math.abs(r.scroll - b.runs[j].scroll));
      }
    }
    const pair = key => [base, patch].map(group => median(group.map(r => r[key])));
    cases[spec] = {
      pairs: base.length, callbackMs: pair('ms'), twoFramesMs: pair('frame'),
      units: pair('units'), maxScrollDelta: Math.max(...scroll),
      samplesMs: [base, patch].map(group => group.map(r => Number(r.ms.toFixed(3)))),
    };
  }
}
console.log(JSON.stringify(report, null, 2));
