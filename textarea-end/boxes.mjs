import {browser, engine, visit} from './site.mjs';
import assert from 'node:assert/strict';

// Force the paragraph path by leaving one letter after the active end.
// Use the textarea's own scroll range as the oracle. The last hard line
// fits at both widths and is separated from the repeated rows by a break.
try {
  for (const side of ['base', 'fix']) {
    await visit(side, 'field', async (page, field) => {
      const cases = await field.evaluate(async n => {
        const results = [];
        const frame = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
        for (const box of ['content-box','border-box']) {
          for (const edge of ['plain','padding','border','gutter']) {
            for (const zoom of [1, 1.25]) {
              document.body.style.zoom = zoom;
              const pad = edge === 'plain' ? 0 : 7;
              const border = edge === 'border' ? 3 : 0;
              const extra = box === 'border-box' ? 2 * (pad + border) : 0;
              n.style.cssText = `width:calc(24ch + ${extra}px);height:105px;box-sizing:${box};flex:none;
                font:16px/20px monospace;padding:${pad}px;border:${border}px solid;overflow-wrap:anywhere;
                ${edge === 'gutter' ? 'overflow-y:scroll;scrollbar-gutter:stable' : 'scrollbar-width:none'}`;
              n.value = ('x'.repeat(24) + '\n').repeat(40) + 'End';
              n.focus();
              const at = n.value.length - 1;
              n.setSelectionRange(at, at);
              await frame();
              const inset = n.offsetWidth - n.clientWidth;
              // When a border or a classic scrollbar consumes width, avoid
              // an exact-fit row. Rounding the inner width is still possible.
              if (inset) n.style.width = `calc(25ch + ${extra + inset - 2 * border}px)`;
              n.scrollTop = n.scrollHeight;
              await frame();
              const gap = () => n.scrollHeight - n.scrollTop - n.clientHeight;
              const before = gap(), wide = n.scrollHeight;
              n.style.width = `calc(16ch + ${extra}px)`;
              await frame();
              const after = gap(), narrow = n.scrollHeight;
              const ok = n === document.activeElement && n.selectionStart === at && n.selectionEnd === at &&
                before < 2 && after < pad + 5 && narrow > wide;
              results.push({box, edge, zoom, inset, before, after, wide, narrow, ok});
              n.blur();
            }
          }
        }
        return results;
      });
      const failed = cases.filter(row => !row.ok);
      console.log(JSON.stringify({engine, version:browser.version(), side, failed, cases}));
      if (side === 'fix') assert.deepEqual(failed, []);
    });
  }
} finally {
  await browser.close();
}
