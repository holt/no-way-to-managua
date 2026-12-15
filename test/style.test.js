// The code stays readable: nothing wider than 120 columns anywhere, and the drawing code in small files.
// `npm run format` reformats everything; the settings are in .prettierrc.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const repo = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, repo), 'utf8');
const under = (dir) =>
  readdirSync(new URL(dir, repo))
    .filter((f) => /\.m?js$/.test(f))
    .map((f) => dir + f);

const ALL = ['src/', 'src/render/', 'src/art/', 'src/cutscene/', 'test/', 'e2e/'].flatMap(under);
const DRAWING = [
  ...['render', 'art', 'titleart', 'townart', 'cutscene', 'hud', 'feedback', 'main'].map((f) => `src/${f}.js`),
  ...under('src/render/'),
  ...under('src/art/'),
  ...under('src/cutscene/'),
];

test('the renderer and the art are split into modules, each with a comment saying what it is for', () => {
  assert.ok(under('src/render/').length >= 6 && under('src/art/').length >= 4);
  for (const f of DRAWING) assert.match(read(f), /^\/\/ \S/, `${f} starts with a comment`);
});

test('no line in the source, the tests or the browser tests is over 120 columns', () => {
  const long = ALL.flatMap((f) =>
    read(f)
      .split('\n')
      .map((l, i) => (l.length > 120 ? `${f}:${i + 1} (${l.length})` : null))
      .filter(Boolean),
  );
  assert.deepEqual(long, []);
});

test('no drawing file is over 450 lines', () => {
  const big = DRAWING.map((f) => [f, read(f).split('\n').length]).filter(([, n]) => n > 450);
  assert.deepEqual(big, []);
});
