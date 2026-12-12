import { create } from 'zustand';
import { useCampaign, findNode } from '../campaign/campaignStore';
import { onPathEvent } from '../campaign/events';
import { isInside, isMarkdownPath, rebasePath } from '../campaign/fs/paths';
import { parseDataFile, type ParsedFile } from '../../types/dataFile';
import { useSettings } from '../settings/settingsStore';
import { UndoHistory } from './history';

/**
 * Contents of open files: loading, validation, debounced autosave (or saving on Ctrl+S only, see the
 * `autosave` setting) and reloading after outside edits.
 * See docs/concepts/Documents.md
 */
export interface Doc {
  text: string;
  parsed: ParsedFile;
  /** Modification time of the version on disk we last read or wrote. */
  lastModified: number;
  dirty: boolean;
  saving: boolean;
  error: string | null;
  /** The file changed on disk while there were unsaved edits. */
  conflict: boolean;
}

interface DocumentState {
  docs: Record<string, Doc>;
  load: (path: string, force?: boolean) => Promise<void>;
  /**
   * Replaces a file's text and saves it like any edit. The change is recorded for undo
   * unless `history: false` (used by undo and redo themselves).
   */
  setText: (path: string, text: string, options?: { history?: boolean }) => void;
  save: (path: string) => Promise<void>;
  /**
   * Forgets a file that is no longer shown. Saves it first with autosave on; without autosave, a file with
   * unsaved edits is kept until it is saved with Ctrl+S, so nothing is lost.
   */
  unload: (path: string) => Promise<void>;
  /** Reloads open files that changed on disk. Called after the tree was re-read. */
  syncWithDisk: () => Promise<void>;
}

/** Markdown texts are free text, not JSON: they have no data file type and are never rejected for their content. */
function parseDocument(path: string, text: string): ParsedFile {
  return isMarkdownPath(path) ? { status: 'unknown', errors: [] } : parseDataFile(text);
}

export const SAVE_DELAY_MS = 600;
/** Undo/redo steps of document edits, per file. See docs/concepts/Documents.md#Undo and redo */
export const documentHistory = new UndoHistory();

/**
 * The field being typed into while its `input` event is handled, so only typing merges into one undo step
 * (see UndoHistory.record). Cleared once the event is done; clicks, shortcuts and drops leave it empty.
 */
let typingTarget: EventTarget | null = null;
if (typeof window !== 'undefined')
  window.addEventListener(
    'input',
    (e) => {
      typingTarget = e.target;
      setTimeout(() => {
        if (typingTarget === e.target) typingTarget = null;
      });
    },
    true,
  );
const timers = new Map<string, ReturnType<typeof setTimeout>>();

/** Text of each open file as it is on disk (read or written last), to tell what a save changed. */
const savedTexts = new Map<string, string>();
type SavedListener = (path: string, before: string, after: string) => void;
const savedListeners = new Set<SavedListener>();
/** Runs after an open file was saved with a different text than before (not for the first save of a loaded file's own text). */
export function onDocumentSaved(listener: SavedListener): () => void {
  savedListeners.add(listener);
  return () => savedListeners.delete(listener);
}

