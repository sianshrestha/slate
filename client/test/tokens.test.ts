import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(`${import.meta.dirname}/../src/styles/tokens.css`, 'utf8');

// Reads the hex colours of the rule that starts with the given selector.
function colours(selector: string): Map<string, string> {
  const start = css.indexOf(selector);
  const rule = css.slice(start, css.indexOf('}', start));
  return new Map(
    [...rule.matchAll(/--slate-([\w-]+): (#[0-9a-f]{6});/g)].map((m) => [m[1] ?? '', m[2] ?? '']),
  );
}

const themes = {
  day: colours(":root,\n[data-theme='day'] {"),
  night: colours("[data-theme='night'] {"),
};

// Relative luminance as WCAG 2 defines it.
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [dark = 0, light = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

/** Text and the backgrounds it is used on. */
const TEXT_ON: Record<string, string[]> = {
  text: ['canvas', 'surface', 'surface-sunken', 'accent-soft', 'danger-soft'],
  'text-secondary': ['canvas', 'surface', 'surface-sunken'],
  'text-muted': ['canvas', 'surface'],
  'text-inverse': ['surface-inverse'],
  'on-accent': ['accent', 'accent-hover'],
  'accent-ink': ['canvas', 'surface'],
  'golden-ink': ['golden-soft'],
  danger: ['surface', 'danger-soft'],
  warning: ['surface', 'warning-soft'],
  info: ['surface', 'info-soft'],
  success: ['surface', 'success-soft'],
};

describe('design tokens', () => {
  it('defines the same colours in both themes', () => {
    expect(themes.day.size).toBeGreaterThan(25);
    expect([...themes.night.keys()]).toEqual([...themes.day.keys()]);
  });

  it('maps every colour to a Tailwind utility', () => {
    for (const name of themes.day.keys()) {
      expect(css).toContain(`--color-${name}: var(--slate-${name});`);
    }
  });

  describe.each(['day', 'night'] as const)('T-UI-04 contrast of the %s theme', (theme) => {
    const colour = (name: string) => {
      const value = themes[theme].get(name);
      if (value === undefined) throw new Error(`No colour "${name}" in the ${theme} theme.`);
      return value;
    };

    const pairs = Object.entries(TEXT_ON).flatMap(([text, grounds]) =>
      grounds.map((ground) => [text, ground] as const),
    );
    it.each(pairs)('%s on %s is readable (4.5:1)', (text, ground) => {
      expect(contrast(colour(text), colour(ground))).toBeGreaterThanOrEqual(4.5);
    });

    it.each(['control-border', 'focus-ring'])('%s is visible (3:1)', (line) => {
      expect(contrast(colour(line), colour('canvas'))).toBeGreaterThanOrEqual(3);
      expect(contrast(colour(line), colour('surface'))).toBeGreaterThanOrEqual(3);
    });
  });
});
