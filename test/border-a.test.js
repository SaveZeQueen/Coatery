import test from 'node:test';
import { generate, render, BORDERS, SHAPES } from '../src/core/index.js';
import { clean } from './helpers/render.js';

for (const border of Object.keys(BORDERS).slice(0, 5))
  test(`the ${border} border fits every form that takes one`, () => {
    for (const form of ['shield', 'arms', 'badge', 'icon', 'token'])
      for (const shape of Object.keys(SHAPES[form]).slice(0, 3))
        clean(render(generate(border), { form, shape, parts: { border } }));
  });
