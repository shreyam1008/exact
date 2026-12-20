// Serve only the standalone fixtures and write one JSON report from the test browser.
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
const [address, port, output] = process.argv.slice(2);
const pages = {};
for (const app of ['mini', 'no-select'])
  for (const tag of ['base', 'change']) {
    pages[app + tag] = readFileSync(`${tag}/${app}/index.html`, 'utf8');
  }
async function compare(pages) {
  const status = document.querySelector('strong'),
    summary = document.querySelector('pre');
  const row = '- [ ] Check **water** level.\n\n';
  const rows = [];
  function check(b, message) {
    if (!b) throw Error(message);
  }
  function median(array) {
    const a = [...array].sort((a, b) => a - b);
    return (a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2;
  }
  const cases = [
    ['Checklist', 'mini', row.repeat(2048)],
    ['Multilingual', 'mini', '- [x] **Café** 🌊 水\n\n'.repeat(1700)],
    ['No callback', 'no-select', row.repeat(2048)],
    ['Small note', 'mini', row],
  ];
  try {
    for (const [name, app, part] of cases) {
      const value = part + 'Meter: **clear** today.\n\n' + part;
      const bytes = new TextEncoder().encode(value).length;
      for (let pair = 0; pair < 4; pair++)
        for (const side of pair % 2 ? ['change', 'base'] : ['base', 'change']) {
          status.textContent = `${name} · ${rows.length + 1} / 32`;
          const frame = document.createElement('iframe');
          await new Promise((done) => {
            frame.onload = () => done();
            frame.srcdoc = pages[app + side];
            document.body.append(frame);
          });
          const w = frame.contentWindow,
            d = frame.contentDocument,
            field = d.querySelector('textarea');
          const label = d.querySelector('[data-testid=format]');
          field.focus();
          field.value = value;
          field.dispatchEvent(new w.Event('input', { bubbles: true }));
          const move = (i) => {
            const pos = part.length + 8 + (i % 2);
            field.setSelectionRange(pos, pos);
            const event = new w.Event('selectionchange', { bubbles: true });
            const start = performance.now();
            field.dispatchEvent(event);
            const elapsed = performance.now() - start;
            const target = app === 'mini' && i % 2 ? 'bold' : '';
            check(label.textContent === 'Format: ' + target, `${name}: ${label.textContent} (${i})`);
            check(field.selectionStart === pos && field.selectionEnd === pos, 'caret');
            return elapsed;
          };
          const deadline = performance.now() + 10000;
          while (app === 'mini' && label.textContent !== 'Format: bold') {
            if (performance.now() > deadline) throw Error('Editor did not load');
            field.setSelectionRange(part.length + 9, part.length + 9);
            field.dispatchEvent(new w.Event('selectionchange', { bubbles: true }));
            await new Promise(requestAnimationFrame);
          }
          const times = [];
          for (let i = 0; i < 46; i++) {
            const elapsed = move(i);
            if (i >= 6) times.push(elapsed);
          }
          check(field.value === value, 'source changed');
          check(d.querySelector('[data-testid=status]').textContent === `1: ${value.length}`, 'edit count');
          if (app === 'mini') {
            const changed = value.replace('**clear**', '~~clear~~');
            field.value = changed;
            field.dispatchEvent(new w.Event('input', { bubbles: true }));
            field.setSelectionRange(part.length + 10, part.length + 10);
            field.dispatchEvent(new w.Event('selectionchange', { bubbles: true }));
            check(label.textContent === 'Format: strike', 'same-length edit');
          }
          frame.remove();
          rows.push({
            name,
            side,
            pair,
            bytes,
            times,
            mean: times.reduce((a, b) => a + b, 0) / times.length,
          });
        }
      const ms = ['base', 'change'].map((side) =>
        median(rows.filter((r) => r.name === name && r.side === side).map((r) => r.mean)).toFixed(3),
      );
      summary.textContent += `${name} (${bytes} B)\n   ${ms.join(' → ')} ms\n`;
    }
    status.textContent = '32 / 32 passed';
  } catch (e) {
    status.textContent = 'Failed: ' + e.message;
  }
  await fetch('/report', {
    method: 'POST',
    body: JSON.stringify({ ua: navigator.userAgent, status: status.textContent, rows }),
  });
}
const html = `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1">
<title>Field log · Exact Markdown</title>
<style>body{font:18px system-ui;color:#123545;margin:5%}strong{color:#196454}pre{font:16px monospace;line-height:1.4}iframe{height:170px;width:90%}</style>
<h2>Field log · Exact Markdown</h2><strong>Loading</strong>
<p>Selection event · 4 alternating pairs<br>40 dispatches after 6 warmups</p><pre></pre>
<script>(${compare})(${JSON.stringify(pages).replaceAll('<', '\\u003c')})</script>`;
const load = () => execFileSync('uptime', { encoding: 'utf8' }).trim();
const start = load();
const server = createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/') {
    res
      .writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
      .end(html);
  } else if (req.method === 'POST' && req.url === '/report') {
    let text = '';
    req.on('data', (chunk) => {
      text += chunk;
      if (text.length > 100000) req.destroy();
    });
    req.on('end', () => {
      try {
        const result = JSON.parse(text);
        writeFileSync(output, JSON.stringify({ start, end: load(), ...result }, null, 2));
        console.log(result.status, result.ua);
        res.end('OK');
        server.close();
      } catch {
        res.writeHead(400).end();
      }
    });
  } else res.writeHead(404).end();
});
server.listen(Number(port), address, () => console.log('Ready'));
