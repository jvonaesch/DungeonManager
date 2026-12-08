import { useEffect } from 'react';
import { Icon } from '../../icons/Icon';
import { usePwa } from './pwaStore';

const OFFLINE_NOTICE_MS = 6000;

/** Small notice in the bottom-right corner: update available, or ready to work offline. */
export function PwaNotice() {
  const needRefresh = usePwa((s) => s.needRefresh);
  const offlineReady = usePwa((s) => s.offlineReady);
  const { applyUpdate, dismiss } = usePwa.getState();

  // "Ready offline" is informational only, so it disappears by itself.
  useEffect(() => {
    if (!offlineReady || needRefresh) return;
    const timer = setTimeout(() => usePwa.setState({ offlineReady: false }), OFFLINE_NOTICE_MS);
    return () => clearTimeout(timer);
  }, [offlineReady, needRefresh]);

  if (!needRefresh && !offlineReady) return null;
  return (
    <div className="pwa-notice" role="status">
      <Icon name={needRefresh ? 'refresh' : 'check'} size={16} />
      <span>{needRefresh ? 'A new version of Dungeon Manager is available.' : 'Ready to work offline.'}</span>
      {needRefresh && (
        <button type="button" className="mana-button pwa-notice__action" onClick={() => void applyUpdate()}>
          Reload
        </button>
      )}
      <button type="button" className="icon-button icon-button--small" title="Dismiss" onClick={dismiss}>
        <Icon name="close" size={14} label="Dismiss" />
      </button>
    </div>
  );
}
