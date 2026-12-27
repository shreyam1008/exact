import {createServer} from 'node:http';
import {once} from 'node:events';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const sdk = process.env.EXACT_ROOT;
const drivers = await import(`${sdk}/node_modules/playwright-core/index.mjs`);
const {serveStatic} = await import(`${sdk}/web/serve/serve.mjs`);
const {staticPublication} = await import(`${sdk}/web/serve/static-publication.mjs`);

export const engine = process.argv[2];
export const browser = await drivers[engine].launch({
  executablePath: engine === 'chromium' ? process.env.CHROME : undefined,
  headless: process.env.HEADED !== '1',
});

export async function visit(side, app, run, {width = 720, height = 720, init} = {}) {
  const root = resolve(side, app), files = await staticPublication(root);
  const server = createServer((req, res) => serveStatic(root, req, res, null, null, files));
  const page = await browser.newPage({viewport:{width, height}});
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    if (init) await page.addInitScript(init);
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    const field = page.locator('textarea');
    await field.waitFor();
    await run(page, field);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
    server.close();
  }
}

export async function open(page, field, app, text) {
  if (app === 'reader' || app === 'unitless' || app === 'quill') {
    const choosing = page.waitForEvent('filechooser');
    await page.getByRole('button', {name:'Open', exact:true}).click();
    await (await choosing).setFiles({name:'survey.md', mimeType:'text/markdown', buffer:Buffer.from(text)});
    await page.waitForFunction(value => document.querySelector('textarea')?.value === value, text);
  } else {
    await field.evaluate((n, value) => {
      n.value = value;
      n.dispatchEvent(new Event('input', {bubbles:true}));
    }, text);
  }
  if (app === 'quill') {
    await page.getByRole('button', {name:'Quick actions', exact:true}).click();
    await page.getByRole('button', {name:'Go to end', exact:true}).click();
  } else await field.press('Control+End');
  await settled(field);
  assert(await field.evaluate((n, v) => n.value === v && n.selectionStart === v.length &&
    n.selectionEnd === v.length && n === document.activeElement, text));
}

export async function settled(field) {
  return field.evaluate(async n => {
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    const style = getComputedStyle(n);
    return {width:n.clientWidth, height:n.clientHeight, extent:n.scrollHeight, top:n.scrollTop,
      gap:n.scrollHeight - n.scrollTop - n.clientHeight, line:style.lineHeight, pad:style.paddingBottom};
  });
}
