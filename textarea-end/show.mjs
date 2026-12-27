import {visit, open, settled, engine, browser} from './site.mjs';
import {draft, last, journal} from './draft.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';

const dir = process.env.CAPTURES || 'shots';
mkdirSync(dir, {recursive:true});

try {
  for (const app of process.argv.slice(3)) {
    for (const scenario of ['zoom', 'rows', 'height']) {
      const text = scenario === 'zoom' ? journal : scenario === 'rows' ?
        ('x'.repeat(24) + '\n').repeat(400) + last : draft();
      const width = scenario === 'zoom' ? 524 : 720, height = 720;
      for (const side of ['base', 'fix']) {
        for (const select of [false, true]) {
          await visit(side, app, async (page, field) => {
            if (scenario === 'zoom') await page.evaluate(() => document.body.style.zoom = '125%');
            await open(page, field, app, text);
            if (scenario === 'rows') {
              await field.evaluate(n => {
                n.style.cssText = 'width:24ch;flex:none;height:100px;font:16px/20px monospace;padding:0;border:0;scrollbar-width:none;overflow-wrap:anywhere';
                n.scrollTop = n.scrollHeight;
              });
              await settled(field);
            }
            const at = text.length - (select ? last.length : 0);
            if (select) await field.evaluate((n, at) => n.setSelectionRange(at, n.value.length, 'forward'), at);
            const before = await settled(field);
            const capture = stage => page.screenshot({path:`${dir}/${engine}-${app}-${scenario}-${side}-${stage}.png`});
            if (select && scenario !== 'rows') await capture('before');
            if (scenario === 'rows') await field.evaluate(n => n.style.width = '16ch');
            else await page.setViewportSize({width:400, height});
            const after = await settled(field);
            if (select && scenario !== 'rows') await capture('after');
            const selection = await field.evaluate((n, text) => ({
              unchanged:n.value === text, start:n.selectionStart, end:n.selectionEnd, focused:n === document.activeElement
            }), text);
            assert.deepEqual(selection, {unchanged:true, start:at, end:text.length, focused:true});
            assert(after.extent > before.extent);
            if (side === 'fix') assert(after.gap < parseFloat(after.pad) + 6, JSON.stringify(after));
            await page.keyboard.type('q');
            assert.equal(await field.inputValue(), text.slice(0, at) + 'q');
            console.log(JSON.stringify({engine, version:browser.version(), app, side, scenario, select,
              size:text.length, before, after}));
          }, {width, height});
        }
      }
    }
  }
} finally {
  await browser.close();
}
