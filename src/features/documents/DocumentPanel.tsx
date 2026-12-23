import { useEffect } from 'react';
import type { IDockviewPanelProps } from 'dockview-react';
import { openDocumentMenu } from './documentMenu';
import { Icon } from '../../icons/Icon';
import { useDocuments } from './documentStore';
import { useCampaign } from '../campaign/campaignStore';
import { dataFileLabels, serializeDataFile } from '../../types/dataFile';
import type { StatSheet } from '../../types/statSheet';
import type { Initiative } from '../../types/initiative';
import { InitiativeView } from '../initiative/InitiativeView';
import { PartyView } from '../party/PartyView';
import type { Party } from '../../types/party';
import { TablesView } from '../tables/TablesView';
import type { Tables } from '../../types/tables';
import { SpellListView } from '../spell-list/SpellListView';
import type { SpellList } from '../../types/spellList';
import { CardIndexView } from '../cards/CardIndexView';
import type { CardIndex } from '../../types/cardIndex';
import type { ItemFile } from '../../types/item';
import { ItemFileView } from '../items/ItemFileView';
import type { DocumentParams } from '../workspace/workspaceStore';
import { isImagePath, isMarkdownPath } from '../campaign/fs/paths';
import { TextView } from '../text/TextView';
import { StatSheetView } from '../stat-sheet/StatSheetView';
import { useSheetMode, useShowSource } from '../stat-sheet/sheetUi';
import { usePortraitUrl } from '../stat-sheet/portrait';
import { useSettings } from '../settings/settingsStore';
import { isExperimentalType, useExperimentalEnabled } from '../settings/experimental';
import { openSettings } from '../settings/openSettings';

/**
 * Tab content for a campaign file: the Stat Sheet view for valid stat sheets, an image preview for
 * images, and otherwise the file type, validation result and an editable JSON source that autosaves.
 * See docs/concepts/Documents.md#Document panel
 */
export function DocumentPanel(props: IDockviewPanelProps<DocumentParams>) {
  // A right-click that no card, row or editor answers opens the document menu (command palette, backlinks).
  return (
    <div className="doc-host" onContextMenu={openDocumentMenu}>
      {isImagePath(props.params.path) ? <ImagePanel path={props.params.path} /> : <FilePanel {...props} />}
    </div>
  );
}

function ImagePanel({ path }: { path: string }) {
  const url = usePortraitUrl(path);
  return (
    <div className="doc doc--image">
      {url ? <img src={url} alt={path} /> : <p className="text-muted">Loading image…</p>}
    </div>
  );
}

