/** Light/dark theme handling. See docs/ui/Visual Style.md */
export type Theme = 'light' | 'dark';

export function getInitialTheme(): Theme {
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}
