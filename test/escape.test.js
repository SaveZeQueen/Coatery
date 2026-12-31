import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, render, FORMS } from '../src/core/index.js';

test('user text is escaped in the SVG', () => {
  const d = generate('x', { name: '<script>alert("1")</script> & Co', motto: '</text><b>' });
  for (const form of FORMS) assert.doesNotMatch(render(d, { form }), /<script|<b>/i);
});
