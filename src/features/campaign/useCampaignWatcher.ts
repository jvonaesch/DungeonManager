import { useEffect } from 'react';
import { useCampaign } from './campaignStore';
import { flushAll, useDocuments } from '../documents/documentStore';
import { removeReferences } from '../documents/references';
import { useSettings } from '../settings/settingsStore';

export const WATCH_INTERVAL_MS = 4000;

/**
 * Notices changes made outside the app (another editor, a sync tool) by re-reading the folder
 * every few seconds while the window is visible, and right away when it regains focus.
 * Files deleted outside the app lose their links (table entries, stat sheets, portraits), like deletions in the sidebar.
 * Also saves pending edits when the page is hidden (with autosave on). See docs/concepts/Campaign Vault.md#Outside changes
 */
export function useCampaignWatcher(): void {
  const fs = useCampaign((s) => s.fs);

  useEffect(() => {
    if (!fs) return;
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      const removed = await useCampaign.getState().refreshOutside();
      await useDocuments.getState().syncWithDisk();
      await removeReferences(fs, removed);
    };
    const timer = setInterval(() => void check(), WATCH_INTERVAL_MS);
    const onFocus = () => void check();
    // Without autosave, edits are only saved when the user asks (Ctrl+S).
    const onHide = () => document.visibilityState === 'hidden' && useSettings.getState().autosave && void flushAll();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onHide);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onHide);
    };
  }, [fs]);
}
