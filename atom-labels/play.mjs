import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { loadavg, uptime } from 'node:os';
import { resolve } from 'node:path';
const sdk = process.env.EXACT_ROOT;
const drivers = await import(`${sdk}/node_modules/playwright-core/index.mjs`);
const { serveStatic } = await import(`${sdk}/web/serve/serve.mjs`);
const [engine, pairs, ...cases] = process.argv.slice(2);
const sides = (process.env.SIDES || 'base,change').split(',');
const browser = await drivers[engine].launch(engine === 'chromium' && process.env.CHROME
  ? { executablePath: process.env.CHROME } : {});
const keys = Number(process.env.KEYS || 6);
async function trial(spec, pair, side) {
  const [kind, n] = spec.split(':');
  const count = Number(n);
  const format = kind === 'marked' ? '**1**' : '1';
  const link = `[${format}](${kind === 'other' ? 'note' : 'cite'}:a)`;
  const source = (link + (kind === 'split' ? '\n\n' : ' ')).repeat(count) + 'End';
  const expected = kind === 'other' ? 0 : count;
  const path = resolve(side, 'citations');
  const server = createServer((req, res) => serveStatic(path, req, res));
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const page = await browser.newPage({ viewport: {width: 960, height: 640} });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.addInitScript(() => {
      const instantiate = WebAssembly.instantiate;
      WebAssembly.instantiate = async (...args) => {
        const obj = await instantiate(...args);
        const api = obj.instance?.exports;
        if (!api?.tokens) return obj;
        return { instance: { exports: { ...api, tokens(...args) {
          const start = performance.now();
          const reply = api.tokens(...args);
          if (window.trial) window.trial.tokens.push(performance.now() - start);
          return reply;
        } } } };
      };
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    const editor = page.locator('[contenteditable="plaintext-only"]');
    await editor.evaluate(async (n, [source, expected]) => {
      window.settle = () => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));
      n.focus();
      n.value = source;
      n.dispatchEvent(new Event('input', {bubbles: true}));
      n.setSelectionRange(source.length,source.length);
      await settle();
      window.check = value => {
        if (n.value !== value || n.selectionStart !== value.length || n.selectionEnd !== value.length ||
            document.activeElement !== n) throw Error(`field ${n.value.length}/${value.length}, selection ${n.selectionStart}/${n.selectionEnd}`);
        const pills = n.querySelectorAll('[data-exact-atom]');
        if (pills.length !== expected || [...pills].some(p => p.textContent !== '1' || p.contentEditable !== 'false'))
          throw Error(`pills ${pills.length}/${expected}`);
      };
      check(source);
      window.source = source;
      window.addEventListener('beforeinput', e => {
        if (e.target === n && e.inputType === 'insertText')
          window.trial = {trusted:e.isTrusted, tokens:[], inputs:0, start:performance.now()};
      },true);
      n.addEventListener('input', () => { if (window.trial) trial.inputs++; });
      window.addEventListener('beforeinput', e => {
        if (window.trial) trial.handler = performance.now() - trial.start;
      });
    }, [source,expected]);
    const readings = [];
    for (let i = 0; i < 2 + keys; ++i) {
      await page.keyboard.press('x');
      const r = await editor.evaluate(async () => {
        await settle();
        check(source+'x');
        const r = window.trial;
        window.trial = null;
        return r;
      });
      assert(r?.trusted && r.inputs === 1 && r.tokens.length === 1 && r.handler >= 0, JSON.stringify(r));
      if (i >= 2) readings.push([r.handler, r.tokens[0]]);
      await page.keyboard.press('Control+z');
      await editor.evaluate(async () => { await settle(); check(source); });
    }
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({engine,version:browser.version(),spec,pair,side,bytes:source.length,uptime:uptime(),load:loadavg(),readings}));
  } finally {
    await page.close();
    server.close();
  }
}
try {
  for (let i = 0; i < Number(pairs); ++i)
    for (const spec of cases)
      for (const side of i%2 ? [...sides].reverse() : sides) await trial(spec,i,side);
} finally {
  await browser.close();
}
