import { describe, it, expect } from 'vitest';
import { css } from '../src/style.js';

describe('theme inherits @profullstack/css tokens', () => {
  it('chains every base color to a --pf-* token with a fallback', () => {
    for (const [pfc, pf] of [
      ['--pfc-text', '--pf-color-ink'],
      ['--pfc-muted', '--pf-color-ink-muted'],
      ['--pfc-bg', '--pf-color-surface'],
      ['--pfc-grid', '--pf-color-border'],
      ['--pfc-up', '--pf-color-success'],
      ['--pfc-down', '--pf-color-danger'],
      ['--pfc-focus', '--pf-color-focus'],
    ]) {
      expect(css).toMatch(new RegExp(`${pfc}: var\\(${pf}, [^)]+\\)`));
    }
    expect(css).toContain('var(--pf-radius-md, 8px)');
    expect(css).toContain('var(--pf-font-sans,');
  });

  it('lets data-theme="light" on the root beat an OS dark preference', () => {
    expect(css).toContain(':root:not([data-theme="light"]) .pfc');
  });
});
