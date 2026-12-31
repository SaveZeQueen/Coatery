// A shared link or code must bring back exactly the same coat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sane } from '../src/app/state.js';
import { codeOf, linkOf, readShared } from '../src/app/share.js';

const edited = sane({
  seed: 'blackfen',
  form: 'banner',
  style: 'pixel',
  name: 'House Ærwyn & Sons',
  tune: { pixel: 32, outline: 'dark' },
  fills: { 'field.0': '#336699' },
  layers: [{ id: 'a1', kind: 'text', text: 'Hold ~ fast' }],
});
const facts = ({ page, view, ...rest }) => rest;

test('a coat without edits is just its seed', async () => {
  assert.equal(await codeOf(sane({ seed: 'abc123' })), 'abc123');
  assert.equal((await readShared('  abc123 ')).seed, 'abc123');
});

test('links and codes both bring back an edited coat', async () => {
  const code = await codeOf(edited);
  assert.match(code, /^blackfen~[\w-]+$/);
  assert.deepEqual(facts(await readShared(code)), facts(edited));
  const link = linkOf(edited, 'https://example.com/');
  assert.deepEqual(facts(await readShared(link)), facts(edited));
});

test('a damaged code is refused with a clear message', async () => {
  const code = await codeOf(edited);
  await assert.rejects(readShared(code.slice(0, -20)), Error);
});
