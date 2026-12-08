import { Toolbar } from './app/layout/Toolbar';
import { Sidebar } from './app/layout/Sidebar';
import { Canvas } from './app/layout/Canvas';
import { useUi } from './app/uiStore';
import { SettingsDialog } from './features/settings/SettingsDialog';
import { useApplyPreferences } from './features/settings/preferences';

/**
 * Root component: the three-column window layout.
 * See docs/ui/Window Layout.md
 */
export default function App() {
  useApplyPreferences();
  const sidebarOpen = useUi((s) => s.sidebarOpen);

  return (
    <div className="app" data-sidebar={sidebarOpen ? 'open' : 'closed'}>
      <Toolbar />
      <Sidebar open={sidebarOpen} />
      <Canvas />
      <SettingsDialog />
    </div>
  );
}
