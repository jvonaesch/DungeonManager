import { Icon } from '../../icons/Icon';
import { usePwa } from './pwaStore';
import { isIosInstallable, showIosInstallHelp } from './iosInstall';

/** "Install app" button, only rendered while the browser offers installing. See docs/setup/PWA and Release.md#Install */
export function InstallButton({ variant }: { variant: 'toolbar' | 'settings' }) {
  const available = usePwa((s) => !!s.installEvent);
  const installed = usePwa((s) => s.installed);
  const ios = isIosInstallable(installed);
  if (!available && !ios) return null;
  // iOS has no install prompt: the button explains Share > Add to Home Screen.
  const install = () => void (available ? usePwa.getState().install() : showIosInstallHelp());
  return variant === 'toolbar' ? (
    <button type="button" className="icon-button" onClick={install} title="Install Dungeon Manager as an app">
      <Icon name="download" label="Install app" />
    </button>
  ) : (
    <button type="button" className="secondary-button" onClick={install}>
      <Icon name="download" size={16} />
      Install app
    </button>
  );
}
