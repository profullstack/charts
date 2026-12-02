import $ from '../src/index.js';

globalThis.pfcharts = $;
if (globalThis.$ === undefined) globalThis.$ = $;
