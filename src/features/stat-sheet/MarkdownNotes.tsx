import { lazy, Suspense, useState } from 'react';
import { Icon } from '../../icons/Icon';
import { Popup } from '../../app/dialogs/Popup';
import { useLinkActions } from '../text/linkActions';
import { Rendered } from '../text/TextView';
import '../../styles/text.css';

// CodeMirror is loaded when the first sheet is edited, not with the app (like the Text view).
const LiveEditor = lazy(() => import('../text/LiveEditor'));

/**
 * The notes of a sheet: markdown, stored as a string in the JSON. Always shown and, in a writable campaign, always
 * editable (also in view mode) with the live-preview editor of the Text view (`[[` links, callouts, lists); read-only
 * campaigns show the rendered text. A button enlarges the notes as a popup. Plain text is valid markdown, so notes
 * written before stay as they are. See docs/ui/Stat Sheet View.md#Notes
 */
export function MarkdownNotes({
  path,
  value,
  editable,
  onChange,
}: {
  path: string;
  value: string;
  editable: boolean;
  onChange: (value: string) => void;
}) {
  const actions = useLinkActions(path, editable);
  const [large, setLarge] = useState(false);
  const field = (className?: string) =>
    editable ? (
      <Suspense fallback={<div className="text__editor text__editor--loading" aria-busy="true" />}>
        <LiveEditor
          path={path}
          text={value}
          actions={actions}
          onChange={onChange}
          label={className ? 'Notes (large)' : 'Notes'}
          placeholder="Notes (markdown). Link files with [[Name]]."
        />
      </Suspense>
    ) : value ? (
      <Rendered path={path} text={value} actions={actions} />
    ) : (
      <p className="text-muted">No notes.</p>
    );
  return (
    <div className="notes">
      <button
        type="button"
        className="icon-button icon-button--small notes__enlarge"
        title="Enlarge notes"
        onClick={() => setLarge(true)}
      >
        <Icon name="expand" size={14} label="Enlarge notes" />
      </button>
      {!large && field()}
      {large && (
        <Popup title="Notes" onClose={() => setLarge(false)}>
          <div className="notes__large">{field('large')}</div>
        </Popup>
      )}
    </div>
  );
}
