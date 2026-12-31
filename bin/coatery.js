#!/usr/bin/env node
// Generate heraldry from the command line. `node bin/coatery.js --help`
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { generate, render, FORMS, STYLES, PALETTES, THEMES, BORDERS, WAX, BlazonError } from '../src/core/index.js';

const HELP = `Usage: coatery [options]

  --seed <text>        Seed; the same seed always gives the same arms
  --count <n>          How many designs to make (default 1)
  --form <list|all>    ${FORMS.join(', ')} (default shield)
  --style <id>         ${Object.keys(STYLES).join(', ')}
  --palette <id>       ${Object.keys(PALETTES).join(', ')}
  --border <id>        ${Object.keys(BORDERS).join(', ')}
  --wax <id>           ${Object.keys(WAX).join(', ')}
  --theme <id>         ${THEMES.join(', ')}
  --complexity <1-5>   How much heraldry to use
  --blazon <text>      Draw this blazon instead of growing one
  --out <folder>       Where to write files (default out)
  --png <width>        Also write PNG files at this width
  --print              Print the blazon only; write nothing
  --help`;

const { values: v } = parseArgs({
  options: Object.fromEntries([...['seed', 'count', 'form', 'style', 'palette', 'theme', 'complexity', 'blazon', 'out', 'png', 'border', 'wax'].map((k) => [k, { type: 'string' }]), ...['print', 'help'].map((k) => [k, { type: 'boolean' }])]),
});
const die = (m) => { console.error(m); process.exit(1); };
if (v.help) { console.log(HELP); process.exit(0); }
const oneOf = (name, list) => { if (v[name] && !list.includes(v[name])) die(`Unknown ${name} "${v[name]}". Use one of: ${list.join(', ')}.`); };
oneOf('style', Object.keys(STYLES)); oneOf('palette', Object.keys(PALETTES)); oneOf('theme', THEMES); oneOf('border', Object.keys(BORDERS)); oneOf('wax', Object.keys(WAX));
const forms = v.form === 'all' ? FORMS : (v.form ?? 'shield').split(',');
for (const f of forms) if (!FORMS.includes(f)) die(`Unknown form "${f}". Use one of: ${FORMS.join(', ')}, all.`);
const count = Number(v.count ?? 1), complexity = v.complexity ? Number(v.complexity) : undefined;
if (!Number.isInteger(count) || count < 1) die('--count must be a whole number above 0.');
if (complexity !== undefined && ![1, 2, 3, 4, 5].includes(complexity)) die('--complexity must be 1 to 5.');
if (v.png && !(Number(v.png) > 0)) die('--png must be a width in pixels.');

const seed = v.seed ?? Math.random().toString(36).slice(2, 9), out = v.out ?? 'out';
let Resvg;
if (v.png) ({ Resvg } = (await import('@resvg/resvg-js').catch(() => die('PNG output needs @resvg/resvg-js. Run npm install first.'))).default);
if (!v.print) mkdirSync(out, { recursive: true });
const index = [];
try {
  for (let i = 0; i < count; i++) {
    const s = count > 1 ? `${seed}-${i + 1}` : seed, d = generate(s, { complexity, theme: v.theme, blazon: v.blazon });
    console.log(`${s}  ${d.name}: ${d.blazon}`);
    if (v.print) continue;
    for (const form of forms) {
      const file = `${s.replace(/[^\w-]+/g, '_')}-${form}`, svg = render(d, { form, style: v.style, palette: v.palette, parts: { border: v.border, wax: v.wax } });
      writeFileSync(join(out, `${file}.svg`), svg);
      if (Resvg) writeFileSync(join(out, `${file}.png`), new Resvg(svg, { fitTo: { mode: 'width', value: Number(v.png) } }).render().asPng());
    }
    index.push(d);
  }
} catch (e) {
  die(e instanceof BlazonError ? `Could not read the blazon. ${e.message}` : e.stack);
}
if (!v.print) writeFileSync(join(out, 'index.json'), JSON.stringify(index, null, 2));
