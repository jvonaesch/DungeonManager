import { useEffect } from 'react';
import { useSettings } from '../settings/settingsStore';
import { flushAll, hasUnsaved } from './documentStore';

/** Ctrl+S on Windows and Linux, Cmd+S on macOS. */
export function isSaveShortcut(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>) {
  return e.key.toLowerCase() === 's' && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey;
}

/**
 * Ctrl+S (Cmd+S) saves all open files at once instead of opening the browser's "Save page" dialog.
 * Without autosave, closing or reloading the page with unsaved edits asks first.
 * See docs/concepts/Documents.md#Saving
 */
export function useSaveShortcut(): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isSaveShortcut(e)) return;
      e.preventDefault();
      void flushAll();
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (useSettings.getState().autosave || !hasUnsaved()) return;
      e.preventDefault();
      // Older browsers need returnValue to show the prompt.
      e.returnValue = '';
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, []);
}
