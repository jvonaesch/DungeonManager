import type { Theme } from '../../features/settings/theme';

interface ToolbarProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  theme: Theme;
  onToggleTheme: () => void;
}

/** Narrow vertical bar on the far left. See docs/ui/Window Layout.md#Toolbar */
export function Toolbar({ sidebarOpen, onToggleSidebar, theme, onToggleTheme }: ToolbarProps) {
  return (
    <nav className="toolbar" aria-label="Toolbar">
      <button
        className="icon-button"
        onClick={onToggleSidebar}
        aria-pressed={sidebarOpen}
        title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
      >
        {sidebarOpen ? '⟨' : '⟩'}
      </button>
      <div className="toolbar__spacer" />
      <button
        className="icon-button"
        onClick={onToggleTheme}
        title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      >
        {theme === 'dark' ? '☀' : '☾'}
      </button>
      {/* TODO(Phase 1): open the settings view */}
      <button className="icon-button" title="Settings">
        ⚙
      </button>
    </nav>
  );
}
