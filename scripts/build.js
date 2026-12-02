// Bundles for people without a bundler: dist/charts.js (ESM) and dist/charts.global.js
// (script tag; sets window.pfcharts, and window.$ only when $ is free, so jQuery is safe).
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { css } from '../src/style.js';

mkdirSync('dist', { recursive: true });
writeFileSync('dist/charts.css', css.trim() + '\n');
const common = { bundle: true, minify: true, sourcemap: true, target: 'es2020', legalComments: 'none' };
await build({ ...common, entryPoints: ['src/index.js'], format: 'esm', outfile: 'dist/charts.js' });
await build({ ...common, entryPoints: ['scripts/global-entry.js'], format: 'iife', outfile: 'dist/charts.global.js' });
// The demo page (docs/, served at profullstack.com/charts) loads ./charts.js.
copyFileSync('dist/charts.js', 'docs/charts.js');
copyFileSync('dist/charts.css', 'docs/charts.css');
console.log('built dist/charts.js, dist/charts.global.js, dist/charts.css');
