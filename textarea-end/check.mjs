import {visit, engine, browser} from './site.mjs';
import assert from 'node:assert/strict';

// The oracle is the real field: at the end of the text there should be
// only padding and a few pixels of leading left below the viewport.
try {
  for (const side of process.argv.slice(3)) {
    await visit(side, 'field', async (page, field) => {
      const result = await field.evaluate(async n => {
        const frame = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
        const text = 'Station 07: take two measurements and check the level once more.\n'.repeat(33);
        const samples = [
          ['end', text + 'End'],
          ['empty line', text],
          ['three returns', text + '\n\n'],
          ['RTL', 'ביקור בתחנה היום. המים עלו מאז הפעם הקודמת.\n'.repeat(36) + 'סוף'],
          ['mixed', text + '🏞️ ४५ cm 水 é جسر 👩🏽‍🔬'],
          ['soft', text.replaceAll('\n', ' ')],
          ['tabs', text + '\t42\t'],
          ['spaces', text + 'A'.repeat(30) + ' '.repeat(36)],
        ];
        const results = [];
        for (const [name, value] of samples) {
          for (const [zoom, line, pad, direction] of [
            [1, '20px', 0, 'none'], [0.9, 'normal', 2, 'forward'],
            [1.1, '1.55', 20, 'none'], [1.25, '30px', 33, 'forward'],
          ]) {
            document.body.style.zoom = zoom;
            n.style.cssText = `width:420px;height:132px;box-sizing:border-box;flex:none;font:16px/${line} monospace;
              direction:${name === 'RTL' ? 'rtl' : 'ltr'};padding:8px 6px ${pad}px;border:2px solid;overflow-wrap:anywhere`;
            n.value = value;
            const start = direction === 'forward' ? value.length - 3 : value.length;
            n.focus();
            n.setSelectionRange(start, value.length, direction);
            n.scrollTop = n.scrollHeight;
            await frame();
            const from = n.scrollHeight;
            n.style.width = '201px';
            await frame();
            const gap = n.scrollHeight - n.clientHeight - n.scrollTop;
            const kept = () => document.activeElement === n && n.value === value &&
              n.selectionStart === start && n.selectionEnd === value.length &&
              (direction === 'none' || n.selectionDirection === direction);
            const narrow = kept() && n.scrollHeight > from && gap < pad + 10;
            n.style.width = '420px';
            await frame();
            const wide = kept() && n.scrollHeight === from && n.scrollHeight - n.scrollTop - n.clientHeight < pad + 10;
            n.scrollTop = 80;
            await frame();
            const away = n.scrollTop;
            n.style.width = '220px';
            await frame();
            const still = kept() && Math.abs(n.scrollTop - away) < 2;
            results.push({name, zoom, line, pad, direction, narrow, wide, still, gap});
            n.blur();
          }
        }
        document.body.style.zoom = 1;
        n.style.cssText = 'width:420px;height:100px;box-sizing:border-box;flex:none;font:16px/20px monospace;padding:0;border:0;overflow-wrap:anywhere';
        const controls = [];
        for (const kind of ['backward', 'sliver', 'readOnly', 'stale', 'height', 'first overflow', 'padding']) {
          n.style.width = '420px';
          n.style.height = '100px';
          n.style.padding = '0';
          n.readOnly = kind === 'readOnly';
          n.value = kind === 'first overflow' ? 'a '.repeat(76) : text;
          n.focus();
          const at = n.value.length;
          n.setSelectionRange(kind === 'backward' ? 0 : at, at, kind === 'backward' ? 'backward' : 'forward');
          // Let any queued native selection scroll finish before deliberately scrolling away.
          await frame();
          n.scrollTop = n.scrollHeight - n.clientHeight - (kind === 'sliver' ? 16 : 0);
          await frame();
          const top = n.scrollTop;
          const before = n.scrollHeight - top - n.clientHeight;
          if (kind === 'stale') n.value = n.value.replaceAll('as', 'a\n').replaceAll('e ', 'e\n');
          if (kind === 'height') n.style.height = '52px';
          else if (kind === 'padding') n.style.paddingRight = '218px';
          else n.style.width = '201px';
          await frame();
          const gap = n.scrollHeight - n.scrollTop - n.clientHeight;
          const move = n.scrollTop - top;
          const selected = n.selectionEnd === at && (kind !== 'backward' ||
            (n.selectionDirection === 'backward' && n.selectionStart === 0));
          const ok = selected && Math.abs(before - (kind === 'sliver' ? 16 : 0)) < 2 &&
            (['height', 'first overflow', 'padding'].includes(kind) ?
            gap < 6 && move > 0 : Math.abs(move) < 2);
          controls.push({kind, before, gap, move, ok});
          n.blur();
        }
        return {results, controls};
      });
      const failed = result.results.filter(r => !r.narrow || !r.wide || !r.still);
      const bad = result.controls.filter(c => !c.ok);
      console.log(JSON.stringify({engine, version:browser.version(), side, failed, bad, ...result}));
      if (side === 'fix') assert.deepEqual([...failed, ...bad], []);
    });
  }
} finally {
  await browser.close();
}
