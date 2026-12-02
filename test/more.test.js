import { describe, it, expect, beforeEach, vi } from 'vitest';
import $ from '../src/index.js';

beforeEach(() => {
  document.body.innerHTML = '<div id="c"></div>';
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

const label = () => document.querySelector('#c .pfc-svg')?.getAttribute('aria-label');
const live = () => document.querySelector('#c [aria-live]').textContent;
const key = (k, sel = '.pfc-plot') => document.querySelector(`#c ${sel}`).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));

describe('cartesian modes', () => {
  it('percent stacking sums each row to 100', () => {
    $('#c').chart('bar', [{ m: 'a', x: 1, y: 3 }, { m: 'b', x: 2, y: 2 }], { stacked: 'percent' });
    key('ArrowRight');
    expect(live()).toBe('a: x 25%, y 75%');
  });
  it('combo draws named series as lines over bars', () => {
    $('#c').chart('combo', [{ m: 'a', rev: 5, margin: 2 }, { m: 'b', rev: 6, margin: 3 }], { line: 'margin' });
    expect(document.querySelectorAll('.pfc-bar')).toHaveLength(2);
    expect(document.querySelectorAll('.pfc-line')).toHaveLength(1);
  });
  it('bubble sizes points and reads the size', () => {
    $('#c').chart('bubble', [{ x: 1, y: 2, pop: 10 }, { x: 2, y: 3, pop: 40 }], { y: 'y', size: 'pop' });
    const rs = [...document.querySelectorAll('.pfc-bubble')].map((c) => +c.getAttribute('r'));
    expect(Math.max(...rs)).toBeCloseTo(26);
    key('End');
    expect(live()).toMatch(/y 3 \(pop 40\)/);
  });
});

