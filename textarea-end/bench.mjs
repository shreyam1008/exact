import {browser, engine, visit, open, settled} from './site.mjs';
import {draft} from './draft.mjs';
import assert from 'node:assert/strict';
import {loadavg, uptime} from 'node:os';

const [, , , pairs, ...cases] = process.argv;
const warm = 2, count = 8;

function init() {
  window.times = [];
  window.ResizeObserver = class extends ResizeObserver {
    constructor(callback) {
      super((entries, observer) => {
        const n = entries[0].target, old = n._caret;
        const start = performance.now();
        callback(entries, observer);
        const ms = performance.now() - start;
        if (old && n._caret && old !== n._caret)
          times.push({ms, mirrors:[old.mirror, n._caret.mirror]});
      });
    }
  };
}

async function trial(spec, pair, side) {
  const [app, size, position, shape] = spec.split(':');
  const text = draft(Number(size), shape === 'single');
  assert.equal(text.length, Number(size) * 1024);
  const at = position === 'end' ? text.length : position === 'first' ? 9 : text.length / 2;
  const runs = [];
  await visit(side, app, async (page, field) => {
    await open(page, field, app, text);
    await field.evaluate((n, at) => {
      n.setSelectionRange(at, at);
      n.scrollTop = at === n.value.length ? n.scrollHeight : at === 9 ? 0 : (n.scrollHeight - n.clientHeight) / 2;
    }, at);
    await settled(field);
    for (let i = 0; i < warm + count; ++i) {
      await page.evaluate(() => {
        times.length = 0;
        window.resized = new Promise(done => addEventListener('resize', () => {
          const start = performance.now();
          requestAnimationFrame(() => requestAnimationFrame(() => done(performance.now() - start)));
        }, {once:true}));
      });
      await page.setViewportSize({width:i % 2 ? 720 : 400, height:720});
      const run = await field.evaluate(async (n, {at, text}) => {
        const frame = await resized;
        if (n !== document.activeElement || n.value !== text || n.selectionStart !== at || n.selectionEnd !== at)
          throw Error('Lost focus, text or selection');
        if (times.length !== 1) throw Error(`Expected one resize, got ${times.length}`);
        const {ms, mirrors} = times[0];
        return {ms, frame, copies:mirrors.map(m => m.textContent.length), width:n.clientWidth,
          top:n.scrollTop, gap:n.scrollHeight - n.scrollTop - n.clientHeight};
      }, {at, text});
      const lf = text.indexOf('\n', at);
      const units = position === 'end' && side === 'fix' ? 1 : (lf < 0 ? text.length : lf) + 2;
      assert.equal(run.copies[0], units);
      assert([0, units].includes(run.copies[1]));
      if (position === 'end' && side === 'fix') {
        assert.equal(run.copies[1], 1);
        assert(run.gap < 28);
      }
      if (i >= warm) runs.push(run);
    }
    await page.keyboard.type('q');
    assert(await field.evaluate((n, {at, text}) => n.selectionStart === at + 1 && n.selectionEnd === at + 1 &&
      n.value === text.slice(0, at) + 'q' + text.slice(at), {at, text}));
  }, {init});
  console.log(JSON.stringify({engine, version:browser.version(), spec, pair, side, warm, count, uptime:uptime(), load:loadavg(), runs}));
}

try {
  for (let pair = 0; pair < Number(pairs); ++pair)
    for (const spec of cases)
      for (const side of pair % 2 ? ['fix', 'base'] : ['base', 'fix'])
        await trial(spec, pair, side);
} finally {
  await browser.close();
}
