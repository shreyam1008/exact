// From Exact's root: CHROME=/path/to/chrome node replay.mjs /path/to/dist
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const { chromium } = createRequire(resolve('package.json'))('playwright-core');
const html = readFileSync(resolve(process.argv[2], 'index.html'));
const browser = await chromium.launch({ executablePath: process.env.CHROME });
const site = createServer((req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'require-corp',
  }).end(html);
});
await new Promise(done => site.listen(0, '127.0.0.1', done));
try {
  for (const units of [4096, 262144, 1048576]) {
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${site.address().port}/`);
    const field = page.getByTestId('editor');
    const toggle = page.getByTestId('switch');
    const row = 'Gate 3: 52 cm at the weir. 🌊 नमस्ते 42\n';
    const note = row.repeat(Math.ceil(units / row.length)).slice(0, units);
    // Load the other note and switch back before laying out a large textarea.
    await field.evaluate((n, text) => {
      const button = document.querySelector('button');
      button.click();
      n.value = text;
      n.dispatchEvent(new Event('input', { bubbles: true }));
      button.click();
    }, note);
    await field.focus();
    await field.evaluate(n => {
      let start;
      window.times = [];
      n.addEventListener('input', () => start = performance.now(), true);
      n.addEventListener('input', e => {
        if (e.isTrusted) times.push(performance.now() - start);
      });
    });
    const keys = 'x'.repeat(46);
    await page.keyboard.type(keys);
    const times = await page.evaluate(() => window.times);
    assert.equal(times.length, keys.length);
    assert.equal(await field.inputValue(), keys);
    assert.equal(await page.getByTestId('count').innerText(), `${keys.length} / ${units}`);
    // Count encodings on one more key, separately from the timing run.
    await page.evaluate(size => {
      const stringify = JSON.stringify;
      window.encodings = 0;
      JSON.stringify = (v, ...args) => {
        if (typeof v === 'string' && v.length === size) window.encodings++;
        return stringify(v, ...args);
      };
    }, units);
    await page.keyboard.press('y');
    const count = await page.evaluate(() => window.encodings);
    assert.ok(await toggle.evaluate((button, text) => {
      button.click();
      const same = document.querySelector('textarea').value === text;
      button.click();
      return same;
    }, note));
    await page.reload();
    assert.equal(await field.inputValue(), keys + 'y');
    await toggle.click();
    assert.ok((await field.inputValue()) === (units <= 65534 ? note : ''));
    const ms = times.slice(6).sort((a,b) => a-b);
    console.log(JSON.stringify({ browser: browser.version(), units, encodings: count,
      medianMs: (ms[19] + ms[20]) / 2 }));
    await page.close();
  }
} finally {
  await browser.close();
  site.close();
}
