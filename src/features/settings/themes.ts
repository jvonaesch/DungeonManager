/**
 * Colour and font themes. A theme replaces the design tokens of `theme.css` (see docs/ui/Visual Style.md#Colour themes):
 * the built-in ones are written in CSS (`data-color-theme` on <html>), imported ones are JSON files with token values
 * that are checked here and turned into a style rule (`themeCss()`). JSON, not CSS, so an imported file can change
 * colours and fonts but cannot restyle or load anything else.
 */

/** Built-in colour themes: `default` (the slate look) and `futuristic`. */
export const BUILT_IN_THEMES = [
  { id: 'default', label: 'Default' },
  { id: 'futuristic', label: 'Futuristic' },
] as const;

/** The tokens a theme may set (the colours of `theme.css`, without the dark/light split). */
export const THEME_COLOR_TOKENS = [
  'bg',
  'surface',
  'surface-raised',
  'hover',
  'border',
  'border-strong',
  'text',
  'text-strong',
  'text-muted',
  'mana-1',
  'mana-2',
  'mana-soft',
  'on-mana',
  'danger',
  'crit',
  'focus',
] as const;
export type ThemeColorToken = (typeof THEME_COLOR_TOKENS)[number];

/** Other tokens: fonts and the corner radius. */
export const THEME_SHARED_TOKENS = ['font-body', 'font-heading', 'radius'] as const;

export interface ThemeFile {
  name: string;
  /** Colours for the dark and the light appearance; a mode that is left out keeps the default theme's colours. */
  dark?: Partial<Record<ThemeColorToken, string>>;
  light?: Partial<Record<ThemeColorToken, string>>;
  /** Fonts and radius, shared by both appearances (e.g. `"font-body": "'Segoe UI', sans-serif"`, `"radius": "2px"`). */
  shared?: Partial<Record<(typeof THEME_SHARED_TOKENS)[number], string>>;
}

export interface CustomTheme extends ThemeFile {
  /** `custom-` plus a counter, the value saved in the setting. */
  id: string;
}

/** A colour or length or font list: no way out of the declaration (`;`, braces, comments, `url(`, `@`, backslash). */
const SAFE_VALUE = /^[\w\s#%.,()'"/+\-*]+$/;
const isSafeValue = (v: unknown): v is string =>
  typeof v === 'string' && v.length <= 200 && SAFE_VALUE.test(v) && !/url\s*\(|expression|import|\/\*|\/\//i.test(v);

const pick = <K extends string>(source: unknown, allowed: readonly K[]): Partial<Record<K, string>> => {
  const out: Partial<Record<K, string>> = {};
  if (typeof source !== 'object' || source === null) return out;
  for (const key of allowed) {
    const value = (source as Record<string, unknown>)[key];
    if (isSafeValue(value)) out[key] = value.trim();
  }
  return out;
};

/** Reads a theme file: its name and the tokens that are known and safe. Throws a message the user can read. */
export function parseThemeFile(text: string): ThemeFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('This is not a JSON file.');
  }
  if (typeof raw !== 'object' || raw === null) throw new Error('A theme is a JSON object.');
  const data = raw as Record<string, unknown>;
  const name = typeof data.name === 'string' ? data.name.trim().slice(0, 40) : '';
  if (!name) throw new Error('The theme needs a "name".');
  const theme: ThemeFile = {
    name,
    dark: pick(data.dark, THEME_COLOR_TOKENS),
    light: pick(data.light, THEME_COLOR_TOKENS),
    shared: pick(data.shared, THEME_SHARED_TOKENS),
  };
  const count =
    Object.keys(theme.dark ?? {}).length +
    Object.keys(theme.light ?? {}).length +
    Object.keys(theme.shared ?? {}).length;
  if (!count) throw new Error('The theme sets no known colours or fonts.');
  return theme;
}

/** The next free id for an imported theme. */
export function nextThemeId(themes: readonly CustomTheme[]): string {
  const used = themes.map((t) => Number(t.id.replace('custom-', ''))).filter(Number.isFinite);
  return `custom-${Math.max(0, ...used) + 1}`;
}

const declarations = (tokens: Record<string, string | undefined> | undefined) =>
  Object.entries(tokens ?? {})
    .map(([name, value]) => `--${name.startsWith('font-') || name === 'radius' ? name : `color-${name}`}: ${value};`)
    .join(' ');

/** The style rules of an imported theme, for `<style id="dm-custom-theme">`; empty for no theme. */
export function themeCss(theme: CustomTheme | undefined): string {
  if (!theme) return '';
  const scope = `:root[data-color-theme='${theme.id}']`;
  return [
    theme.shared && Object.keys(theme.shared).length ? `${scope} { ${declarations(theme.shared)} }` : '',
    theme.dark && Object.keys(theme.dark).length ? `${scope}[data-theme='dark'] { ${declarations(theme.dark)} }` : '',
    theme.light && Object.keys(theme.light).length
      ? `${scope}[data-theme='light'] { ${declarations(theme.light)} }`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/** An example file for people who want to write their own theme. */
export const EXAMPLE_THEME: ThemeFile = {
  name: 'Ember',
  dark: { bg: '#1a1210', surface: '#221916', 'surface-raised': '#2c201c', 'mana-1': '#f0a04b', 'mana-2': '#e06a5a' },
  light: { bg: '#efe6df', surface: '#f6efe9', 'mana-1': '#b5560a', 'mana-2': '#a83a2e' },
  shared: { radius: '3px' },
};
