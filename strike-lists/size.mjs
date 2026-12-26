// Run from OUT. Only notes is required; optional paired sites go next to it.
import { readFileSync } from 'node:fs';
import { brotliCompressSync } from 'node:zlib';
import assert from 'node:assert/strict';
console.log('build,site,html,html_br,script,script_br,wasm,wasm_br');
for (const site of ['notes', ...process.argv.slice(2)]) {
  const read = side => readFileSync(`${side}/${site}/index.html`);
  const base = read('base');
  for (const side of ['base', 'ready']) {
    const h = read(side);
    const s = Buffer.from([...h.toString().matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).join(''));
    const w = Buffer.from(h.toString().match(/AGFzbQ[A-Za-z0-9+/=]+/)?.[0] || '', 'base64');
    if (['reader', 'plain', 'hello'].includes(site)) assert(h.equals(base));
    if (site === 'notes') assert(WebAssembly.validate(w));
    console.log([side, site, ...[h, s, w].flatMap(b => [b.length, b.length ? brotliCompressSync(b).length : 0])].join(','));
  }
}
