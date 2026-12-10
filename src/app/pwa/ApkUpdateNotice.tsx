import { Icon } from '../../icons/Icon';
import { useApkUpdate } from './apkUpdate';

/** Android app: a newer APK on GitHub, its download and install. See docs/setup/Auto Updates.md#Android */
const mb = (bytes: number) => (bytes / 1e6).toFixed(1);

export function ApkUpdateNotice() {
  const { status, release, progress, received, error } = useApkUpdate();
  const { update, install, later, skip } = useApkUpdate.getState();
  if (status === 'idle' || !release) return null;

  const text = {
    available: `Dungeon Manager ${release.version} is available.`,
    downloading: `Downloading ${release.version}… ${Math.round(progress * 100)} % (${mb(received)} of ${mb(release.size)} MB)`,
    ready: `Dungeon Manager ${release.version} is downloaded.`,
    permission: 'Allow "Install unknown apps" for Dungeon Manager in the settings that opened, then tap Install.',
    installing: `Handing ${release.version} to Android's installer…`,
    confirm: "Confirm the update in Android's dialog. Dungeon Manager closes while it installs.",
    error: `The update failed: ${error ?? 'unknown error'}`,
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
        <>
          <button type="button" className="mana-button pwa-notice__action" onClick={() => void update()}>
            Retry
          </button>
          <a className="text-button" href={release.notesUrl} target="_blank" rel="noreferrer">
            Release page
          </a>
        </>
      )}
      {status !== 'downloading' && status !== 'installing' && (
        <button type="button" className="icon-button icon-button--small" title="Later" onClick={later}>
          <Icon name="close" size={14} label="Later" />
        </button>
      )}
    </div>
  );
}
