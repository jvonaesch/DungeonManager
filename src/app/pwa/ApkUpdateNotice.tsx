import { Icon } from '../../icons/Icon';
import { useApkUpdate } from './apkUpdate';

/** Android app: a newer APK on GitHub, its download and install. See docs/setup/Auto Updates.md#Android */
export function ApkUpdateNotice() {
  const { status, release, progress, error } = useApkUpdate();
  const { update, install, later, skip } = useApkUpdate.getState();
  if (status === 'idle' || !release) return null;

  const text = {
    available: `Dungeon Manager ${release.version} is available.`,
    downloading: `Downloading ${release.version}… ${Math.round(progress * 100)} %`,
    ready: `Dungeon Manager ${release.version} is downloaded.`,
    permission: 'Allow "Install unknown apps" for Dungeon Manager in the settings that opened, then tap Install.',
    error: `The update could not be downloaded: ${error ?? 'unknown error'}`,
  }[status];

  return (
    <div className="pwa-notice" role="status">
      <Icon name={status === 'error' ? 'alert' : 'download'} size={16} />
      <span>{text}</span>
      {status === 'available' && (
        <>
          <button type="button" className="mana-button pwa-notice__action" onClick={() => void update()}>
            Update
          </button>
          <button type="button" className="text-button" onClick={skip}>
            Skip
          </button>
        </>
      )}
      {(status === 'ready' || status === 'permission') && (
        <button type="button" className="mana-button pwa-notice__action" onClick={() => void install()}>
          Install
        </button>
      )}
      {status === 'error' && (
        <button type="button" className="mana-button pwa-notice__action" onClick={() => void update()}>
          Retry
        </button>
      )}
      {status !== 'downloading' && (
        <button type="button" className="icon-button icon-button--small" title="Later" onClick={later}>
          <Icon name="close" size={14} label="Later" />
        </button>
      )}
    </div>
  );
}
