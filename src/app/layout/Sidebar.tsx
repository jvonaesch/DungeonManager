import { useEffect, useRef } from 'react';
import { FileTree } from '../../features/campaign/FileTree';
import { CampaignPicker } from '../../features/campaign/CampaignPicker';
import { useCampaign } from '../../features/campaign/campaignStore';
import { newFileMenu, startCreate } from '../../features/campaign/actions';
import { Icon } from '../../icons/Icon';
import { PhoneToolbarWidget } from '../../features/extensions/ExtensionSlots';
import { openMenu } from '../menu/menuStore';
import { fallbackHint, folderLimitReason } from '../../features/campaign/browserSupport';
import { useUi } from '../uiStore';
import { openSettings } from '../../features/settings/openSettings';
import { InstallButton } from '../pwa/InstallButton';
import { flushAll } from '../../features/documents/documentStore';
import { confirm } from '../dialogs/confirmStore';
import { resetExampleCampaign } from '../../features/campaign/exampleReset';

/**
 * "Save as…": saves pending edits, writes the browser campaign to a folder, then offers to delete the copy
 * that stays in this browser. See docs/concepts/Browser Support.md#Save as
 */
async function saveAs() {
  await flushAll();
  const saved = await useCampaign.getState().saveAs();
  if (saved?.kind !== 'browser') return;
  const remove = await confirm({
    title: `Saved “${saved.name}” to a folder`,
    message:
      'The campaign is now open from the folder you picked. Delete the copy that is still stored in this browser?',
    confirmLabel: 'Delete browser copy',
    cancelLabel: 'Keep it',
    danger: true,
  });
  if (remove) await useCampaign.getState().deleteBrowserCopy(saved.name);
}

/**
 * File browser for the open campaign. See docs/ui/Window Layout.md#Sidebar
 * With `popup` (phone layout) it slides in over the canvas and also holds Settings, see docs/ui/Phone Layout.md
 */
export function Sidebar({ open, popup = false }: { open: boolean; popup?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const fs = useCampaign((s) => s.fs);
  const kind = useCampaign((s) => s.kind);
  const error = useCampaign((s) => s.error);
  const { refresh, close, setError, canSaveAs } = useCampaign.getState();

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 8000);
    return () => clearTimeout(t);
  }, [error, setError]);

  // The popup closes with Escape (unless a menu or dialog on top handles it) and takes the focus when it opens.
  useEffect(() => {
    if (!popup || !open) return;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('.menu, dialog[open]'))
        useUi.getState().setFilesOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [popup, open]);

  // In the popup the header also holds Install app (when offered) and Settings, as icons.
  const popupActions = popup && (
    <>
      <InstallButton variant="toolbar" />
      <button type="button" className="icon-button icon-button--small" title="Settings" onClick={() => openSettings()}>
        <Icon name="settings" size={16} label="Settings" />
      </button>
    </>
  );

  // Phone: the toolbar buttons of extensions (the phone has no toolbar) sit above the files.
  const extensionWidget = popup && <PhoneToolbarWidget onPick={() => useUi.getState().setFilesOpen(false)} />;

  const aside = (
    <aside
      ref={ref}
      id="sidebar"
      className={popup ? 'sidebar sidebar--popup' : 'sidebar'}
      aria-label="Campaign files"
      hidden={!open}
      // Focusable, so the focus can stay here after a deletion (Ctrl+Z undoes it while the sidebar has the focus).
      tabIndex={-1}
    >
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
                            onSelect: () => void resetExampleCampaign(),
                          },
                        ]
                      : []),
                    ...(canSaveAs()
                      ? [{ label: 'Save as…', icon: 'folder-open' as const, onSelect: () => void saveAs() }]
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
            {popupActions}
          </header>
          {kind === 'snapshot' && (
            <p className="sidebar__notice">
              Read-only: {folderLimitReason() ?? 'this browser cannot save to folders.'} {fallbackHint()}
            </p>
          )}
          {kind === 'browser' && (
            <p className="sidebar__notice">
              Stored in this browser only.{' '}
              {canSaveAs()
                ? 'Use “Save as…” in the campaign menu to save it to a folder on your device.'
                : 'Use “Export as .zip” in the campaign menu to save it to your device.'}
            </p>
          )}
          {kind === 'example' && <p className="sidebar__notice">Example campaign, stored in this browser only.</p>}
          {extensionWidget}
          <FileTree />
        </>
      ) : (
        <>
          <header className="sidebar__header">
            <span className="sidebar__title sidebar__title--static">No campaign open</span>
            {popupActions}
          </header>
          {extensionWidget}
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

  if (!popup) return aside;
  return (
    <>
      {open && <div className="sidebar-backdrop" aria-hidden onClick={() => useUi.getState().setFilesOpen(false)} />}
      {aside}
    </>
  );
}
