import { useEffect, useSyncExternalStore } from 'react';
import type { ContrastPreference, MotionPreference, ThemePreference } from './settingsStore';
import { useSettings } from './settingsStore';
import { PRESET_THEMES, themeCss } from './themes';

/**
 * Resolves the user's settings against the operating system preferences and
 * writes the result to <html data-theme data-motion data-contrast>.
 * CSS only reads these attributes. See docs/ui/Visual Style.md#Accessibility
 */
export interface ResolvedPreferences {
  theme: 'light' | 'dark';
  motion: 'reduced' | 'full';
  contrast: 'more' | 'normal';
}

export interface SystemPreferences {
  prefersLight: boolean;
  prefersReducedMotion: boolean;
  prefersMoreContrast: boolean;
}

export function resolvePreferences(
  settings: { theme: ThemePreference; motion: MotionPreference; contrast: ContrastPreference },
  system: SystemPreferences,
): ResolvedPreferences {
  return {
    theme: settings.theme === 'system' ? (system.prefersLight ? 'light' : 'dark') : settings.theme,
    motion: settings.motion === 'system' ? (system.prefersReducedMotion ? 'reduced' : 'full') : settings.motion,
    contrast: settings.contrast === 'system' ? (system.prefersMoreContrast ? 'more' : 'normal') : settings.contrast,
  };
}

const queries = {
  prefersLight: '(prefers-color-scheme: light)',
  prefersReducedMotion: '(prefers-reduced-motion: reduce)',
  prefersMoreContrast: '(prefers-contrast: more)',
} as const;

function matches(query: string): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.(query).matches;
}

function subscribe(onChange: () => void): () => void {
  const lists = Object.values(queries)
    .map((q) => window.matchMedia?.(q))
    .filter((l): l is MediaQueryList => !!l);
  lists.forEach((l) => l.addEventListener('change', onChange));
  return () => lists.forEach((l) => l.removeEventListener('change', onChange));
}

// Encoded as a string so useSyncExternalStore can compare snapshots by value.
function snapshot(): string {
  return [queries.prefersLight, queries.prefersReducedMotion, queries.prefersMoreContrast]
    .map((q) => (matches(q) ? '1' : '0'))
    .join('');
}

export function useSystemPreferences(): SystemPreferences {
  const s = useSyncExternalStore(subscribe, snapshot, () => '000');
  return { prefersLight: s[0] === '1', prefersReducedMotion: s[1] === '1', prefersMoreContrast: s[2] === '1' };
}

/** Resolved preferences for components (e.g. to skip the dice animation). */
export function useResolvedPreferences(): ResolvedPreferences {
  const theme = useSettings((s) => s.theme);
  const motion = useSettings((s) => s.motion);
  const contrast = useSettings((s) => s.contrast);
  return resolvePreferences({ theme, motion, contrast }, useSystemPreferences());
}

/** Keeps the <html> attributes in sync. Call once in the root component. */
export function useApplyPreferences(): void {
  const { theme, motion, contrast } = useResolvedPreferences();
  const colorTheme = useSettings((s) => s.colorTheme);
  const customThemes = useSettings((s) => s.customThemes);
  // An imported theme that was removed (or never existed here) falls back to the default.
  const custom = [...PRESET_THEMES, ...customThemes].find((t) => t.id === colorTheme);
  const activeTheme = colorTheme === 'futuristic' || custom ? colorTheme : 'default';
  const css = themeCss(custom);
  useEffect(() => {
    let style = document.getElementById('dm-custom-theme');
    if (!css) return style?.remove();
    if (!style) {
      style = document.createElement('style');
      style.id = 'dm-custom-theme';
      document.head.append(style);
    }
    style.textContent = css;
  }, [css]);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.colorTheme = activeTheme;
    root.dataset.theme = theme;
    root.dataset.motion = motion;
    root.dataset.contrast = contrast;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#1b212c' : '#e9edf2');
  }, [theme, motion, contrast, activeTheme]);
}
