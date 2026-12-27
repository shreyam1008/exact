// EXACT_ROOT=/path/to/exact node web.mjs <published site> <output directory>
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { resolve } from "node:path";
const sdk = process.env.EXACT_ROOT;
const { serveStatic } = await import(`${sdk}/web/serve/serve.mjs`);
const drivers = await import(`${sdk}/node_modules/playwright-core/index.mjs`);
const [, , site, out] = process.argv;
const server = createServer((req, res) => serveStatic(resolve(site), req, res));
await new Promise(ready => server.listen(0, "127.0.0.1", ready));
try {
  for (const engine of ["chromium", "firefox", "webkit"]) {
    const browser = await drivers[engine].launch(engine === "chromium" && process.env.CHROME
      ? { executablePath: process.env.CHROME } : {});
    try {
      const page = await browser.newPage({ viewport: { width: 393, height: 490 } });
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      const note = page.getByTestId("note");
      let original;
      for (const [step, left] of [12, 48, 12].entries()) {
        if (step) await page.getByTestId("toggle").click();
        const edges = await page.locator("textarea").evaluateAll(nodes => nodes.map(n => {
          const css = getComputedStyle(n);
          return [css.paddingTop, css.paddingRight, css.paddingBottom, css.paddingLeft].map(parseFloat);
        }));
        original ??= edges[2];
        const expected = [step === 1 ? 24 : 8, 16, 10, left];
        assert.deepEqual(edges, [expected, expected, original]);
        assert.equal(await note.inputValue(), "North pier");
        await page.screenshot({ path: resolve(out, `${engine}-${step}.png`) });
        console.log(JSON.stringify({ engine, version: browser.version(), step, edges }));
      }
      await note.press("End");
      await page.keyboard.type("!");
      await page.getByText("North pier!", { exact: true }).first().waitFor();
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  }
} finally {
  server.close();
}