function FilePanel({ params, api }: IDockviewPanelProps<DocumentParams>) {
  const { path } = params;
  const doc = useDocuments((s) => s.docs[path]);
  const writable = useCampaign((s) => !!s.fs?.writable);
  const autosave = useSettings((s) => s.autosave);
  const experimentalEnabled = useExperimentalEnabled();
  const mode = useSheetMode(
    api.id,
    isMarkdownPath(path) || (doc?.parsed.status === 'valid' && doc.parsed.type === 'item'),
  );
  const showSource = useShowSource(api.id);
  const { load, setText, save } = useDocuments.getState();

  useEffect(() => {
    void load(path);
  }, [load, path]);

  if (!doc) return <div className="doc doc--loading">Loading…</div>;

  const parsed = doc.parsed;
  const type = parsed.status === 'unknown' ? null : parsed.type;
  const isText = isMarkdownPath(path);
  const status = doc.error
    ? doc.error
    : doc.saving
      ? 'Saving…'
      : doc.dirty
        ? parsed.status === 'invalid' && parsed.type === null
          ? 'Not saved: fix the JSON first'
          : autosave
            ? 'Unsaved changes'
            : 'Unsaved changes · Ctrl+S to save'
        : writable
          ? 'Saved'
          : 'Read-only';

  return (
    <div className="doc">
      <header className="doc__header">
        <span className="doc__type">
          <Icon
            name={
              type === 'statSheet'
                ? 'user'
                : type === 'initiative'
                  ? 'sword'
                  : type === 'party'
                    ? 'users'
                    : type === 'tables'
                      ? 'table'
                      : type === 'spellList'
                        ? 'scroll'
                        : type === 'cardIndex'
                          ? 'cards'
                          : type === 'item'
                            ? 'chest'
                            : isText
                              ? 'text'
                              : 'file'
            }
            size={16}
          />
          {type ? dataFileLabels[type] : isText ? 'Text' : 'Unknown file'}
        </span>
        <span className={`doc__status${doc.error ? ' doc__status--error' : ''}`} role="status">
          {status}
        </span>
      </header>

      {doc.conflict && (
        <div className="doc__banner" role="alert">
          <Icon name="alert" size={16} />
          <span>This file was changed outside the app while you were editing.</span>
          <button type="button" className="text-button" onClick={() => void load(path, true)}>
            Load their version
          </button>
          <button type="button" className="text-button" onClick={() => void save(path)}>
            Keep mine
          </button>
        </div>
      )}

      {isText ? (
        <div className="doc__scroll">
          <TextView
            path={path}
            text={doc.text}
            writable={writable}
            mode={mode}
            onChange={(next) => setText(path, next)}
            onBlur={() => autosave && void save(path)}
          />
        </div>
      ) : parsed.status === 'valid' && parsed.type === 'statSheet' && !showSource ? (
        <div className="doc__scroll">
          <StatSheetView
            path={path}
            sheet={parsed.data as StatSheet}
            mode={mode}
            writable={writable}
            onChange={(next) => setText(path, serializeDataFile(next))}
          />
        </div>
      ) : parsed.status === 'valid' && parsed.type === 'initiative' && !showSource ? (
        <div className="doc__scroll">
          <InitiativeView
            path={path}
            initiative={parsed.data as Initiative}
            mode={mode}
            writable={writable}
            groupId={api.group?.id}
            onChange={(next) => setText(path, serializeDataFile(next))}
          />
        </div>
      ) : parsed.status === 'valid' && parsed.type === 'party' && !showSource ? (
        <div className="doc__scroll">
          <PartyView
            path={path}
            party={parsed.data as Party}
            mode={mode}
            writable={writable}
            groupId={api.group?.id}
            onChange={(next) => setText(path, serializeDataFile(next))}
          />
        </div>
      ) : parsed.status === 'valid' && parsed.type === 'tables' && !showSource ? (
        <div className="doc__scroll">
          <TablesView
            path={path}
            tables={parsed.data as Tables}
            mode={mode}
            writable={writable}
            onChange={(next) => setText(path, serializeDataFile(next))}
          />
        </div>
      ) : parsed.status === 'valid' && isExperimentalType(parsed.type) && !experimentalEnabled && !showSource ? (
        <ExperimentalOffNotice label={dataFileLabels[parsed.type]} />
      ) : parsed.status === 'valid' && parsed.type === 'spellList' && !showSource ? (
        <div className="doc__scroll">
          <SpellListView
            path={path}
            lists={parsed.data as SpellList}
            mode={mode}
            writable={writable}
            onChange={(next) => setText(path, serializeDataFile(next))}
          />
        </div>
      ) : parsed.status === 'valid' && parsed.type === 'cardIndex' && !showSource ? (
        <div className="doc__scroll">
          <CardIndexView
            path={path}
            index={parsed.data as CardIndex}
            mode="view"

            writable={writable}
            onChange={(next) => setText(path, serializeDataFile(next))}
          />
        </div>
      ) : parsed.status === 'valid' && parsed.type === 'item' && !showSource ? (
        <div className="doc__scroll">
          <ItemFileView
            path={path}
            item={parsed.data as ItemFile}
            mode={mode}
            writable={writable}
            onChange={(next) => setText(path, serializeDataFile(next))}
          />
        </div>
      ) : (
        <SourceEditor path={path} type={type} writable={writable} showSource={showSource} autosave={autosave} />
      )}
    </div>
  );
}

/** Shown in place of an experimental document type's view while experimental features are off. */
function ExperimentalOffNotice({ label }: { label: string }) {
  return (
    <div className="doc__scroll">
      <p className="text-muted tables__empty" role="note">
        {label} files are experimental, and experimental features are not enabled.{' '}
        <button type="button" className="text-button" onClick={() => openSettings()}>
          Open settings
        </button>{' '}
        (App tab) to enable them.
      </p>
    </div>
  );
}

function SourceEditor({
  path,
  type,
  writable,
  showSource,
  autosave,
}: {
  path: string;
  type: string | null;
  writable: boolean;
  showSource: boolean;
  autosave: boolean;
}) {
  const saveNote = autosave ? 'Changes save automatically.' : 'Press Ctrl+S to save changes.';
  const doc = useDocuments((s) => s.docs[path]);
  const { setText, save } = useDocuments.getState();
  const parsed = doc.parsed;
  return (
    <>
      {parsed.status !== 'valid' && parsed.errors.length > 0 && (
        <ul className="doc__errors" aria-label="Problems">
          {parsed.errors.slice(0, 8).map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      <p className="doc__hint text-muted">
        {type === 'statSheet'
          ? showSource && parsed.status === 'valid'
            ? `JSON source of this stat sheet. ${saveNote} Switch back with "Show sheet" in the tile menu.`
            : `Fix the problems above to open the Stat Sheet view. ${saveNote}`
          : type === 'initiative'
            ? showSource && parsed.status === 'valid'
              ? `JSON source of this initiative file. ${saveNote} Switch back with "Show initiative" in the tile menu.`
              : `Fix the problems above to open the Initiative view. ${saveNote}`
            : saveNote}
      </p>
      <textarea
        className="doc__source"
        spellCheck={false}
        value={doc.text}
        readOnly={!writable}
        aria-label={`Source of ${path}`}
        onChange={(e) => setText(path, e.target.value)}
        onBlur={() => autosave && void save(path)}
      />
    </>
  );
}
