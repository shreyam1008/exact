// Launch from the directory containing base/ and change/. Point EXACT_ROOT at the SDK.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { loadavg, uptime } from 'node:os';
import { resolve } from 'node:path';
const sdk = process.env.EXACT_ROOT;
const drivers = await import(`${sdk}/node_modules/playwright-core/index.mjs`);
const { serveStatic } = await import(`${sdk}/web/serve/serve.mjs`);
const [engine = 'chromium', pairs = '6', ...cases] = process.argv.slice(2);
const browser = await drivers[engine].launch(
  engine === 'chromium' && process.env.CHROME ? { executablePath: process.env.CHROME } : {},
);
const sides = (process.env.SIDES ?? 'base,change').split(',');

function sample(name) {
  const row = '- [ ] Check **water** level.\n\n';
  const center = 'Meter: **clear** today.';
  const piece = {
    tiny: row,
    list: row.repeat(2048),
    unicode: '- [x] **Café** 🌊 水\n\n'.repeat(1700),
    dense: '- [ ] Check level\n'.repeat(3000),
    continuous: '- [ ] Check level\n'.repeat(3000),
    fenced: '~~~\n\n' + row.repeat(2048) + '~~~\n\n',
  };
  if (name === 'survey') {
    const log = readFileSync('survey48', 'utf8');
    return { text: log, at: log.indexOf('Visit 0080:') + 3, bold: false };
  }
  const prefix = piece[name];
  assert(prefix);
  const suffix = name === 'fenced' ? '' : prefix;
  const gap = name === 'continuous' ? '\n' : '\n\n';
  return { text: prefix + center + gap + suffix, at: prefix.length + center.indexOf('**') + 1, bold: true };
}
async function run(side, spec, pair) {
  const [app, name, action = 'move'] = spec.split(':');
  const { text, at, bold } = sample(name);
  const enter = action === 'enter';
  const toggle = action === 'bold';
  const command = enter || toggle;
  assert(['move', 'enter', 'bold'].includes(action));
  assert(at > 2 && Buffer.byteLength(text) < 131060);
  const root = resolve(side, app);
  const server = createServer((req, res) => serveStatic(root, req, res));
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const page = await browser.newPage({ viewport: { width: 1080, height: 760 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    if (process.env.PROBE)
      await page.addInitScript(() => {
        const instantiate = WebAssembly.instantiate;
        WebAssembly.instantiate = async (...args) => {
          const obj = await instantiate(...args);
          const api = obj.instance.exports;
          if (!api.edit) return obj;
          return {
            instance: {
              exports: {
                ...api,
                edit(...args) {
                  const t = performance.now(),
                    answer = api.edit(...args);
                  if (window.reading) reading.wasm.push(performance.now() - t);
                  return answer;
                },
              },
            },
          };
        };
      });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    const field = page.getByTestId(app === 'notes' ? 'body' : 'editor');
    const inspect = ['mini', 'quill'].includes(app);
    await field.evaluate(
      async (n, [value, i, app]) => {
        n.focus();
        n.value = value;
        n.dispatchEvent(new Event('input', { bubbles: true }));
        n.setSelectionRange(i, i);
        if (app !== 'plain' && !n.hasAttribute('data-exact-editor')) throw Error('missing Markdown');
        const settle = () =>
          new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        window.settle = settle;
        await settle();
        window.addEventListener(
          'keydown',
          (e) => {
            if (!['ArrowRight', 'ArrowLeft', 'Enter', 'b'].includes(e.key)) return;
            window.reading = {
              t: performance.now(),
              trusted: e.isTrusted,
              wasm: [],
              inputs: 0,
              events: [],
            };
          },
          true,
        );
        window.addEventListener('keydown', (e) => {
          if (window.reading) reading.key = performance.now() - reading.t;
        });
        n.addEventListener('input', () => {
          if (window.reading) reading.inputs++;
        });
        for (const type of ['selectionchange', 'select']) {
          let start;
          window.addEventListener(
            type,
            (e) => {
              if (e.target === n) start = performance.now();
            },
            true,
          );
          n.addEventListener(type, (e) => {
            const now = performance.now();
            if (window.reading) reading.events.push([type, now - start, now - reading.t, e.isTrusted]);
          });
        }
      },
      [text, at, app],
    );
    const samples = [];
    for (let i = 0; i < Number(process.env.KEYS || 26); i++) {
      const step = i % 2 === 0;
      const pos = enter ? text.length : toggle ? at + 2 : at + Number(step);
      if (command)
        await field.evaluate(async (n, pos) => {
          n.setSelectionRange(pos, pos);
          await settle();
        }, pos);
      await page.keyboard.press(enter ? 'Enter' : toggle ? 'Control+b' : step ? 'ArrowRight' : 'ArrowLeft');
      const result = await field.evaluate(
        async (n, [expected, check, format]) => {
          await settle();
          const s = window.reading;
          window.reading = null;
          if (
            document.activeElement !== n ||
            n.selectionStart !== expected ||
            n.selectionStart !== n.selectionEnd
          )
            throw Error(`caret ${expected}, got ${n.selectionStart}/${n.selectionEnd}`);
          if (check) {
            const label = document.querySelector('[data-testid=format]').textContent;
            if (label !== 'Format: ' + format)
              throw Error(`expected '${format}', got '${label}', ${JSON.stringify(s)}`);
          }
          delete s.t;
          return s;
        },
        [
          pos + (enter ? 1 : toggle ? -2 : 0),
          !command && inspect,
          [step && bold ? 'bold' : '', ['dense', 'continuous'].includes(name) ? 'task' : '']
            .filter(Boolean)
            .join(' '),
        ],
      );
      assert(result.trusted && result.inputs === Number(command), JSON.stringify(result));
      if (!command)
        assert.deepEqual(
          result.events.map((e) => [e[0], e[3]]),
          [['selectionchange', true]],
        );
      if (process.env.PROBE) assert.equal(result.wasm.length, Number(command || inspect));
      if (command) {
        assert.equal(await field.inputValue(), enter ? text + '\n' : text.replace('**clear**', 'clear'));
        await page.keyboard.press('Control+z');
        assert.equal(await field.inputValue(), text);
      }
      if (i >= 6) samples.push(result);
    }
    assert.equal(await field.inputValue(), text);
    assert.deepEqual(errors, []);
    console.log(
      JSON.stringify({
        spec,
        pair,
        side,
        engine,
        version: browser.version(),
        bytes: Buffer.byteLength(text),
        load: loadavg(),
        uptime: uptime(),
        samples,
      }),
    );
  } finally {
    await page.close();
    server.close();
  }
}
try {
  for (let p = 0; p < Number(pairs); p++) {
    for (const spec of cases.length ? cases : ['mini:list']) {
      for (const side of p % 2 ? [...sides].reverse() : sides) await run(side, spec, p);
    }
  }
} finally {
  await browser.close();
}
