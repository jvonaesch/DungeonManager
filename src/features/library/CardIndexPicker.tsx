import { useMemo, useState } from 'react';
import { create } from 'zustand';
import { Popup } from '../../app/dialogs/Popup';

interface PickerState {
  files: string[] | null;
  resolve: ((file: string | null) => void) | null;
}

const usePicker = create<PickerState>(() => ({ files: null, resolve: null }));

/** Asks which of `files` to use, with a search field; null when the popup is closed without a choice. */
export function pickCardIndex(files: string[]): Promise<string | null> {
  return new Promise((resolve) => {
    usePicker.getState().resolve?.(null);
    usePicker.setState({ files, resolve });
  });
}

function finish(file: string | null) {
  usePicker.getState().resolve?.(file);
  usePicker.setState({ files: null, resolve: null });
}

/** The popup of `pickCardIndex()`: a search field and the matching card index files. Mounted once in the app. */
export function CardIndexPicker() {
  const files = usePicker((s) => s.files);
  const [query, setQuery] = useState('');
  const shown = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return (files ?? []).filter((f) => f.toLocaleLowerCase().includes(q));
  }, [files, query]);
  if (!files) return null;
  return (
    <Popup open narrow title="Add to card index" titleIcon="cards" onClose={() => finish(null)}>
      <input
        type="search"
        className="text-input"
        aria-label="Search card indexes"
        placeholder="Search card indexes"
        value={query}
        autoFocus
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && shown.length === 1 && finish(shown[0])}
      />
      <ul className="card-index-picker">
        {shown.map((file) => (
          <li key={file}>
            <button type="button" className="text-button" onClick={() => finish(file)}>
              {file}
            </button>
          </li>
        ))}
        {shown.length === 0 && <li className="text-muted">No card index matches.</li>}
      </ul>
    </Popup>
  );
}
