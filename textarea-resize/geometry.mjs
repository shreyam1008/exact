// Compare the measured line with a full mirror that uses the same scale calculation.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sdk = process.env.EXACT_ROOT;
const drivers = await import(`${sdk}/node_modules/playwright-core/index.mjs`);
const engine = process.argv[2];
const source = readFileSync(`${sdk}/web/src/control/caret.js`, 'utf8');
const code = source.slice(source.indexOf('function caretView('), source.indexOf('function keepCaret('));
const full = code.replace('lf<0?', 'true?');
assert.notEqual(code, full);
const browser = await drivers[engine].launch(
  engine === 'chromium' && process.env.CHROME ? {executablePath: process.env.CHROME} : {},
);
try {
  const page = await browser.newPage();
  const result = await page.evaluate(({code, full}) => {
    const host = document.createElement('div');
    document.body.append(host);
    const mount = host.attachShadow({mode:'open'}), r = document.createElement('div');
    mount.append(r);
    const field = document.createElement('textarea');
    r.append(field);
    const compile = src => new Function('r', src + ';return n=>caretLine(n,caretView(n))')(r);
    const actual = compile(code), reference = compile(full);
    const text = 'abc 🏳️‍🌈\nabc العربية 123 🎷\n\nABC xyz.\n' +
      'A\tCafé e\u0301 👩🏼‍💻  שלום 1234 水. After rainfall, check the gauge again.\n\nEnd';
    let cases = 0, max = 0;
    const errors = [];
    for (const dir of ['rtl', 'ltr', 'auto']) {
      field.dir = dir;
      for (const ws of ['pre-wrap', 'normal']) {
        for (const [width, font, scale, zoom] of [
          [76, '16px/20px monospace', 1, 1],
          [243, '17px/1.55 system-ui', .75, .9],
          [99, '16px/normal serif', 1.2, 1],
        ]) {
          r.style.transform = `scale(${scale})`;
          r.style.zoom = zoom;
          field.style.cssText = `height:100px;width:${width}px;box-sizing:border-box;white-space:${ws};` +
            `font:${font};border:0;padding:3.25px;overflow-wrap:anywhere`;
          field.value = text;
          for (let at = 0; at <= text.length; ++at) {
            for (const backward of [true, false]) {
              if (backward) field.setSelectionRange(at, text.length, 'backward');
              else field.setSelectionRange(0, at, 'forward');
              const a = actual(field), b = reference(field);
              const delta = Math.max(Math.abs(a[0]-b[0]), Math.abs(a[1]-b[1]));
              max = Math.max(max, delta);
              if (!(delta < .05) && errors.length < 5) errors.push({dir, ws, width, at, backward, a, b});
              cases++;
            }
          }
        }
      }
    }
    return {cases, max, errors};
  }, {code, full});
  console.log(JSON.stringify({engine, version:browser.version(), ...result}));
  assert.deepEqual(result.errors, []);
} finally {
  await browser.close();
}
