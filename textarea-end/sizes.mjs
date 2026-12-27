import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {brotliCompressSync} from 'node:zlib';

for (const app of process.argv.slice(2)) {
  const paths = side => readdirSync(`${side}/${app}`, {recursive:true, withFileTypes:true})
    .filter(d => d.isFile()).map(d => `${d.parentPath}/${d.name}`.slice(side.length)).sort();
  const files = paths('base');
  assert.deepEqual(files, paths('fix'));
  const changed = files.filter(path => !readFileSync('base'+path).equals(readFileSync('fix'+path)));
  const editable = !['hello', 'input', 'locked'].includes(app);
  if (editable) {
    assert(changed.includes(`/${app}/index.html`));
    assert(changed.every(file => file.endsWith('.html')));
  } else assert.deepEqual(changed, []);
  const result = {app, changed};
  for (const side of ['base', 'fix']) {
    const html = readFileSync(`${side}/${app}/index.html`, 'utf8');
    const js = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('');
    assert.equal(js.includes('watchCaret'), editable);
    const size = text => [Buffer.byteLength(text), brotliCompressSync(text).length];
    result[side] = {html:size(html), inline:size(js)};
  }
  console.log(JSON.stringify(result));
}
