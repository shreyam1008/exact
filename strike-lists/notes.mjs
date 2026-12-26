// Run in the directory containing base/notes and ready/notes. See replay.sh.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { loadavg, uptime } from 'node:os';
import { resolve } from 'node:path';
const sdk = process.env.EXACT_ROOT;
const { serveStatic } = await import(`${sdk}/web/serve/serve.mjs`);
const [engine, pairs = '4', ...specs] = process.argv.slice(2);
const driver = (await import(`${sdk}/node_modules/playwright-core/index.mjs`))[engine];
const browser = await driver.launch(engine === 'chromium' && process.env.CHROME
  ? { executablePath: process.env.CHROME } : {});
const sides = (process.env.SIDES || 'base,ready').split(',');
const warm = Number(process.env.WARM || 3), count = Number(process.env.COUNT || 9);

async function run(side, spec, pair) {
  const [name, n] = spec.split(':');
  const row = {
    plain: 'Gate 3: 52 cm', marked: '**Gate** `52` cm', tilde: '~**Gate** `52` cm',
    italic: '**Gate** `52` cm', unicode: '🌱 `~` Café~', other: 'Gate 3: 52 cm',
  }[name];
  const prefix = name === 'other' ? '' : '- [x] ';
  const marker = name === 'italic' ? '*' : '~~';
  const text = Array(+n).fill(prefix + row).join('\n');
  const expected = Array(+n).fill(prefix + marker + row.replace(/^~|~$/g, '\\~') + marker).join('\n');
  assert(row && Buffer.byteLength(text) + 6 < 131072);
  const root = resolve(side, 'notes');
  const server = createServer((req, res) => serveStatic(root, req, res));
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const page = await browser.newPage({ viewport: { width: 1040, height: 760 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    if (!process.env.UNWRAPPED) await page.addInitScript(() => {
      const instantiate = WebAssembly.instantiate;
      WebAssembly.instantiate = async (...args) => {
        const obj = await instantiate(...args);
        const api = obj.instance.exports;
        if (!api.edit) return obj;
        return { ...obj, instance: { exports: { ...api, edit(...args) {
          const t = performance.now();
          const reply = api.edit(...args);
          if (window.sample) sample.wasm.push(performance.now() - t);
          return reply;
        } } } };
      };
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    const field = page.getByTestId('body');
    await field.evaluate(async (el, text) => {
      if (!el.hasAttribute('data-exact-editor')) throw Error('Not the Markdown editor');
      el.focus();
      el.value = text;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      window.settle = () => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));
      await settle();
      window.addEventListener('keydown', e => {
        if (!['x', 'i'].includes(e.key.toLowerCase())) return;
        window.sample = { start: performance.now(), trusted: e.isTrusted, wasm: [], inputs: 0 };
      }, true);
      window.addEventListener('keydown', e => {
        if (window.sample) {
          sample.key = performance.now() - sample.start;
          sample.handled = e.defaultPrevented;
        }
      });
      el.addEventListener('input', () => { if (window.sample) sample.inputs++; });
    }, text);
    const samples = [];
    for (let i = 0; i < count + warm; i++) {
      await field.evaluate(async el => { el.select(); await settle(); });
      await page.keyboard.press(name === 'italic' ? 'Control+i' : 'Control+Shift+x');
      const result = await field.evaluate(async (el, expected) => {
        await settle();
        const s = window.sample;
        window.sample = null;
        if (!s || el.value !== expected || document.activeElement !== el)
          throw Error(JSON.stringify([s, el.value.length, el.value.slice(0, 88), expected.slice(0, 88)]));
        delete s.start;
        s.selection = [el.selectionStart, el.selectionEnd];
        return s;
      }, expected);
      assert(result.handled && result.trusted && result.inputs >= 1, JSON.stringify(result));
      assert.equal(result.wasm.length, process.env.UNWRAPPED ? 0 : 1);
      assert.deepEqual(result.selection, [prefix.length + marker.length + Number(name === 'tilde'), expected.length - marker.length]);
      await page.keyboard.press('Control+z');
      assert(await field.inputValue() === text, 'one undo must restore all rows');
      if (i >= warm) samples.push(result);
    }
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ side, engine, version: browser.version(), pair, spec, bytes: Buffer.byteLength(text),
      warm, uptime: uptime(), load: loadavg(), samples }));
  } finally {
    await page.close();
    server.close();
  }
}
try {
  for (let p = 0; p < +pairs; p++)
    for (const spec of specs)
      for (const side of p % 2 ? [...sides].reverse() : sides) await run(side, spec, p);
} finally {
  await browser.close();
}
