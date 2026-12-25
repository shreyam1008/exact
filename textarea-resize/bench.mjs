// Run from a folder containing base/ and fix/ publications of the same apps.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {loadavg, uptime} from 'node:os';
import {resolve} from 'node:path';

const sdk = process.env.EXACT_ROOT;
const drivers = await import(`${sdk}/node_modules/playwright-core/index.mjs`);
const {serveStatic} = await import(`${sdk}/web/serve/serve.mjs`);
const [engine, pairs, ...cases] = process.argv.slice(2);
const browser = await drivers[engine].launch(
  engine === 'chromium' && process.env.CHROME ? {executablePath: process.env.CHROME} : {},
);
const sides = (process.env.SIDES ?? 'base,fix').split(',');
const warm = 2, count = 8;
const line = 'Visit the north bank before dusk. Check the water level against the same post. Photograph the stake before moving it.\n\n';
const sample = 'North bank field survey\n\n' + line.repeat(9000);
const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  return (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
};

async function trial(spec, side, pair) {
  const [app, size, position, shape = 'paragraphs'] = spec.split(':');
  const input = shape === 'survey' ? readFileSync('survey-256k.txt', 'utf8') :
    shape === 'single' ? sample.replaceAll('\n', ' ') : sample;
  const value = input.slice(0, Number(size) * 1024);
  assert.equal(value.length, Number(size) * 1024);
  const at = position === 'end' ? value.length : position === 'middle' ? value.length / 2 : 9;
  const root = resolve(side, app);
  const server = createServer((req, res) => serveStatic(root, req, res));
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const page = await browser.newPage({viewport: {width: 720, height: 720}});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.addInitScript(() => {
      window.times = [];
      const Native = ResizeObserver;
      window.ResizeObserver = class extends Native {
        constructor(callback) {
          super((entries, observer) => {
            const field = entries[0].target, before = field._caret;
            const start = performance.now();
            callback(entries, observer);
            const ms = performance.now() - start;
            if (before && before !== field._caret && before.mirror.firstChild) {
              times.push({ms, units: [before, field._caret].map(v => v.mirror.textContent.length)});
            }
          });
        }
      };
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    const field = page.locator('textarea');
    await field.evaluate(async (n, {value, at}) => {
      n.value = value;
      n.dispatchEvent(new Event('input', {bubbles: true}));
      n.focus();
      n.setSelectionRange(at, at);
      n.scrollTop = at === value.length ? n.scrollHeight : at > 9 ? n.scrollHeight / 2 : 0;
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
      if (getComputedStyle(n).whiteSpace !== 'pre-wrap' || !n._caret) throw Error('Expected focused pre-wrap');
    }, {value, at});
    const runs = [];
    for (let i = 0; i < warm + count; ++i) {
      await page.evaluate(() => {
        times.length = 0;
        window.resized = new Promise(done => addEventListener('resize', () => {
          const start = performance.now();
          requestAnimationFrame(() => requestAnimationFrame(() => done(performance.now() - start)));
        }, {once: true}));
      });
      await page.setViewportSize({width: i % 2 ? 720 : 400, height: 720});
      const timing = await field.evaluate(async (n, {at, value}) => {
        const frame = await resized;
        if (document.activeElement !== n || n.value !== value || n.selectionStart !== at || n.selectionEnd !== at)
          throw Error('Focus, selection or draft changed');
        if (times.length !== 1) throw Error(`Expected one measurement, got ${JSON.stringify(times)}`);
        return {...times[0], frame, scroll: n.scrollTop, width: n.clientWidth};
      }, {at, value});
      const lf = value.indexOf('\n', at);
      const units = side === 'base' || lf < 0 ? value.length + 1 : lf + 3;
      assert.equal(timing.units[0], units);
      if (side === 'base' || position !== 'middle') assert.equal(timing.units[1], units);
      else assert([0, units].includes(timing.units[1]));
      if (i >= warm) runs.push(timing);
    }
    await page.keyboard.type('q');
    assert(await field.evaluate((n, {value, at}) =>
      n.value === value.slice(0, at) + 'q' + value.slice(at) &&
      n.selectionStart === at + 1 && n.selectionEnd === at + 1, {value, at}));
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({engine, version: browser.version(), spec, side, pair, at, warm, count,
      ms: median(runs.map(t => t.ms)), frame: median(runs.map(t => t.frame)),
      units: runs[0].units[0], uptime: uptime(), load: loadavg(), runs}));
  } finally {
    await page.close();
    server.close();
  }
}

try {
  for (let i = 0; i < Number(pairs); ++i)
    for (const spec of cases)
      for (const side of i % 2 ? [...sides].reverse() : sides)
        await trial(spec, side, i);
} finally {
  await browser.close();
}
