import { describe, it, expect } from 'vitest';
import { sma, ema, wma, bollinger, rsi, macd, vwap, atr, stochastic, heikinAshi, parseIndicator } from '../src/indicators.js';
import { parseTf, resample, bucket, toBar } from '../src/candlestick.js';

const close = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const bars = (vals) => vals.map((c, i) => ({ time: i * 6e4, open: c, high: c + 1, low: c - 1, close: c, volume: 10 }));

describe('moving averages', () => {
  it('sma', () => expect(sma([1, 2, 3, 4, 5], 3)).toEqual([null, null, 2, 3, 4]));
  it('sma skips leading nulls', () => expect(sma([null, 1, 2, 3], 2)).toEqual([null, null, 1.5, 2.5]));
  it('ema seeds with sma then smooths', () => expect(ema([1, 2, 3, 4, 5], 3)).toEqual([null, null, 2, 3, 4]));
  it('wma', () => expect(wma([1, 2, 3], 3)[2]).toBeCloseTo((1 + 4 + 9) / 6));
});

describe('oscillators and bands', () => {
  it('bollinger on a flat series collapses to the mean', () => {
    const r = bollinger(close(25, () => 10), 20, 2);
    expect(r.mid[19]).toBe(10);
    expect(r.upper[24]).toBe(10);
    expect(r.lower[24]).toBe(10);
    expect(r.upper[18]).toBeNull();
  });
  it('rsi is 100 on a straight rise and 0 on a straight fall', () => {
    expect(rsi(close(20, (i) => i), 14)[19]).toBe(100);
    expect(rsi(close(20, (i) => 20 - i), 14)[19]).toBe(0);
    expect(rsi(close(20, (i) => i), 14)[13]).toBeNull();
  });
  it('rsi stays within 0..100 on noise', () => {
    const r = rsi(close(200, (i) => 100 + Math.sin(i) * 5 + (i % 7)), 14).filter((v) => v != null);
    expect(Math.min(...r)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...r)).toBeLessThanOrEqual(100);
  });
  it('macd is zero on a flat series and warms up at slow + signal - 2', () => {
    const r = macd(close(60, () => 5));
    expect(r.macd[25]).toBe(0);
    expect(r.signal[33]).toBe(0);
    expect(r.signal[32]).toBeNull();
    expect(r.hist[40]).toBe(0);
  });
  it('vwap equals typical price with constant volume on a flat series', () => {
    expect(vwap(bars([10, 10, 10]))).toEqual([10, 10, 10]);
  });
  it('atr of constant 2-wide bars is 2', () => {
    expect(atr(bars(close(20, () => 10)), 14)[19]).toBe(2);
  });
  it('stochastic is 50 at the middle of the range', () => {
    const b = bars(close(20, () => 10));
    expect(stochastic(b, 14, 3).k[19]).toBe(50);
  });
  it('heikin-ashi keeps high/low around open/close', () => {
    const ha = heikinAshi(bars([1, 3, 2, 5]));
    for (const b of ha) {
      expect(b.high).toBeGreaterThanOrEqual(Math.max(b.open, b.close));
      expect(b.low).toBeLessThanOrEqual(Math.min(b.open, b.close));
    }
  });
});

describe('specs', () => {
  it('parses defaults and params', () => {
    expect(parseIndicator('sma')).toMatchObject({ name: 'sma', params: [20], id: 'sma:20' });
    expect(parseIndicator('BB:10:3')).toMatchObject({ name: 'bb', params: [10, 3] });
    expect(() => parseIndicator('nope')).toThrow(/Unknown indicator/);
  });
});

describe('timeframes', () => {
  it('parses', () => {
    expect(parseTf('5m')).toBe(300000);
    expect(parseTf('4h')).toBe(4 * 3600000);
    expect(parseTf('1D')).toBe(86400000);
    expect(() => parseTf('5x')).toThrow();
  });
  it('weeks start on Monday (UTC)', () => {
    const t = Date.UTC(2026, 11, 2, 15); // Wednesday
    expect(new Date(bucket(t, parseTf('1W'))).getUTCDay()).toBe(1);
  });
  it('resamples 1m into 5m OHLCV', () => {
    const b = [1, 5, 2, 8, 3, 4].map((c, i) => ({ time: i * 6e4, open: c, high: c, low: c, close: c, volume: 1 }));
    const r = resample(b, parseTf('5m'));
    expect(r).toHaveLength(2);
    expect(r[0]).toEqual({ time: 0, open: 1, high: 8, low: 1, close: 3, volume: 5 });
    expect(r[1]).toEqual({ time: 300000, open: 4, high: 4, low: 4, close: 4, volume: 1 });
  });
  it('reads common bar shapes', () => {
    expect(toBar([1700000000, 1, 2, 0.5, 1.5, 9])).toEqual({ time: 1700000000000, open: 1, high: 2, low: 0.5, close: 1.5, volume: 9 });
    expect(toBar({ t: '2026-01-01T00:00:00Z', o: 1, h: 2, l: 0, c: 1 }).time).toBe(Date.UTC(2026, 0, 1));
  });
});
