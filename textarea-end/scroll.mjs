import assert from 'node:assert/strict';
import {loadavg, uptime} from 'node:os';
import {visit, open, settled, engine, browser} from './site.mjs';
import {draft} from './draft.mjs';

// Exercise the same-size listener separately. Dispatch batches with a settled
// layout so the timer can resolve any cost from remembering the field value.
const text = draft(), count = 200, warm = 2;
try {
  for (let pair = 0; pair < Number(process.argv[3]); ++pair) {
    for (const side of pair % 2 ? ['fix', 'base'] : ['base', 'fix']) {
      await visit(side, 'field', async (page, field) => {
        await open(page, field, 'field', text);
        const before = await settled(field);
        const times = await field.evaluate((n, {count, warm}) => {
          const event = new Event('scroll'), runs = [];
          for (let batch = 0; batch < warm + 8; ++batch) {
            const old = n._caret;
            const start = performance.now();
            for (let i = 0; i < count; ++i) n.dispatchEvent(event);
            const elapsed = performance.now() - start;
            if (!old || old === n._caret) throw Error('Missing scroll listener');
            if (batch >= warm) runs.push(elapsed / count);
          }
          return runs;
        }, {count, warm});
        assert.deepEqual(await settled(field), before);
        console.log(JSON.stringify({engine, version:browser.version(), side, pair, warm, count, times, uptime:uptime(), load:loadavg()}));
      });
    }
  }
} finally {
  await browser.close();
}
