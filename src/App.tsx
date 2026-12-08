import { Toolbar } from './app/layout/Toolbar';
import { Sidebar } from './app/layout/Sidebar';
import { Canvas } from './app/layout/Canvas';
import { useUi } from './app/uiStore';
import { ConfirmDialog } from './app/dialogs/ConfirmDialog';
import { MenuHost } from './app/menu/MenuHost';
import { SettingsDialog } from './features/settings/SettingsDialog';
import { useApplyPreferences } from './features/settings/preferences';
import { useCampaignWatcher } from './features/campaign/useCampaignWatcher';
import { useSaveShortcut } from './features/documents/useSaveShortcut';
import { useUndoShortcut } from './features/documents/undo';
import { DiceRoller } from './features/dice/DiceRoller';
import { FeatureLibraryDialog } from './features/library/FeatureLibraryDialog';
import { PwaNotice } from './app/pwa/PwaNotice';
import './features/initiative/relink';

/**
 * Root component: the three-column window layout.
 * See docs/ui/Window Layout.md
 */
export default function App() {
  useApplyPreferences();
  useCampaignWatcher();
  useSaveShortcut();
  useUndoShortcut();
  const sidebarOpen = useUi((s) => s.sidebarOpen);

  return (
    <div className="app" data-sidebar={sidebarOpen ? 'open' : 'closed'}>
      <Toolbar />
      <Sidebar open={sidebarOpen} />
      <Canvas />
      <SettingsDialog />
      <ConfirmDialog />
      <MenuHost />
      <DiceRoller />
      <FeatureLibraryDialog />
      <PwaNotice />
    </div>
  );
}
