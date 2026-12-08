import { useEffect } from 'react';
import { useCampaign } from './campaignStore';
import { flushAll, useDocuments } from '../documents/documentStore';

export const WATCH_INTERVAL_MS = 4000;

/**
 * Notices changes made outside the app (another editor, a sync tool) by re-reading the folder
 * every few seconds while the window is visible, and right away when it regains focus.
 * Also saves pending edits when the page is hidden. See docs/concepts/Campaign Vault.md#Outside changes
 */
export function useCampaignWatcher(): void {
  const fs = useCampaign((s) => s.fs);

  useEffect(() => {
    if (!fs) return;
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      await useCampaign.getState().refresh();
      await useDocuments.getState().syncWithDisk();
    };
    const timer = setInterval(() => void check(), WATCH_INTERVAL_MS);
    const onFocus = () => void check();
    const onHide = () => document.visibilityState === 'hidden' && void flushAll();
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
