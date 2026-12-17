import { describe, expect, it } from 'vitest';
import {
  EXAMPLE_THEME,
  PRESET_THEMES,
  type ThemeFile,
  fontFamilyOf,
  nextThemeId,
  parseThemeFile,
  themeCss,
  withFont,
  withFontUse,
  withoutFont,
} from './themes';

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

describe('theme fonts', () => {
  const data = 'data:font/woff2;base64,AAAA';
  it('keeps valid fonts and writes @font-face', () => {
    const theme = parseThemeFile(JSON.stringify({ name: 'F', fonts: [{ family: 'My Font', data }] }));
    expect(theme?.fonts).toEqual([{ family: 'My Font', data }]);
    expect(themeCss({ ...theme!, id: 'c1' })).toContain(
      "@font-face { font-family: 'My Font'; src: url('" + data + "')",
    );
  });
  it('drops fonts with unsafe names or data', () => {
    const bad = [
      { family: "x'; } body { ", data },
      { family: 'Ok', data: 'https://evil.example/f.woff2' },
      { family: 'Ok', data: "data:font/woff2;base64,AA');}" },
    ];
    expect(parseThemeFile(JSON.stringify({ name: 'F', dark: { bg: '#000' }, fonts: bad }))?.fonts).toBeUndefined();
  });
  it('adds, uses and removes a font', () => {
    let t: ThemeFile = withFont({ name: 'T' } as ThemeFile, { family: 'Foo', data });
    t = withFontUse(t, 'font-body', 'Foo');
    expect(t.shared?.['font-body']).toContain("'Foo'");
    t = withoutFont(t, 'Foo');
    expect(t.fonts).toEqual([]);
    expect(t.shared?.['font-body']).toBeUndefined();
  });
  it('derives a family from a file name', () => {
    expect(fontFamilyOf('Fira-Code_Bold.woff2')).toBe('Fira Code Bold');
  });
});

describe('preset themes', () => {
  it('survive parsing and have unique ids', () => {
    for (const theme of PRESET_THEMES) expect(parseThemeFile(JSON.stringify(theme))).not.toBeNull();
    expect(new Set(PRESET_THEMES.map((t) => t.id)).size).toBe(PRESET_THEMES.length);
  });
});
