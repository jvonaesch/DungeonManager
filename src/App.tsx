import { useState } from 'react';
import { Toolbar } from './app/layout/Toolbar';
import { Sidebar } from './app/layout/Sidebar';
import { Canvas } from './app/layout/Canvas';
import type { Theme } from './features/settings/theme';
import { applyTheme, getInitialTheme } from './features/settings/theme';

/**
 * Root component: the three-column window layout.
 * See docs/ui/Window Layout.md
 */
export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [theme, setTheme] = useState<Theme>(() => {
    const initial = getInitialTheme();
    applyTheme(initial);
    return initial;
  });

  const toggleTheme = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    setTheme(next);
  };

  return (
    <div className="app">
      <Toolbar
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((open) => !open)}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
      {sidebarOpen && <Sidebar />}
      <Canvas />
    </div>
  );
}
