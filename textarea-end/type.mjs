import {browser, engine, open, visit, settled} from './site.mjs';
import {journal} from './draft.mjs';
import assert from 'node:assert/strict';

// A keystroke can change the value without a scroll. The old width then
// needs a copy of the current paragraph, even when the caret is at the end.
async function check(app, side, type) {
  await visit(side, app, async (page, field) => {
    await page.evaluate(() => { document.body.style.zoom = '125%'; });
    await open(page, field, app, journal);
    if (type === 'append') await page.keyboard.type('q');
    else await page.keyboard.press('ArrowLeft');
    const text = type === 'append' ? journal + 'q' : journal;
    const at = text.length - (type === 'append' ? 0 : 1);
    const before = await settled(field);
    await page.setViewportSize({width:400, height:720});
    const after = await settled(field);
    assert(before.gap < 26 && after.extent > before.extent);
    if (side === 'fix') assert(after.gap < 26, JSON.stringify({app, type, after}));
    assert(await field.evaluate((n, {text, at}) => n === document.activeElement &&
      n.value === text && n.selectionStart === at && n.selectionEnd === at, {text, at}));
    await page.keyboard.type('r');
    assert.equal(await field.inputValue(), text.slice(0, at) + 'r' + text.slice(at));
    console.log(JSON.stringify({app, engine, version:browser.version(), side, type, before, after}));
  }, {width:524, height:720});
}
try {
  for (const app of process.argv.slice(3))
    for (const type of ['append', 'left'])
      for (const side of ['base', 'fix']) await check(app, side, type);
} finally {
  await browser.close();
}
