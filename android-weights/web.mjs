// From the directory of published sites, with EXACT_ROOT pointing to the SDK.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
const sdk = process.env.EXACT_ROOT;
const { serveStatic } = await import(`${sdk}/web/serve/serve.mjs`);
const { chromium, firefox, webkit } = await import(`${sdk}/node_modules/playwright-core/index.mjs`);
for (const [engine, driver] of Object.entries({ chromium, firefox, webkit })) {
  const browser = await driver.launch(engine === 'chromium' && process.env.CHROME ? {executablePath: process.env.CHROME} : {});
  try {
    for (const name of ['weights','normal','italic','normal-italic']) {
      const root = resolve(name);
      const server = createServer((req, res) => serveStatic(root, req, res));
      await new Promise(ok => server.listen(0, '127.0.0.1', ok));
      const page = await browser.newPage({viewport:{width:393,height:851}, deviceScaleFactor:2, colorScheme:'light'});
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      try {
        await page.goto(`http://127.0.0.1:${server.address().port}/`);
        for (const [step, when] of ['Morning','Evening','Morning'].entries()) {
          if (step) await page.getByRole('button', {name:'Switch time'}).click();
          await page.getByText(`${when} departures`).waitFor();
          const get = str => page.getByText(str, {exact:true}).evaluateAll(nodes => nodes.map(n => {
            const s = getComputedStyle(n);
            return [+s.fontWeight, s.fontStyle];
          }));
          const labels = await get('North pier');
          const wrapped = await get('Next stop: the riverside market');
          const style = name.includes('italic') ? 'italic' : 'normal';
          assert.deepEqual(labels, Array.from({length:9}, (_,i) => [(i+1)*100,style]));
          assert.deepEqual(wrapped, (step===1 ? [600,200] : [200,600]).map(w=>[w,style]));
          console.log(JSON.stringify({engine,version:browser.version(),name,when,labels,wrapped}));
        }
        assert.deepEqual(errors, []);
      } finally {
        await page.close();
        server.close();
      }
    }
  } finally {
    await browser.close();
  }
}
