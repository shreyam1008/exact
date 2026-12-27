import assert from 'node:assert/strict';
import {visit, browser, open, settled} from './site.mjs';

// Chrome's native composition path. The line containing the marked text
// stays active through the resize. Commit it, type once more, then undo.
const draft = ('x'.repeat(24) + '\n').repeat(400) + 'End ';
async function check(app) {
  for (const [width, scroll] of [[24, true], [32, false], [24, false]]) {
    for (const side of ['base', 'fix']) {
      await visit(side, app, async (page, field) => {
        await open(page, field, app, draft);
        const session = await page.context().newCDPSession(page);
        // The app can rewrite inline style when it receives an edit.
        await page.addStyleTag({content:`textarea {
          flex:none!important; height:100px!important; width:${width}ch!important;
          font:16px/20px monospace!important; padding:0!important; border:0!important;
          scrollbar-width:none!important; overflow-wrap:anywhere!important;
        }`});
        await field.evaluate(n => {
          window.events = [];
          for (const type of ['compositionstart', 'compositionend'])
            n.addEventListener(type, e => events.push([e.type, e.data]));
        });
        await settled(field);
        await field.evaluate(n => { n.scrollTop = n.scrollHeight; });
        await settled(field);
        await session.send('Input.imeSetComposition', {text:'かん', selectionStart:2, selectionEnd:2});
        if (scroll) {
          await field.evaluate(n => { n.scrollTop -= 5; });
          await settled(field);
          await field.evaluate(n => { n.scrollTop = n.scrollHeight; });
        }
        const before = await settled(field);
        const current = await field.evaluate(n => 'value' in n._caret ? n._caret.value === n.value : null);
        assert.equal(before.height, 100);
        assert(before.gap < 3);
        await page.addStyleTag({content:'textarea {width:16ch!important}'});
        const after = await settled(field);
        assert(after.extent > before.extent);
        const state = () => field.evaluate(n => [n === document.activeElement, n.selectionStart, n.selectionEnd,
          n.value.slice(-2), events.map(e => e[0])]);
        const at = draft.length + 2;
        assert.deepEqual(await state(), [true, at, at, 'かん', ['compositionstart']]);
        if (width === 32 || side === 'fix') assert(after.gap < 3, JSON.stringify(after));
        await session.send('Input.insertText', {text:'漢'});
        assert.deepEqual(await state(), [true, at - 1, at - 1, ' 漢', ['compositionstart', 'compositionend']]);
        assert.equal(await field.inputValue(), draft + '漢');
        await page.keyboard.type('q');
        assert.equal(await field.inputValue(), draft + '漢q');
        await page.keyboard.press('Control+z');
        assert.equal(await field.inputValue(), draft + '漢');
        console.log(JSON.stringify({app, side, width, scroll, current, version:browser.version(), before, after}));
      });
    }
  }
}
try {
  for (const app of process.argv.slice(3)) await check(app);
} finally {
  await browser.close();
}
