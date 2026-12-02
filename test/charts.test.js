import { describe, it, expect, beforeEach, vi } from 'vitest';
import $ from '../src/index.js';

beforeEach(() => {
  document.body.innerHTML = '<div id="c" style="width:600px"></div>';
  // jsdom has no canvas; keep its "not implemented" noise out of the test output.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

const rows = [
  { month: 'Jan', sales: 10, costs: 4 },
  { month: 'Feb', sales: 14, costs: 6 },
  { month: 'Mar', sales: 9, costs: 7 },
];

describe('$ api', () => {
  it('draws a line chart with a description, table and legend', () => {
    const c = $('#c').chart('line', rows, { title: 'Sales' });
    const svg = document.querySelector('#c .pfc-svg');
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toMatch(/sales: 3 values, lowest 9 at Mar, highest 14 at Feb/);
    expect(document.querySelectorAll('#c tbody tr')).toHaveLength(3);
    expect(document.querySelectorAll('.pfc-legend button')).toHaveLength(2);
    expect(document.querySelector('figcaption').textContent).toBe('Sales');
    expect(c.kind).toBe('line');
  });

  it('legend buttons hide and show series', () => {
    $('#c').chart('line', rows);
    document.querySelector('.pfc-legend button').click();
    expect(document.querySelectorAll('.pfc-line')).toHaveLength(1);
    expect(document.querySelector('.pfc-legend button').getAttribute('aria-pressed')).toBe('false');
  });

  it('keyboard moves through values and announces them', () => {
    $('#c').chart('bar', rows);
    const plot = document.querySelector('.pfc-plot');
    plot.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(document.querySelector('[aria-live]').textContent).toBe('Jan: sales 10, costs 4');
    plot.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(document.querySelector('[aria-live]').textContent).toBe('Mar: sales 9, costs 7');
  });

  it('accepts plain numbers and objects', () => {
    $('#c').chart('bar', [3, 1, 4]);
    expect(document.querySelectorAll('.pfc-bar')).toHaveLength(3);
    $('#c').chart('pie', { apples: 3, pears: 5, plums: 2 });
    expect(document.querySelectorAll('.pfc-slice')).toHaveLength(3);
    expect(document.querySelector('svg').getAttribute('aria-label')).toMatch(/pears: 5 \(50\.0%\)/);
  });

  it('$.chart makes a detached chart; config-object form works', () => {
    const c = $.chart('donut', { a: 1, b: 1 });
    expect(c.el.isConnected).toBe(false);
    expect(c.el.querySelector('.pfc-center-value').textContent).toBe('2');
    const d = $.chart({ type: 'area', data: rows, stacked: true });
    expect(d.el.querySelectorAll('.pfc-area')).toHaveLength(2);
  });

  it('update replaces data; a second chart replaces the first', () => {
    const c = $('#c').chart('scatter', [{ x: 1, y: 2 }, { x: 2, y: 3 }]);
    expect(document.querySelectorAll('.pfc-point')).toHaveLength(2);
    c.update([{ x: 1, y: 2 }, { x: 2, y: 3 }, { x: 3, y: 1 }]);
    expect(document.querySelectorAll('.pfc-point')).toHaveLength(3);
    $('#c').chart('sparkline', [1, 2, 3]);
    expect(document.querySelectorAll('#c svg')).toHaveLength(1);
    expect(document.querySelector('#c title').textContent).toMatch(/trend up from 1 to 3/);
  });

  it('time x axes accept ISO strings', () => {
    $('#c').chart('line', [{ date: '2026-01-01', v: 1 }, { date: '2026-02-01', v: 2 }]);
    expect(document.querySelector('svg').getAttribute('aria-label')).toMatch(/Jan 1, 2026/);
  });

  it('pie groups the long tail into Other', () => {
    const data = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`k${i}`, 12 - i]));
    $('#c').chart('pie', data, { max: 5 });
    expect(document.querySelectorAll('.pfc-slice')).toHaveLength(5);
    expect(document.querySelector('.pfc-legend').textContent).toMatch(/Other/);
  });

  it('throws a helpful error on unknown types', () => {
    expect(() => $('#c').chart('radar', [])).toThrow(/unknown chart type "radar"/);
  });

  it('injects the stylesheet once', () => {
    $('#c').chart('bar', [1]);
    $('#c').chart('bar', [2]);
    expect(document.querySelectorAll('style[data-pfc]')).toHaveLength(1);
  });
});

