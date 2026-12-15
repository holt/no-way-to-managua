// The drawing code stays readable: formatted to 120 columns, in files small enough to hold in your head.
// (It was once a few very dense files. `npx prettier@3 --write <file>` reformats one; settings are in .prettierrc.json.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const root = new URL('../src/', import.meta.url);
const under = (dir) => readdirSync(new URL(dir, root)).filter((f) => f.endsWith('.js')).map((f) => dir + f);
const DRAWING = ['render.js', 'art.js', 'titleart.js', 'townart.js', 'hud.js', 'feedback.js', 'main.js', ...under('render/'), ...under('art/')];

test('the renderer and the art are split into modules, each with a comment saying what it is for', () => {
  assert.ok(under('render/').length >= 6 && under('art/').length >= 4);
  for (const f of DRAWING) assert.match(readFileSync(new URL(f, root), 'utf8'), /^\/\/ \S/, `${f} starts with a comment`);
});

for (const f of DRAWING) {
  test(`${f}: no line over 120 columns, and no file over 450 lines`, () => {
    const lines = readFileSync(new URL(f, root), 'utf8').split('\n');
    const long = lines.map((l, i) => [i + 1, l.length]).filter(([, n]) => n > 120);
    assert.deepEqual(long, [], `lines over 120 columns (line, length)`);
    assert.ok(lines.length <= 450, `${lines.length} lines`);
  });
}
