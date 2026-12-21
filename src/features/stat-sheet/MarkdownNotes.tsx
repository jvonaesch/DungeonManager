import { useState } from 'react';
import { Popup } from '../../app/dialogs/Popup';
import { Icon } from '../../icons/Icon';
import { MarkdownField } from '../text/MarkdownField';
import { useSettings } from '../settings/settingsStore';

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
  return (
    <MarkdownField
      path={path}
      value={value}
      editable={editable}
      onChange={onChange}
      label="Notes"
      placeholder="Notes (markdown)"
    />
  );
}

/**
 * The Notes panel at the bottom of a stat sheet, initiative file or party: full width below a thin rule, hidden by
 * the *Show notes* setting. Rendered only when the file is writable or already has notes.
 * See docs/ui/Stat Sheet View.md#Notes
 */
export function NotesPanel({
  path,
  value,
  writable,
  onChange,
}: {
  path: string;
  value: string | undefined;
  writable: boolean;
  onChange: (value: string | undefined) => void;
}) {
  const show = useSettings((s) => s.showNotes);
  if (!show || !(writable || value)) return null;
  return (
    // Empty notes are left out of a print (`data-no-print`, see docs/ui/Command Palette.md#Printing).
    <div className="sheet__notes" data-no-print={value?.trim() ? undefined : ''}>
      <MarkdownNotes
        path={path}
        value={value ?? ''}
        editable={writable}
        onChange={(notes) => onChange(notes || undefined)}
      />
    </div>
  );
}
