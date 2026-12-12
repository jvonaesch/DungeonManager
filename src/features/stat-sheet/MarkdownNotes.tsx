import { lazy, Suspense, useState } from 'react';
import { Popup } from '../../app/dialogs/Popup';
import { Icon } from '../../icons/Icon';
import { useLinkActions } from '../text/linkActions';
import { Rendered } from '../text/TextView';
import '../../styles/text.css';

// CodeMirror is loaded when the first sheet is edited, not with the app (like the Text view).
const LiveEditor = lazy(() => import('../text/LiveEditor'));

/**
 * The notes of a sheet: markdown, stored as a string in the JSON. Shows the live-preview editor of the Text view
 * (`[[` links, callouts, lists) whenever the sheet is writable, in view and edit mode alike; a read-only campaign
 * shows the rendered text. The card's title row has an enlarge button that opens the same notes in a popup. Plain text is valid markdown, so notes written
 * before stay as they are. See docs/ui/Stat Sheet View.md#Notes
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
  const [enlarged, setEnlarged] = useState(false);
  return (
    <section className="card" aria-label="Notes">
      <header className="card__head">
        <h3 className="card__title">Notes</h3>
        <button
          type="button"
          className="icon-button icon-button--small"
          title="Enlarge notes"
          onClick={() => setEnlarged(true)}
        >
          <Icon name="expand" size={14} label="Enlarge notes" />
        </button>
      </header>
      <NotesBody path={path} value={value} editable={editable} onChange={onChange} />
      <Popup open={enlarged} title="Notes" onClose={() => setEnlarged(false)}>
        <NotesBody path={path} value={value} editable={editable} onChange={onChange} />
      </Popup>
    </section>
  );
}

function NotesBody({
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
  if (!editable) return value ? <Rendered path={path} text={value} actions={actions} /> : null;
  return (
    <Suspense fallback={<div className="text__editor text__editor--loading" aria-busy="true" />}>
      <LiveEditor
        path={path}
        text={value}
        actions={actions}
        onChange={onChange}
        label="Notes"
        placeholder="Notes (markdown). Link files with [[Name]]."
      />
    </Suspense>
  );
}
