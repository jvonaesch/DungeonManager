import { useEffect } from 'react';
import { FileTree } from '../../features/campaign/FileTree';
import { CampaignPicker } from '../../features/campaign/CampaignPicker';
import { useCampaign } from '../../features/campaign/campaignStore';
import { newFileMenu, startCreate } from '../../features/campaign/actions';
import { Icon } from '../../icons/Icon';
import { openMenu } from '../menu/menuStore';
import { fallbackHint, folderLimitReason } from '../../features/campaign/browserSupport';

/** File browser for the open campaign. See docs/ui/Window Layout.md#Sidebar */
export function Sidebar({ open }: { open: boolean }) {
  const fs = useCampaign((s) => s.fs);
  const kind = useCampaign((s) => s.kind);
  const error = useCampaign((s) => s.error);
  const { refresh, close, setError } = useCampaign.getState();

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 8000);
    return () => clearTimeout(t);
  }, [error, setError]);

  return (
    <aside id="sidebar" className="sidebar" aria-label="Campaign files" hidden={!open}>
      {fs ? (
        <>
          <header className="sidebar__header">
            <button
              type="button"
              className="sidebar__title"
              title="Campaign options"
              onClick={(e) =>
                openMenu(
                  e.currentTarget,
                  [
                    { label: 'Reload from disk', icon: 'refresh', onSelect: () => void refresh() },
                    ...(kind === 'example'
                      ? [
                          {
                            label: 'Reset example campaign',
                            icon: 'refresh' as const,
                            onSelect: () => void useCampaign.getState().openExample(true),
                          },
                        ]
                      : []),
                    {
                      label: 'Export as .zip',
                      icon: 'download',
                      onSelect: () => void useCampaign.getState().exportZip(),
                    },
                    'separator',
                    { label: 'Close campaign', icon: 'close', onSelect: close },
                  ],
                  'Campaign options',
                )
              }
            >
              <span className="sidebar__campaign-name">{fs.name}</span>
              <Icon name="chevron-down" size={14} />
            </button>
            <button
              type="button"
              className="icon-button icon-button--small"
              title="New folder"
              disabled={!fs.writable}
              onClick={() => startCreate('folder')}
            >
              <Icon name="folder-plus" size={16} label="New folder" />
            </button>
            <button
              type="button"
              className="icon-button icon-button--small"
              title="New file"
              disabled={!fs.writable}
              onClick={(e) => openMenu(e.currentTarget, newFileMenu(), 'New file')}
            >
              <Icon name="file-plus" size={16} label="New file" />
            </button>
          </header>
          {kind === 'snapshot' && (
            <p className="sidebar__notice">
              Read-only: {folderLimitReason() ?? 'this browser cannot save to folders.'} {fallbackHint()}
            </p>
          )}
          {kind === 'browser' && (
            <p className="sidebar__notice">
              Stored in this browser only. Use “Export as .zip” in the campaign menu to save it to your device.
            </p>
          )}
          {kind === 'example' && <p className="sidebar__notice">Example campaign, stored in this browser only.</p>}
          <FileTree />
        </>
      ) : (
        <>
          <header className="sidebar__header">
            <span className="sidebar__title sidebar__title--static">No campaign open</span>
          </header>
          <CampaignPicker compact />
        </>
      )}
      {error && (
        <div className="sidebar__error" role="alert">
          <Icon name="alert" size={16} />
          <span>{error}</span>
          <button
            type="button"
            className="icon-button icon-button--small"
            onClick={() => setError(null)}
            title="Dismiss"
          >
            <Icon name="close" size={14} label="Dismiss" />
          </button>
        </div>
      )}
    </aside>
  );
}
