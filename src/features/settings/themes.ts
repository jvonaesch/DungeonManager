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

/** A font file a theme brings along, as a data URL (so the theme stays one file, and works offline). */
export interface ThemeFont {
  /** The name to use it by in `font-body` / `font-heading` (letters, digits and spaces). */
  family: string;
  /** `data:font/woff2;base64,…` and the like. */
  data: string;
}

/** The biggest font file a theme takes (before base64), so the settings in localStorage stay small. */
export const MAX_FONT_BYTES = 400 * 1024;

const FONT_FAMILY = /^[A-Za-z0-9][A-Za-z0-9 ]{0,39}$/;
const FONT_DATA =
  /^data:(?:font\/(?:woff2?|ttf|otf|sfnt)|application\/(?:font-woff2?|x-font-(?:ttf|otf|woff)|octet-stream));base64,[A-Za-z0-9+/]+={0,2}$/;

export interface ThemeFile {
  name: string;
  /** Font files, usable by their family name in the fonts of `shared`. */
  fonts?: ThemeFont[];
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
  const fonts = Array.isArray(data.fonts)
    ? data.fonts.flatMap((f: unknown): ThemeFont[] => {
        const { family, data: url } = (f ?? {}) as Record<string, unknown>;
        return typeof family === 'string' &&
          typeof url === 'string' &&
          FONT_FAMILY.test(family.trim()) &&
          url.length <= MAX_FONT_BYTES * 1.4 &&
          FONT_DATA.test(url)
          ? [{ family: family.trim(), data: url }]
          : [];
      })
    : [];
  const theme: ThemeFile = {
    name,
    ...(fonts.length ? { fonts } : {}),
    dark: pick(data.dark, THEME_COLOR_TOKENS),
    light: pick(data.light, THEME_COLOR_TOKENS),
    shared: pick(data.shared, THEME_SHARED_TOKENS),
  };
  const count =
    Object.keys(theme.dark ?? {}).length +
    Object.keys(theme.light ?? {}).length +
    Object.keys(theme.shared ?? {}).length +
    fonts.length;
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
  // The only place a `url(` is written: the app writes it, from font files that were checked (`FONT_DATA`).
  const faces = (theme.fonts ?? [])
    .filter((f) => FONT_FAMILY.test(f.family) && FONT_DATA.test(f.data))
    .map((f) => `@font-face { font-family: '${f.family}'; src: url('${f.data}'); font-display: swap; }`);
  return [
    ...faces,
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

/** A theme with the font file added (a font of that family is replaced). */
export function withFont<T extends ThemeFile>(theme: T, font: ThemeFont): T {
  return { ...theme, fonts: [...(theme.fonts ?? []).filter((f) => f.family !== font.family), font] };
}

/** The family name for a font file: its name without the extension, reduced to what a family name may hold. */
export function fontFamilyOf(fileName: string): string {
  const base = fileName
    .replace(/\.[^.]*$/, '')
    .replace(/[^A-Za-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return (base || 'Imported font').slice(0, 40);
}

/** A theme that uses `family` for its body text or headings (`fallback`: what to use when it fails to load). */
export function withFontUse<T extends ThemeFile>(theme: T, token: 'font-body' | 'font-heading', family: string): T {
  return {
    ...theme,
    shared: { ...theme.shared, [token]: `'${family}', ${token === 'font-body' ? 'sans-serif' : 'serif'}` },
  };
}

/** A theme without a font file, and without the uses of it. */
export function withoutFont<T extends ThemeFile>(theme: T, family: string): T {
  const shared = Object.fromEntries(
    Object.entries(theme.shared ?? {}).filter(([, value]) => !String(value).includes(`'${family}'`)),
  );
  return { ...theme, fonts: (theme.fonts ?? []).filter((f) => f.family !== family), shared };
}

/**
 * Ready-made themes that come with the app, listed next to Default and Futuristic (ids `preset-…`). They are plain theme
 * files, so each can be downloaded (right-click in the settings) as a start for an own theme. Colours only, the fonts
 * stay the app's own.
 */
const PRESET_FILES: ThemeFile[] = [
  EXAMPLE_THEME,
  {
    name: 'Forest',
    dark: { bg: '#0f1713', surface: '#15201a', 'surface-raised': '#1c2a22', 'mana-1': '#7bc47f', 'mana-2': '#d4c26a' },
    light: { bg: '#e6eee6', surface: '#eef4ee', 'mana-1': '#2f7a3a', 'mana-2': '#8a7a1c' },
  },
  {
    name: 'Parchment',
    dark: { bg: '#1d1a14', surface: '#26221a', 'surface-raised': '#302b21', 'mana-1': '#d9b66a', 'mana-2': '#c47a4a' },
    light: { bg: '#f2e8d2', surface: '#f8f0dd', 'surface-raised': '#fffaf0', 'mana-1': '#8c5a14', 'mana-2': '#a0412a' },
    shared: { radius: '2px' },
  },
  {
    name: 'Deep sea',
    dark: { bg: '#0b1620', surface: '#102130', 'surface-raised': '#162b3f', 'mana-1': '#4fc3d9', 'mana-2': '#6f8cff' },
    light: { bg: '#e3eef4', surface: '#edf5f9', 'mana-1': '#0b6f86', 'mana-2': '#3a54c9' },
  },
  {
    name: 'Amethyst',
    dark: { bg: '#15111d', surface: '#1d1828', 'surface-raised': '#262033', 'mana-1': '#b58cf0', 'mana-2': '#f07cb8' },
    light: { bg: '#ece6f4', surface: '#f4eff9', 'mana-1': '#6b3fb5', 'mana-2': '#b5336f' },
  },
  {
    name: 'Ink',
    dark: {
      bg: '#000000',
      surface: '#0a0a0a',
      'surface-raised': '#141414',
      border: '#2a2a2a',
      'mana-1': '#ffffff',
      'mana-2': '#bdbdbd',
      'on-mana': '#000000',
    },
    light: {
      bg: '#ffffff',
      surface: '#f4f4f4',
      'surface-raised': '#ffffff',
      border: '#cfcfcf',
      'mana-1': '#000000',
      'mana-2': '#4a4a4a',
      'on-mana': '#ffffff',
    },
    shared: { radius: '0px' },
  },
];

export const PRESET_THEMES: CustomTheme[] = PRESET_FILES.map((t) => ({
  ...t,
  id: `preset-${t.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
}));
