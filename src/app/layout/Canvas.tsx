import { useEffect, useRef } from 'react';
import { DockviewReact, type DockviewTheme } from 'dockview-react';
import 'dockview-react/dist/styles/dockview.css';
import { DocumentPanel } from '../../features/documents/DocumentPanel';
import { LibraryPanel } from '../../features/library/LibraryPanel';
import { SettingsPanel } from '../../features/settings/SettingsDialog';
import { Tab } from '../../features/workspace/Tab';
import { BlankPanel } from '../../features/workspace/BlankPanel';
import { TabHistoryButtons } from '../../features/workspace/TabHistoryButtons';
import { NewTabButton } from '../../features/workspace/NewTabButton';
import { TileMenu } from '../../features/workspace/TileMenu';
import { PhoneTileMenu } from '../../features/workspace/PhoneTileMenu';
import { useWorkspace } from '../../features/workspace/workspaceStore';
import { useCampaign } from '../../features/campaign/campaignStore';
import { CampaignPicker } from '../../features/campaign/CampaignPicker';
import { ExtensionViewPanel } from '../../features/extensions/ExtensionViewPanel';
import { Icon } from '../../icons/Icon';
import { useUi } from '../uiStore';

/**
 * Main work area: tiles with tabs (dockview). See docs/ui/Canvas and Tiles.md
 * Colours come from our theme tokens, see the .dockview-theme-dm rules in global.css.
 */
const theme: DockviewTheme = {
  name: 'dungeon-manager',
  className: 'dockview-theme-dm',
  gap: 6,
  dndTabIndicator: 'line',
};

const components = {
  document: DocumentPanel,
  blank: BlankPanel,
  library: LibraryPanel,
  settings: SettingsPanel,
  extensionView: ExtensionViewPanel,
};

export function Canvas() {
  const setApi = useWorkspace((s) => s.setApi);
  const fs = useCampaign((s) => s.fs);
  const api = useWorkspace((s) => s.api);
  const phone = useUi((s) => s.phone);
  const wasPhone = useRef(phone);

  // Load the saved layout whenever another campaign is opened (or clear the canvas when it is closed).
  useEffect(() => {
    if (api) void useWorkspace.getState().restoreLayout();
  }, [api, fs]);

  // Switching layouts (rotating a tablet, resizing a window) keeps the file on screen.
  // See docs/ui/Phone Layout.md#Switching layouts
  useEffect(() => {
    if (wasPhone.current === phone) return;
    wasPhone.current = phone;
    void useWorkspace.getState().switchLayout();
  }, [phone]);

  return (
    <main className="canvas">
      <DockviewReact
        className="canvas__dock"
        theme={theme}
        components={components}
        defaultTabComponent={Tab}
        prefixHeaderActionsComponent={TabHistoryButtons}
        leftHeaderActionsComponent={NewTabButton}
        rightHeaderActionsComponent={TileMenu}
        watermarkComponent={Watermark}
        onReady={(e) => setApi(e.api)}
        disableDnd={phone}
      />
      {phone && <PhoneTileMenu />}
    </main>
  );
}

function Watermark() {
  const fs = useCampaign((s) => s.fs);
  const phone = useUi((s) => s.phone);
  return (
    <div className="watermark">
      <div className="welcome">
        <Icon name="d20" size={48} className="icon welcome__mark" />
        <h1>Dungeon Manager</h1>
        {fs ? (
          <p className="text-muted">
            {phone
              ? 'Tap the folder button at the bottom to open a file.'
              : 'Select a file in the sidebar to open it here. Drag tabs to the edges to split the view.'}
          </p>
        ) : (
          <>
            <p className="text-muted">Open a campaign folder to get started. Your files stay on your device.</p>
            <CampaignPicker />
          </>
        )}
      </div>
    </div>
  );
}