export const useDocuments = create<DocumentState>()((set, get) => {
  const patch = (path: string, p: Partial<Doc>) =>
    set((s) => (s.docs[path] ? { docs: { ...s.docs, [path]: { ...s.docs[path], ...p } } } : s));

  return {
    docs: {},

    load: async (path, force = false) => {
      const fs = useCampaign.getState().fs;
      if (!fs || (get().docs[path] && !force)) return;
      try {
        const { text, lastModified } = await fs.readText(path);
        // A different version from disk (changed outside the app): the old undo steps no longer apply.
        const previous = get().docs[path];
        if (previous && previous.text !== text) documentHistory.forget(path);
        savedTexts.set(path, text);
        set((s) => ({
          docs: {
            ...s.docs,
            [path]: {
              text,
              parsed: parseDocument(path, text),
              lastModified,
              dirty: false,
              saving: false,
              error: null,
              conflict: false,
            },
          },
        }));
      } catch (e) {
        set((s) => ({
          docs: {
            ...s.docs,
            [path]: {
              text: '',
              parsed: { status: 'unknown', errors: [] },
              lastModified: 0,
              dirty: false,
              saving: false,
              error: (e as Error).message,
              conflict: false,
            },
          },
        }));
      }
    },

    setText: (path, text, options = {}) => {
      const before = get().docs[path]?.text;
      if (before === undefined) return;
      if (options.history !== false) {
        documentHistory.maxFiles = useSettings.getState().undoFiles;
        documentHistory.record(path, before, text, typingTarget);
      }
      patch(path, { text, parsed: parseDocument(path, text), dirty: true });
      clearTimeout(timers.get(path));
      if (!useSettings.getState().autosave) return;
      timers.set(
        path,
        setTimeout(() => void get().save(path), SAVE_DELAY_MS),
      );
    },

    save: async (path) => {
      clearTimeout(timers.get(path));
      timers.delete(path);
      const doc = get().docs[path];
      const fs = useCampaign.getState().fs;
      if (!doc || !doc.dirty || !fs) return;
      // Never write text that is not valid JSON; keep it as unsaved until it is.
      if (doc.parsed.status === 'invalid' && doc.parsed.type === null) return;
      if (!fs.writable) return patch(path, { error: 'Read-only: changes cannot be saved in this browser.' });
      patch(path, { saving: true });
      try {
        const text = doc.text;
        const lastModified = await fs.writeText(path, text);
        const current = get().docs[path];
        // Only clear "dirty" if nothing was typed while saving.
        patch(path, { saving: false, lastModified, error: null, conflict: false, dirty: current?.text !== text });
        const before = savedTexts.get(path);
        savedTexts.set(path, text);
        if (before !== undefined && before !== text) savedListeners.forEach((l) => l(path, before, text));
      } catch (e) {
        patch(path, { saving: false, error: `Saving failed: ${(e as Error).message}` });
      }
    },

    unload: async (path) => {
      if (useSettings.getState().autosave) await get().save(path);
      else if (get().docs[path]?.dirty) return;
      set((s) => {
        const docs = { ...s.docs };
        delete docs[path];
        return { docs };
      });
    },

    syncWithDisk: async () => {
      const tree = useCampaign.getState().tree;
      for (const [path, doc] of Object.entries(get().docs)) {
        const node = findNode(tree, path);
        if (!node || node.kind !== 'file' || doc.saving || node.lastModified <= doc.lastModified) continue;
        if (doc.dirty) patch(path, { conflict: true });
        else await get().load(path, true);
      }
    },
  };
});

// Keep documents in step with renames, moves and deletions in the sidebar.
onPathEvent((event) => {
  for (const path of documentHistory.paths()) {
    if (event.type === 'removed' && isInside(path, event.path)) documentHistory.forget(path);
    if (event.type === 'moved' && isInside(path, event.from))
      documentHistory.move(path, rebasePath(path, event.from, event.to));
  }
  useDocuments.setState((s) => {
    const docs: Record<string, Doc> = {};
    for (const [path, doc] of Object.entries(s.docs)) {
      if (event.type === 'removed') {
        if (!isInside(path, event.path)) docs[path] = doc;
        else {
          clearTimeout(timers.get(path));
          savedTexts.delete(path);
        }
      } else if (isInside(path, event.from)) {
        const to = rebasePath(path, event.from, event.to);
        docs[to] = doc;
        const saved = savedTexts.get(path);
        savedTexts.delete(path);
        if (saved !== undefined) savedTexts.set(to, saved);
        // Re-target a pending autosave to the new location.
        if (timers.has(path)) {
          clearTimeout(timers.get(path));
          timers.delete(path);
          timers.set(
            to,
            setTimeout(() => void useDocuments.getState().save(to), SAVE_DELAY_MS),
          );
        }
      } else {
        docs[path] = doc;
      }
    }
    return { docs };
  });
});

// Paths belong to one campaign: start a fresh history when another campaign is opened.
useCampaign.subscribe((state, prev) => {
  if (state.fs !== prev.fs) documentHistory.clear();
});

/** Saves every file with unsaved edits (Ctrl+S; with autosave also before the page is closed or hidden). */
export function flushAll(): Promise<void[]> {
  const { docs, save } = useDocuments.getState();
  return Promise.all(Object.keys(docs).map((p) => save(p)));
}

/** True while any file has edits that are not on disk yet. */
export function hasUnsaved(): boolean {
  return Object.values(useDocuments.getState().docs).some((d) => d.dirty);
}
