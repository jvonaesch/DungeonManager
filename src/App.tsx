import { useEffect } from 'react';
import { Toolbar } from './app/layout/Toolbar';
import { Sidebar } from './app/layout/Sidebar';
import { Canvas } from './app/layout/Canvas';
import { useUi } from './app/uiStore';
import { ConfirmDialog } from './app/dialogs/ConfirmDialog';
import { MenuHost } from './app/menu/MenuHost';
import { SettingsDialog } from './features/settings/SettingsDialog';
import { useApplyPreferences } from './features/settings/preferences';
import { useCampaignWatcher } from './features/campaign/useCampaignWatcher';
import { useCampaign } from './features/campaign/campaignStore';
import { useSaveShortcut } from './features/documents/useSaveShortcut';
import { useUndoShortcut } from './features/documents/undo';
import { DiceRoller } from './features/dice/DiceRoller';
import { LibraryDialog } from './features/library/LibraryDialog';
import { SrdEquipmentDialog } from './features/srd/SrdEquipmentDialog';
import { SrdCreatureDialog } from './features/srd/SrdCreatureDialog';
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
  // Reopen the campaign that was open last time (docs/concepts/Campaign Vault.md#Reopening on start).
  useEffect(() => void useCampaign.getState().restoreLast(), []);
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
      <LibraryDialog />
      <SrdEquipmentDialog />
      <SrdCreatureDialog />
      <PwaNotice />
    </div>
  );
}