describe('candlestick', () => {
  const t0 = Date.UTC(2026, 0, 1);
  const bars = Array.from({ length: 300 }, (_, i) => {
    const c = 100 + Math.sin(i / 10) * 5;
    return { time: t0 + i * 6e4, open: c - 0.5, high: c + 1, low: c - 1, close: c, volume: 100 + i };
  });

  it('renders toolbar, timeframes and an accessible summary', () => {
    const c = $('#c').chart('candlestick', bars, { title: 'TEST/USD', indicators: ['volume', 'sma:20', 'rsi'] });
    const tfs = [...document.querySelectorAll('.pfc-group button')].map((b) => b.textContent);
    expect(tfs).toEqual(['1m', '5m', '15m', '1h', '4h', '1D', '1W']);
    expect(document.querySelector('canvas').getAttribute('aria-label')).toMatch(/TEST\/USD candles chart, 1m candles/);
    expect(c.indicators).toEqual(['volume', 'sma:20', 'rsi:14']);
    expect(document.querySelector('.pfc-ohlc').textContent).toMatch(/SMA 20/);
  });

  it('switches timeframe by resampling', () => {
    const c = $('#c').chart('candlestick', bars);
    c.timeframe('5m');
    expect(c.data).toHaveLength(60);
    expect(c.timeframe()).toBe('5m');
    expect(() => c.timeframe('30s')).toThrow(/finer/);
  });

  it('live ticks update the forming candle and open new ones', () => {
    const c = $('#c').chart('candlestick', bars);
    const last = bars[bars.length - 1];
    c.push({ time: last.time + 1000, price: 200, volume: 5 });
    let d = c.data;
    expect(d).toHaveLength(300);
    expect(d[299]).toMatchObject({ high: 200, close: 200 });
    c.push({ time: last.time + 61000, price: 150 });
    d = c.data;
    expect(d).toHaveLength(301);
    expect(d[300]).toMatchObject({ open: 200, close: 150, low: 150 });
    expect(document.querySelector('.pfc-live').hidden).toBe(false);
  });

  it('pushes whole bars too, and starts empty', () => {
    const c = $('#c').chart('candlestick', []);
    c.push({ time: t0, open: 1, high: 2, low: 0.5, close: 1.5, volume: 1 });
    c.push({ time: t0, open: 1, high: 3, low: 0.5, close: 2.5, volume: 2 });
    c.push({ time: t0 + 6e4, open: 2.5, high: 3, low: 2, close: 2.8 });
    expect(c.data).toHaveLength(2);
    expect(c.data[0].close).toBe(2.5);
  });

  it('indicators, chart types and keyboard announcements', () => {
    const c = $('#c').chart('candlestick', bars, { indicators: [] });
    c.addIndicator('macd').addIndicator('bb:20:2').removeIndicator('macd');
    expect(c.indicators).toEqual(['bb:20:2']);
    c.type('heikin');
    expect(c.type()).toBe('heikin');
    expect(() => c.type('pie')).toThrow();
    const stage = document.querySelector('.pfc-stage');
    stage.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(document.querySelector('.pfc-trading [aria-live]').textContent).toMatch(/Open .* close .*BB upper/);
  });

  it('toolbar indicator checkboxes toggle indicators', () => {
    const c = $('#c').chart('candlestick', bars, { indicators: [] });
    const box = [...document.querySelectorAll('.pfc-menu-list label')].find((l) => l.textContent.includes('RSI')).querySelector('input');
    box.checked = true;
    box.dispatchEvent(new Event('change'));
    expect(c.indicators).toEqual(['rsi:14']);
  });

  it('destroy cleans up', () => {
    const c = $('#c').chart('candlestick', bars);
    c.destroy();
    expect(document.querySelector('#c').children).toHaveLength(0);
  });
});
