import { describe, expect, it } from 'vitest';
import { EXAMPLE_THEME, nextThemeId, parseThemeFile, themeCss } from './themes';

describe('parseThemeFile', () => {
  it('keeps the known tokens of a valid theme', () => {
    const theme = parseThemeFile(JSON.stringify(EXAMPLE_THEME));
    expect(theme.name).toBe('Ember');
    expect(theme.dark?.['mana-1']).toBe('#f0a04b');
    expect(theme.shared?.radius).toBe('3px');
  });
  it('drops unknown tokens and unsafe values', () => {
    const theme = parseThemeFile(
      JSON.stringify({
        name: 'X',
        dark: { bg: '#000', surface: 'red; } body { display: none', text: 'url(http://x/y)', nope: '#fff' },
        shared: { 'font-body': "'Segoe UI', sans-serif" },
      }),
    );
    expect(theme.dark).toEqual({ bg: '#000' });
    expect(theme.shared).toEqual({ 'font-body': "'Segoe UI', sans-serif" });
  });
  it('explains what is wrong', () => {
    expect(() => parseThemeFile('nope')).toThrow('not a JSON');
    expect(() => parseThemeFile('{"dark":{"bg":"#000"}}')).toThrow('"name"');
    expect(() => parseThemeFile('{"name":"A","dark":{"zzz":"#000"}}')).toThrow('no known');
  });
});

describe('themeCss', () => {
  it('writes one rule per appearance, scoped to the theme id', () => {
    const css = themeCss({ ...parseThemeFile(JSON.stringify(EXAMPLE_THEME)), id: 'custom-2' });
    expect(css).toContain(":root[data-color-theme='custom-2'][data-theme='dark'] { --color-bg: #1a1210;");
    expect(css).toContain("[data-theme='light'] { --color-bg: #efe6df;");
    expect(css).toContain('--radius: 3px;');
  });
  it('is empty without a theme', () => expect(themeCss(undefined)).toBe(''));
});

describe('nextThemeId', () => {
  it('counts up', () => {
    expect(nextThemeId([])).toBe('custom-1');
    expect(
      nextThemeId([
        { id: 'custom-1', name: 'a' },
        { id: 'custom-4', name: 'b' },
      ]),
    ).toBe('custom-5');
  });
});
