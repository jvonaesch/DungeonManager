import { CardIndexPicker } from './features/library/CardIndexPicker';
import { useEffect } from 'react';
import { Toolbar } from './app/layout/Toolbar';
import { PhoneBar } from './app/layout/PhoneBar';
import { usePhoneLayout } from './app/layout/usePhoneLayout';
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
import { useViewShortcuts } from './features/documents/viewShortcuts';
import { useBackButton } from './app/layout/useBackButton';
import { useDragScroll } from './app/layout/dragScroll';
import { DiceRoller } from './features/dice/DiceRoller';
import { LibraryDialog, LibraryEntryEditor } from './features/library/LibraryDialog';
import { LibraryEntryCard } from './features/library/LibraryEntryCard';
import { SrdEquipmentDialog } from './features/srd/SrdEquipmentDialog';
import { SrdCreatureDialog } from './features/srd/SrdCreatureDialog';
import { CreatureSourceDialog } from './features/sources/CreatureSourceDialog';
import { SrdDropDialog } from './features/srd/SrdDropDialog';
import { SheetDropDialog } from './features/library/SheetDropDialog';
import { BacklinksPopup, RightSidebar } from './features/backlinks/RightSidebar';
import { HoverPreview } from './features/text/HoverPreview';
import { PwaNotice } from './app/pwa/PwaNotice';
import { ApkUpdateNotice } from './app/pwa/ApkUpdateNotice';
import { PreviewBadge } from './app/preview/PreviewBadge';
import { CommandPalette, useCommandShortcut } from './features/commands/CommandPalette';
import { ExtensionShell } from './features/extensions/ExtensionSlots';
import './features/documents/references';
import { installSmoothCards } from './app/smoothCards';

/**
 * Root component: the three-column window layout, or on small screens the phone layout
 * (one tab, floating buttons, sidebar as a popup). See docs/ui/Window Layout.md and docs/ui/Phone Layout.md
 */
export default function App() {
  useApplyPreferences();
  useCampaignWatcher();
  useSaveShortcut();
  useUndoShortcut();
  useViewShortcuts();
  useCommandShortcut();
  useBackButton();
  useDragScroll();
  // Reopen the campaign that was open last time (docs/concepts/Campaign Vault.md#Reopening on start).
  useEffect(() => void useCampaign.getState().restoreLast(), []);
  // Every card (`.card`, `.combatant`) resizes smoothly when its height changes, with motion enabled.
  useEffect(() => installSmoothCards(), []);
  const phone = usePhoneLayout();
  const sidebarOpen = useUi((s) => s.sidebarOpen);
  const filesOpen = useUi((s) => s.filesOpen);
  const open = phone ? filesOpen : sidebarOpen;

  return (
    <div className="app-root">
      <div className="app" data-layout={phone ? 'phone' : 'desktop'} data-sidebar={open ? 'open' : 'closed'}>
        {!phone && <Toolbar />}
        <Sidebar open={open} popup={phone} />
        <Canvas />
        {!phone && <RightSidebar />}
        {phone && <PhoneBar />}
        <SettingsDialog />
        <CommandPalette />
        <ConfirmDialog />
        <CardIndexPicker />
        <MenuHost />
        <DiceRoller />
        <LibraryDialog />
        <LibraryEntryCard />
        <LibraryEntryEditor />
        <SrdEquipmentDialog />
        <SrdCreatureDialog />
        <CreatureSourceDialog />
        <SrdDropDialog />
        <BacklinksPopup />
        <SheetDropDialog />
        <HoverPreview />
        <PwaNotice />
        <ApkUpdateNotice />
        <PreviewBadge />
      </div>
      <ExtensionShell />
    </div>
  );
}
