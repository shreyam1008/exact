// From the output directory, with EXACT_ROOT pointing at the SDK checkout.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { cpus, loadavg, release } from 'node:os';
import { brotliCompressSync } from 'node:zlib';

const browsers = createRequire(`${process.env.EXACT_ROOT}/package.json`)('playwright-core');
const sites = ['stock-bare', 'stock-fixed', 'stock-duplicate', 'patch-optional'];
const mode = process.argv[2] || 'check';
if (mode === 'profile' && process.argv.length > 3) sites.splice(0, sites.length, ...process.argv.slice(3));
const pages = new Map(sites.map(site => [`/${site}`, readFileSync(`${site}/site/index.html`)]));
const log = item => console.log(JSON.stringify(item));
const server = createServer((request, response) => {
  const page = pages.get(request.url);
  response.writeHead(page ? 200 : 404, { 'Content-Type': 'text/html; charset=utf-8' });
  response.end(page);
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = site => `http://127.0.0.1:${server.address().port}/${site}`;

async function check(browser, engine, width) {
  const top = {};
  for (const site of sites) {
    const page = await browser.newPage({
      viewport: { width, height: 754 }, colorScheme: width === 393 ? 'light' : 'dark',
    });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(url(site));
    const field = page.locator('input');
    await field.focus();
    await field.evaluate(node => { window.original = node; });
    const stages = {};
    async function read(stage, value) {
      const state = await field.evaluate(node => {
        const header = document.querySelector('header');
        return {
          value: node.value, same: node === window.original, focus: node === document.activeElement,
          selection: [node.selectionStart, node.selectionEnd], top: node.getBoundingClientRect().top,
          label: node.closest('[role=list]')?.getAttribute('aria-labelledby') ?? null,
          header: header?.id ?? null, title: header?.textContent ?? null,
        };
      });
      stages[stage] = state;
      const replaced = site === 'stock-duplicate' && stage !== 'empty';
      const shown = site === 'stock-fixed' || (site !== 'stock-bare' && value !== '');
      assert.equal(state.value, value);
      assert.equal(state.same, !replaced);
      assert.equal(state.focus, !replaced);
      assert.equal(state.title, shown ? 'Deck details' : null);
      assert.equal(Boolean(state.header), shown);
      assert.equal(state.label, state.header);
      if (site === 'patch-optional') assert.equal(state.top, top[shown ? 'stock-fixed' : 'stock-bare']);
      if (engine === 'chromium' && width === 393) {
        await page.screenshot({ path: `${site}-${stage}.png`, clip: { x: 0, y: 0, width, height: 112 } });
      }
      return state;
    }
    top[site] = (await read('empty', '')).top;
    await page.keyboard.type('ab');
    await read('typed', site === 'stock-duplicate' ? 'a' : 'ab');
    const clear = async () => {
      await page.keyboard.press('Control+a');
      await page.keyboard.press('Backspace');
    };
    if (site !== 'stock-duplicate') {
      await clear();
      await read('cleared', '');
      await page.keyboard.press('Control+z');
      await read('undo', 'ab');
      if (engine === 'chromium') {
        await clear();
        const cdp = await page.context().newCDPSession(page);
        for (const [text, start, end] of [['にほ', 2, 2], ['にほん', 1, 3]]) {
          await cdp.send('Input.imeSetComposition', { text, selectionStart: start, selectionEnd: end });
          assert.deepEqual((await read(`marked${end}`, text)).selection, [start, end]);
        }
        await cdp.send('Input.insertText', { text: '日本' });
        await read('committed', '日本');
        await clear();
        await read('emptyAgain', '');
        await page.keyboard.press('Control+z');
        await read('restored', '日本');
      }
    }
    assert.deepEqual(errors, []);
    log({ engine, version: browser.version(), width, site, stages });
    await page.close();
  }
}

async function profile(browser) {
  const edits = 120, rounds = 10, warmups = 2;
  const page = await browser.newPage({ viewport: { width: 393, height: 754 } });
  page.on('pageerror', error => { throw error; });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const metrics = async () => Object.fromEntries(
    (await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value])
  );
  log({ chrome: browser.version(), cpu: cpus()[0].model, kernel: release(), load: loadavg(), edits, rounds, warmups });
  for (let r = -warmups; r < rounds; r++) {
    for (const site of r % 2 ? sites.slice().reverse() : sites) {
      await page.goto(url(site));
      for (const toggle of [true, false]) {
        await page.evaluate(async toggle => {
          const field = document.querySelector('input,textarea');
          field.focus();
          field.select();
          document.execCommand(toggle ? 'delete' : 'insertText', false, toggle ? '' : 'b');
          document.querySelector('input,textarea').focus();
          await document.fonts.ready;
          await new Promise(requestAnimationFrame);
        }, toggle);
        const before = await metrics();
        const result = await page.evaluate(({ edits, toggle }) => {
          const get = () => document.querySelector('input,textarea');
          let field = get(), lost = 0, replaced = 0, moved = 0;
          let top = field.getBoundingClientRect().top;
          const start = performance.now();
          for (let i = 0; i < edits; ++i) {
            if (field !== document.activeElement) field.focus();
            field.select();
            const text = i % 2 === 0 ? 'a' : toggle ? '' : 'b';
            const ok = document.execCommand(text ? 'insertText' : 'delete', false, text);
            const after = get(), y = after.getBoundingClientRect().top;
            if (!ok || after.value !== text) throw Error(`Edit ${i}: ${after.value} vs ${text}`);
            if (field !== after) replaced++;
            if (after !== document.activeElement) lost++;
            if (top !== y) moved++;
            top = y;
            field = after;
          }
          return { us: (performance.now() - start) * 1000 / edits, lost, replaced, moved };
        }, { edits, toggle });
        const after = await metrics();
        const layouts = after.LayoutCount - before.LayoutCount;
        const layoutUs = (after.LayoutDuration - before.LayoutDuration) * 1e6 / edits;
        if (r >= 0) log({ site, r, toggle, ...result, layouts, layoutUs });
      }
    }
  }
  log({ load: loadavg() });
}

try {
  if (mode === 'sizes') {
    for (const site of sites) {
      const html = pages.get(`/${site}`);
      const js = Buffer.from([...html.toString().matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(x => x[1]).join(''));
      log({ site, plan: readFileSync(`${site}/app.plan`).length, html: html.length, br: brotliCompressSync(html).length,
        js: js.length, jsBr: brotliCompressSync(js).length });
    }
  } else {
    for (const engine of mode === 'profile' ? ['chromium'] : ['chromium', 'firefox', 'webkit']) {
      const executablePath = engine === 'chromium' ? process.env.CHROME : undefined;
      const browser = await browsers[engine].launch({ executablePath });
      try {
        if (mode === 'profile') await profile(browser);
        else for (const width of [393, 900, 320]) await check(browser, engine, width);
      } finally {
        await browser.close();
      }
    }
  }
} finally {
  server.close();
}
