import { useEffect } from 'react';
import type { IDockviewPanelProps } from 'dockview-react';
import { Icon } from '../../icons/Icon';
import { useDocuments } from './documentStore';
import { useCampaign } from '../campaign/campaignStore';
import { dataFileLabels } from '../../types/dataFile';
import type { DocumentParams } from '../workspace/workspaceStore';

/**
 * Tab content for a campaign file. Until the dedicated views exist (Stat Sheet: Phase 4, Initiative: Phase 6)
 * it shows the file type, validation result and an editable JSON source that autosaves.
 * See docs/concepts/Documents.md
 */
export function DocumentPanel({ params }: IDockviewPanelProps<DocumentParams>) {
  const { path } = params;
  const doc = useDocuments((s) => s.docs[path]);
  const writable = useCampaign((s) => !!s.fs?.writable);
  const { load, setText, save } = useDocuments.getState();

  useEffect(() => {
    void load(path);
  }, [load, path]);

  if (!doc) return <div className="doc doc--loading">Loading…</div>;

  const parsed = doc.parsed;
  const type = parsed.status === 'unknown' ? null : parsed.type;
  const status = doc.error
    ? doc.error
    : doc.saving
      ? 'Saving…'
      : doc.dirty
        ? parsed.status === 'invalid' && parsed.type === null
          ? 'Not saved: fix the JSON first'
          : 'Unsaved changes'
        : writable
          ? 'Saved'
          : 'Read-only';

  return (
    <div className="doc">
      <header className="doc__header">
        <span className="doc__type">
          <Icon name={type === 'statSheet' ? 'user' : type === 'initiative' ? 'hourglass' : 'file'} size={16} />
          {type ? dataFileLabels[type] : 'Unknown file'}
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

      {parsed.status !== 'valid' && parsed.errors.length > 0 && (
        <ul className="doc__errors" aria-label="Problems">
          {parsed.errors.slice(0, 8).map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      <p className="doc__hint text-muted">
        {type === 'statSheet'
          ? 'The Stat Sheet view arrives in Phase 4. Until then you can edit the file source here; changes save automatically.'
          : type === 'initiative'
            ? 'The Initiative view arrives in Phase 6. Until then you can edit the file source here; changes save automatically.'
            : 'Changes save automatically.'}
      </p>
      <textarea
        className="doc__source"
        spellCheck={false}
        value={doc.text}
        readOnly={!writable}
        aria-label={`Source of ${path}`}
        onChange={(e) => setText(path, e.target.value)}
        onBlur={() => void save(path)}
      />
    </div>
  );
}
