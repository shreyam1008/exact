// Pass the published site and a directory for the captures.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {resolve} from 'node:path';
const sdk = process.env.EXACT_ROOT;
const {serveStatic} = await import(`${sdk}/web/serve/serve.mjs`);
const drivers = await import(`${sdk}/node_modules/playwright-core/index.mjs`);
const [, , site, out] = process.argv;
const root = resolve(site);
const server = createServer((req, res) => serveStatic(root, req, res));
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
try {
  for (const engine of ['chromium', 'firefox', 'webkit']) {
    const browser = await drivers[engine].launch(engine === 'chromium' && process.env.CHROME
      ? {executablePath: process.env.CHROME} : {});
    try {
      const page = await browser.newPage({viewport: {width:393, height:550}});
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      const zoom = page.getByTestId('zoom');
      const body = page.getByTestId('body');
      let original;
      for (const [step, size] of [18, 32, 18].entries()) {
        if (step) await zoom.click();
        await page.getByText(`Use ${size === 18 ? 32 : 18} px`).waitFor();
        const sizes = await page.evaluate(() => ['label','title','body','hint','control'].map(id =>
          getComputedStyle(document.querySelector(`[data-testid="${id}"]`)).fontSize));
        original ??= sizes[4];
        assert.deepEqual(sizes, [...Array(4).fill(`${size}px`), original]);
        assert.equal(await body.inputValue(), 'North pier');
        await page.screenshot({path:resolve(out, `${engine}-${step}.png`)});
        console.log(JSON.stringify({engine, version:browser.version(), step, sizes}));
      }
      await body.press('End');
      await page.keyboard.type('!');
      await page.getByText('North pier!', {exact:true}).waitFor();
      assert.equal(await page.getByTestId('title').inputValue(), 'North pier!');
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  }
} finally {
  server.close();
}
