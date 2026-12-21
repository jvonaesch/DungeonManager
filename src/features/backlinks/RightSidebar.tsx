import { useEffect, useState } from 'react';
import { Popup } from '../../app/dialogs/Popup';
import { Icon } from '../../icons/Icon';
import { useCampaign } from '../campaign/campaignStore';
import { displayName } from '../campaign/fs/paths';
import { onDocumentSaved } from '../documents/documentStore';
import { findBacklinks } from '../documents/references';
import { useUi } from '../../app/uiStore';
import { useWorkspace } from '../workspace/workspaceStore';
import { activeDocumentPath, useBacklinks } from './backlinksStore';

/**
 * The right sidebar (desktop): the backlinks of the active document tab. Its header holds the button that hides it
 * again; while hidden, the button to show it sits in the top right tile's header (`RightbarToggle`).
 * See docs/ui/Backlinks.md
 */
export function RightSidebar() {
  const open = useUi((s) => s.rightbarOpen);
  const workspace = useWorkspace((s) => s.api);
  // Follow the active document tab; a tab without a file (blank, library, settings) keeps the last document.
  useEffect(() => {
    if (!workspace || !open) return;
    const follow = () => {
      const path = activeDocumentPath();
      if (path && path !== useBacklinks.getState().target) useBacklinks.setState({ target: path });
    };
    follow();
    const sub = workspace.onDidActivePanelChange(follow);
    return () => sub.dispose();
  }, [workspace, open]);
  if (!open) return null;
  return (
    <aside className="rightbar" id="rightbar" aria-label="Backlinks">
      <header className="rightbar__header">
        <h2 className="rightbar__title">Backlinks</h2>
        <button
          type="button"
          className="icon-button icon-button--small"
          title="Hide the right sidebar"
          aria-expanded
          aria-controls="rightbar"
          onClick={() => useUi.getState().setRightbarOpen(false)}
        >
          <Icon name="rightbar-collapse" label="Hide the right sidebar" />
        </button>
      </header>
      <div className="backlinks rightbar__body">
        <BacklinksContent onOpen={(path) => useWorkspace.getState().openFile(path, { newTab: true })} />
      </div>
    </aside>
  );
}

/** The backlinks popup of the phone layout. Mounted once in App.tsx. */
export function BacklinksPopup() {
  const open = useBacklinks((s) => s.popupOpen);
  const close = () => useBacklinks.setState({ popupOpen: false });
  return (
    <Popup open={open} title="Backlinks" onClose={close}>
      {open && (
        <div className="backlinks">
          <BacklinksContent
            onOpen={(path) => {
              close();
              useWorkspace.getState().openFile(path, { newTab: true });
            }}
          />
        </div>
      )}
    </Popup>
  );
}

/** The list of files linking to the target document, searched again when files change. */
function BacklinksContent({ onOpen }: { onOpen: (path: string) => void }) {
  const target = useBacklinks((s) => s.target);
  const fs = useCampaign((s) => s.fs);
  const tree = useCampaign((s) => s.tree);
  // Bumped when a document is saved, so links typed since are found.
  const [saved, setSaved] = useState(0);
  useEffect(() => onDocumentSaved(() => setSaved((n) => n + 1)), []);
  const key = `${target}\n${saved}`;
  const [result, setResult] = useState<{ key: string; paths: string[] } | null>(null);

  useEffect(() => {
    if (!fs || !target) return;
    let stop = false;
    // Wait for a pause, so a burst of saves searches once.
    const timer = setTimeout(() => {
      void findBacklinks(fs, target, () => stop).then((paths) => !stop && setResult({ key, paths }));
    }, 150);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [fs, target, tree, key]);

  if (!fs) return <p className="text-muted backlinks__empty">Open a campaign to see backlinks.</p>;
  if (!target) return <p className="text-muted backlinks__empty">Open a document to see what links to it.</p>;
  const current = result?.key === key ? result.paths : null;
  return (
    <>
      <h2 className="backlinks__title">
        <Icon name="link" size={16} />
        <span>
          Linking to <strong>{displayName(target)}</strong>
        </span>
      </h2>
      {current === null ? (
        <p className="text-muted backlinks__empty" role="status">
          Searching…
        </p>
      ) : current.length === 0 ? (
        <p className="text-muted backlinks__empty" role="status">
          No file links here.
        </p>
      ) : (
        <ul className="backlinks__list" aria-label={`Files linking to ${displayName(target)}`}>
          {current.map((path) => (
            <li key={path}>
              <button type="button" className="backlinks__item" onClick={() => onOpen(path)}>
                <span className="backlinks__name">{displayName(path)}</span>
                <span className="text-muted backlinks__path">{path}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
