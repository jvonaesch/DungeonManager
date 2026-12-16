import { Icon } from '../../icons/Icon';
import { openMenu } from '../../app/menu/menuStore';
import { useSaveToLibrary } from './useSaveToLibrary';
import type { StoreApi, UseBoundStore } from 'zustand';
import type { LibraryScope, LibraryState } from './libraryStore';

/**
 * Bookmark button on a table or stat sheet: saves it to the campaign or global library of `library`.
 * After saving, the bookmark lights up for a moment.
 */
export function SaveToLibraryButton<T extends { name: string }>({
  entry: feature,
  library,
  noun = 'feature',
  onSaved,
  hide,
}: {
  entry: T;
  library: UseBoundStore<StoreApi<LibraryState<T>>>;
  noun?: string;
  /** Called after saving, e.g. to link the saved entry to the library it went into. */
  onSaved?: (scope: LibraryScope) => void;
  /** A library to leave out of the menu, e.g. the one the entry updates from. */
  hide?: LibraryScope;
}) {
  const { items, saved, note } = useSaveToLibrary(feature, library, onSaved, hide);
  const label = `Save ${feature.name || noun} to the library`;

  return (
    <>
      <button
        type="button"
        className={`icon-button icon-button--small feature__bookmark${saved ? ' feature__bookmark--saved' : ''}`}
        title={note || label}
        disabled={!feature.name.trim()}
        onClick={(e) => openMenu(e.currentTarget, items, label)}
      >
        <Icon name="bookmark" size={14} label={label} />
      </button>
      {/* Announced to screen readers; sighted users see the bookmark light up. */}
      <span className="feature__saved" role="status">
        {note}
      </span>
    </>
  );
}