describe('new chart types', () => {
  it('histogram bins values', () => {
    $('#c').chart('histogram', [1, 2, 2, 3, 3, 3, 4, 9], { bins: 4 });
    expect(label()).toMatch(/Histogram of 8 values from 1 to 9/);
    expect(document.querySelectorAll('#c tbody tr').length).toBeGreaterThan(1);
    key('ArrowRight');
    expect(live()).toMatch(/: \d+ values?/);
  });

  it('heatmap from rows and from a matrix', () => {
    $('#c').chart('heatmap', [{ day: 'Mon', hour: '9', n: 3 }, { day: 'Tue', hour: '9', n: 7 }]);
    expect(label()).toMatch(/Highest 7 at 9, Tue/);
    $('#c').chart('heatmap', { x: ['a', 'b'], y: ['r1'], values: [[1, -1]] });
    expect(document.querySelectorAll('.pfc-cell')).toHaveLength(2);
    key('End');
    expect(live()).toBe('r1, b: −1');
  });

  it('calendar counts a list of events per day', () => {
    $('#c').chart('calendar', ['2026-11-30', '2026-11-30', '2026-12-01'], { unit: 'commits' });
    expect(label()).toMatch(/3 commits over 2 active days\. Busiest Mon, Nov 30, 2026 with 2/);
    key('End');
    expect(live()).toBe('Tue, Dec 1, 2026: 1 commits');
  });

  it('gauge is a meter', () => {
    $('#c').chart('gauge', 72, { label: 'CPU', format: '.0f' });
    const plot = document.querySelector('#c .pfc-plot');
    expect(plot.getAttribute('role')).toBe('meter');
    expect(plot.getAttribute('aria-valuenow')).toBe('72');
    expect(plot.getAttribute('aria-valuetext')).toMatch(/CPU: 72 on a scale of 0 to 100/);
  });

  it('radar per-axis announcements and legend', () => {
    $('#c').chart('radar', [{ skill: 'Speed', A: 3, B: 5 }, { skill: 'Power', A: 4, B: 2 }, { skill: 'Range', A: 5, B: 1 }]);
    expect(label()).toMatch(/A strongest on Range/);
    key('ArrowRight');
    expect(live()).toBe('Speed: A 3, B 5');
    expect(document.querySelectorAll('.pfc-legend button')).toHaveLength(2);
  });

  it('treemap with groups', () => {
    $('#c').chart('treemap', [{ name: 'a', team: 'x', v: 6 }, { name: 'b', team: 'x', v: 2 }, { name: 'c', team: 'y', v: 2 }], { group: 'team', value: 'v', width: 400 });
    expect(document.querySelectorAll('.pfc-tm-leaf')).toHaveLength(3);
    expect(label()).toMatch(/x \/ a 6 \(60\.0%\)/);
  });

  it('funnel conversion', () => {
    $('#c').chart('funnel', { Visits: 1000, Signups: 100, Paid: 10 });
    expect(label()).toMatch(/Overall conversion 1\.0%/);
    key('End');
    expect(live()).toBe('Paid: 10, 1.0% of the first step, 10.0% of Signups');
  });

  it('waterfall runs a total and prints signs', () => {
    $('#c').chart('waterfall', { Q1: 100, Q2: -30, Q3: 50 });
    expect(label()).toMatch(/Q2 −30.*Ends at 120/);
    key('End');
    expect(live()).toBe('Total: 120');
  });

  it('waterfall drops value labels that would collide on a narrow chart', () => {
    const steps = { Start: 42900, New: 6400, Expansion: 2100, Contraction: -900, Churn: -1300 };
    $('#c').chart('waterfall', steps, { width: 900, total: true, format: '$,.0f' });
    expect(document.querySelectorAll('#c .pfc-bar-value').length).toBe(6);
    document.body.innerHTML = '<div id="c"></div>';
    $('#c').chart('waterfall', steps, { width: 260, total: true, format: '$,.0f' });
    expect(document.querySelectorAll('#c .pfc-bar-value').length).toBeLessThan(6);
  });

  it('ranking sorts largest first', () => {
    $('#c').chart('ranking', { a: 1, b: 9, c: 5 });
    key('ArrowRight');
    expect(live()).toBe('#1 b: 9');
  });

  it('boxplot quartiles and outliers', () => {
    $('#c').chart('boxplot', { A: [1, 2, 3, 4, 5, 6, 7, 8, 100] });
    key('ArrowRight');
    expect(live()).toMatch(/A: median 5, middle half 3 to 7, range 1 to 8, 9 values, 1 outlier/);
  });

  it('stat tile with delta and sparkline', () => {
    $('#c').chart('stat', { value: 120, previous: 100, trend: [90, 100, 120] }, { title: 'MRR', prefix: '$' });
    expect(document.querySelector('.pfc-stat-value').textContent).toBe('$120');
    expect(document.querySelector('.pfc-stat-delta').textContent).toMatch(/up 20\.0% vs previous/);
    expect(document.querySelector('.pfc-spark')).not.toBeNull();
  });

  it('depth: cumulative bids and asks, spread, live update', () => {
    const c = $('#c').chart('depth', { bids: [[99, 1], [98, 2]], asks: [[101, 1.5], [102, 1]] });
    expect(label()).toMatch(/Best bid 99, best ask 101, spread 2/);
    expect(document.querySelectorAll('.pfc-depth-line')).toHaveLength(2);
    key('Home');
    expect(live()).toBe('Bid 98: size 2, cumulative 3');
    key('End');
    expect(live()).toBe('Ask 102: size 1, cumulative 2.5');
    c.update({ bids: [[100, 1]], asks: [[100.5, 1]] });
    expect(label()).toMatch(/spread 0\.5/);
  });
});

describe('candlestick markers', () => {
  const t0 = Date.UTC(2026, 0, 1);
  const bars = Array.from({ length: 50 }, (_, i) => ({ time: t0 + i * 6e4, open: 10, high: 11, low: 9, close: 10.5, volume: 1 }));
  it('announces buy and sell markers on their candle, across timeframes', () => {
    const c = $('#c').chart('candlestick', bars, { markers: [{ time: t0 + 49 * 6e4, side: 'buy', price: 10.2, size: 0.5 }] });
    c.mark({ time: t0 + 49 * 6e4 + 1000, side: 'sell', text: 'TP' });
    expect(c.markers()).toHaveLength(2);
    key('End', '.pfc-stage');
    expect(live()).toMatch(/Buy 0\.5 at 10\.20\. Sell \(TP\)\./);
    c.timeframe('5m');
    key('End', '.pfc-stage');
    expect(live()).toMatch(/Buy 0\.5 at 10\.20/);
    expect(document.querySelector('.pfc-ohlc').textContent).toMatch(/▲ Buy/);
  });
});
